import {
  AI_INFORMATIONAL_DISCLAIMER,
  type AiDueDiligenceOutput,
  aiDueDiligenceOutputSchema,
  aiNarrativeSummaryListSchema,
  type StructuredInsight,
} from '@bluehub/shared';
import { Injectable } from '@nestjs/common';
import { ConnectionStatus, VisibilityLevel } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../common/decorators/auth.decorators';
import { DiscoveryService } from '../discovery/discovery.service';
import { InvestorsService } from '../investors/investors.service';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from './ai.service';
import { buildFallbackDueDiligenceQa, buildFallbackNarrativeSummary } from './deterministic-fallback';
import { InvestorCompareDto, InvestorDueDiligenceDto, InvestorMatchDto } from './dto/ai.dto';
import { DUE_DILIGENCE_JSON_SHAPE, NARRATIVE_LIST_JSON_SHAPE } from './prompt-specs';

export interface MatchedBusinessCandidate {
  businessId: string;
  name: string;
  sectorName: string;
  categoryName: string;
  county: string;
  town: string | null;
  stage: string;
  isDemoData: boolean;
  fitLabel: 'Strong Alignment' | 'Partial Alignment' | 'Exploratory';
  matchedCriteriaCount: number;
  totalCriteriaCount: number;
  matchedCriteria: string[];
  unmatchedOrUnsharedCriteria: string[];
  fundingAskSummary: string | null;
  partnershipInterests: string[];
  connectionStatus: ConnectionStatus | null;
  explanation: string;
}

export interface InvestorMatchResponse {
  hasInvestorPreferences: boolean;
  overviewSummary: string;
  matches: MatchedBusinessCandidate[];
  structuredInsights: StructuredInsight[];
  status: 'GENERATED' | 'UNAVAILABLE_FALLBACK';
  providerName: string;
  modelName: string;
  unavailableReason: string | null;
  disclaimer: string;
  generatedAt: string;
}

export interface ComparedBusinessEntry {
  businessId: string;
  name: string;
  sectorName: string;
  categoryName: string;
  county: string;
  stage: string;
  verificationStatus: string;
  isDemoData: boolean;
  permittedScopes: string[];
  productsServices: string[];
  operationalCapacity: string | null;
  employeeCount: number | null;
  financialSummary: {
    currency: string;
    totalRevenue: number | null;
    totalExpenses: number | null;
    operatingSurplus: number | null;
    surplusMarginPercent: number | null;
    monthsTracked: number;
  } | null;
  fundingNeeds: {
    seekingFunding: boolean;
    fundingAmountMin: number | null;
    fundingAmountMax: number | null;
    currency: string;
    fundingPurpose: string | null;
    partnershipInterests: string[];
  } | null;
  missingOrUnsharedFields: string[];
}

export interface InvestorCompareResponse {
  overviewSummary: string;
  businesses: ComparedBusinessEntry[];
  structuredInsights: StructuredInsight[];
  status: 'GENERATED' | 'UNAVAILABLE_FALLBACK';
  providerName: string;
  modelName: string;
  unavailableReason: string | null;
  disclaimer: string;
  generatedAt: string;
}

export interface InvestorDueDiligenceResponse extends AiDueDiligenceOutput {
  businessId: string;
  businessName: string;
  permittedScopes: string[];
  question: string;
  status: 'GENERATED' | 'UNAVAILABLE_FALLBACK';
  providerName: string;
  modelName: string;
  unavailableReason: string | null;
  disclaimer: string;
  answeredAt: string;
}

export interface ConnectionRecommendationItem {
  businessId: string;
  name: string;
  sectorName: string;
  county: string;
  stage: string;
  isDemoData: boolean;
  alignmentReasons: string[];
  sharedNeedsAndOfferings: string[];
  suggestedIntroPrompt: string;
  canConnect: boolean;
}

export interface InvestorConnectionsAiResponse {
  overviewSummary: string;
  recommendations: ConnectionRecommendationItem[];
  structuredInsights: StructuredInsight[];
  status: 'GENERATED' | 'UNAVAILABLE_FALLBACK';
  providerName: string;
  modelName: string;
  unavailableReason: string | null;
  disclaimer: string;
  generatedAt: string;
}

@Injectable()
export class InvestorAiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AiService,
    private readonly investorsService: InvestorsService,
    private readonly discoveryService: DiscoveryService,
    private readonly auditService: AuditService,
  ) {}

  async matchOpportunities(
    user: AuthenticatedUser,
    dto: InvestorMatchDto,
  ): Promise<InvestorMatchResponse> {
    const profile = await this.investorsService.getMyProfile(user.id);
    const hasPrefs = Boolean(profile?.preference || (profile?.preferredSectors.length ?? 0) > 0);

    const businesses = await this.prisma.business.findMany({
      where: {
        archivedAt: null,
        dataPermission: { is: { visibility: VisibilityLevel.DISCOVERABLE } },
        ...(dto.sectorId ? { sectorId: dto.sectorId } : {}),
        ...(dto.county ? { county: { equals: dto.county.trim(), mode: 'insensitive' } } : {}),
        ...(dto.stage ? { stage: dto.stage } : {}),
        ...(dto.onlySeekingFunding
          ? {
              investmentProfile: { is: { seekingFunding: true } },
              dataPermission: { is: { visibility: VisibilityLevel.DISCOVERABLE, shareFundingNeeds: true } },
            }
          : {}),
      },
      include: {
        sector: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        dataPermission: true,
        investmentProfile: true,
      },
      take: 25,
    });

    const connMap = new Map<string, ConnectionStatus>();
    if (profile) {
      const conns = await this.prisma.connectionRequest.findMany({
        where: { investorProfileId: profile.id },
        select: { businessId: true, status: true },
      });
      for (const c of conns) connMap.set(c.businessId, c.status);
    }

    const prefSectorIds = new Set((profile?.preferredSectors ?? []).map((s) => s.id));
    const prefCounties = new Set(
      (profile?.preference?.preferredCounties ?? []).map((c) => c.toLowerCase()),
    );
    const prefStages = new Set(profile?.preference?.preferredStages ?? []);
    const prefPartnerships = new Set(
      (profile?.preference?.partnershipTypes ?? []).map((p) => p.toLowerCase()),
    );

    const candidates: MatchedBusinessCandidate[] = businesses.map((b) => {
      const matched: string[] = [];
      const gaps: string[] = [];
      let totalChecks = 0;

      if (prefSectorIds.size > 0) {
        totalChecks += 1;
        if (prefSectorIds.has(b.sectorId)) {
          matched.push(`Sector matches preference (${b.sector.name})`);
        } else {
          gaps.push(`Sector (${b.sector.name}) outside saved preferred sectors`);
        }
      }

      if (prefCounties.size > 0) {
        totalChecks += 1;
        if (prefCounties.has(b.county.toLowerCase())) {
          matched.push(`Operating county matches preference (${b.county})`);
        } else {
          gaps.push(`County (${b.county}) outside saved county filter`);
        }
      }

      if (prefStages.size > 0) {
        totalChecks += 1;
        if (prefStages.has(b.stage)) {
          matched.push(`Enterprise stage (${b.stage}) matches mandate`);
        } else {
          gaps.push(`Stage (${b.stage}) outside preferred stages`);
        }
      }

      const shareFunding = Boolean(b.dataPermission?.shareFundingNeeds);
      let fundingSummaryText: string | null = null;
      const partnershipInterests =
        shareFunding && b.investmentProfile ? b.investmentProfile.partnershipInterests : [];

      if (shareFunding && b.investmentProfile?.seekingFunding) {
        const minAsk = b.investmentProfile.fundingAmountMin
          ? Number(b.investmentProfile.fundingAmountMin)
          : null;
        const maxAsk = b.investmentProfile.fundingAmountMax
          ? Number(b.investmentProfile.fundingAmountMax)
          : null;
        fundingSummaryText =
          minAsk !== null || maxAsk !== null
            ? `${b.investmentProfile.currency} ${minAsk?.toLocaleString() ?? '?'} – ${maxAsk?.toLocaleString() ?? '?'}`
            : 'Seeking funding (amount range not specified)';

        const minTicket = profile?.preference?.minTicketKes ?? null;
        const maxTicket = profile?.preference?.maxTicketKes ?? null;
        if (minTicket !== null || maxTicket !== null) {
          totalChecks += 1;
          const overlaps =
            (maxTicket === null || (minAsk ?? 0) <= maxTicket) &&
            (minTicket === null || (maxAsk ?? Number.MAX_SAFE_INTEGER) >= minTicket);
          if (overlaps) {
            matched.push(`Funding range (${fundingSummaryText}) overlaps investor ticket mandate`);
          } else {
            gaps.push(`Funding ask (${fundingSummaryText}) sits outside target ticket range`);
          }
        }
      } else {
        gaps.push('Funding requirements not currently shared or not seeking funding');
      }

      if (prefPartnerships.size > 0 && partnershipInterests.length > 0) {
        totalChecks += 1;
        const sharedTypes = partnershipInterests.filter((p) =>
          prefPartnerships.has(p.toLowerCase()),
        );
        if (sharedTypes.length > 0) {
          matched.push(`Shared partnership model: ${sharedTypes.join(', ')}`);
        } else {
          gaps.push('Declared partnership preferences do not overlap saved mandate types');
        }
      }

      const ratio = totalChecks > 0 ? matched.length / totalChecks : 0.5;
      const fitLabel: MatchedBusinessCandidate['fitLabel'] =
        matched.length >= 2 && ratio >= 0.7
          ? 'Strong Alignment'
          : matched.length >= 1
            ? 'Partial Alignment'
            : 'Exploratory';

      return {
        businessId: b.id,
        name: b.name,
        sectorName: b.sector.name,
        categoryName: b.category.name,
        county: b.county,
        town: b.town,
        stage: b.stage,
        isDemoData: b.isDemoData,
        fitLabel,
        matchedCriteriaCount: matched.length,
        totalCriteriaCount: totalChecks,
        matchedCriteria: matched,
        unmatchedOrUnsharedCriteria: gaps,
        fundingAskSummary: fundingSummaryText,
        partnershipInterests,
        connectionStatus: connMap.get(b.id) ?? null,
        explanation:
          matched.length > 0
            ? `${fitLabel}: ${matched.join('; ')}.`
            : `${fitLabel}: Discoverable enterprise in ${b.sector.name} (${b.county}).`,
      };
    });

    candidates.sort((a, b) => b.matchedCriteriaCount - a.matchedCriteriaCount);

    const nowIso = new Date().toISOString();
    const fallbackOverview =
      candidates.length > 0
        ? `[Deterministic Match Summary] Evaluated ${candidates.length} DISCOVERABLE enterprise(s) against your saved mandate criteria (no private enterprises included).`
        : 'No DISCOVERABLE enterprises currently match your filter criteria.';

    const fallbackInsights: StructuredInsight[] =
      candidates.slice(0, 3).map((c) => ({
        title: `${c.name} — ${c.fitLabel}`,
        insightType: 'OPPORTUNITY_MATCH',
        summary: c.explanation,
        finding:
          c.matchedCriteria.length > 0
            ? `Matched ${c.matchedCriteriaCount}/${Math.max(1, c.totalCriteriaCount)} criteria.`
            : 'Requires manual review of sector and county alignment.',
        evidence: c.matchedCriteria.length > 0 ? c.matchedCriteria : [`${c.sectorName} in ${c.county}`],
        businessImpact: 'Reduces screening time by surfacing discoverable ventures aligned with mandate.',
        recommendedAction: 'Inspect permitted enterprise profile and initiate due-diligence Q&A.',
        confidence: c.matchedCriteriaCount >= 2 ? 'HIGH' : 'MEDIUM',
        limitations: c.unmatchedOrUnsharedCriteria.length > 0 ? c.unmatchedOrUnsharedCriteria : ['Requires full financial verification.'],
        createdAt: nowIso,
      }));

    if (fallbackInsights.length === 0) {
      fallbackInsights.push({
        title: 'No Matching Discoverable Enterprises',
        insightType: 'OPPORTUNITY_MATCH',
        summary: fallbackOverview,
        finding: 'Zero DISCOVERABLE businesses satisfied the selected filters.',
        evidence: ['Discovery filter returned 0 discoverable records'],
        businessImpact: 'Widen sector or county criteria to review available pipeline.',
        recommendedAction: 'Reset optional filters or broaden preferred coastal counties.',
        confidence: 'HIGH',
        limitations: ['Private enterprises remain hidden until owners enable DISCOVERABLE mode.'],
        createdAt: nowIso,
      });
    }

    const aiResult = await this.aiService.runStructuredWithFallback({
      taskLabel: `Investor opportunity matching for user ${user.id}`,
      systemPrompt: [
        'You are BlueHub Investor Opportunity Matching Analyst.',
        'STRICT RULES: Analyze ONLY the supplied DISCOVERABLE candidate summaries and investor mandate.',
        'Explain criteria alignment and unshared data gaps honestly. NEVER invent financial metrics, rank enterprises via credit scores, or guarantee returns.',
        NARRATIVE_LIST_JSON_SHAPE,
      ].join('\n'),
      userPayload: {
        hasInvestorPreferences: hasPrefs,
        investorPreferenceSummary: profile?.preference ?? null,
        preferredSectors: profile?.preferredSectors.map((s) => s.name) ?? [],
        candidates: candidates.slice(0, 10),
      },
      schema: aiNarrativeSummaryListSchema,
      fallback: () => buildFallbackNarrativeSummary(fallbackOverview, fallbackInsights),
    });

    await this.auditService.log({
      actorUserId: user.id,
      action: 'AI_INVESTOR_MATCH',
      targetType: 'InvestorProfile',
      targetId: profile?.id ?? user.id,
      metadata: { candidateCount: candidates.length, status: aiResult.status },
    });

    return {
      hasInvestorPreferences: hasPrefs,
      overviewSummary: aiResult.data.overviewSummary,
      matches: candidates,
      structuredInsights: aiResult.data.structuredInsights,
      status: aiResult.status,
      providerName: aiResult.providerName,
      modelName: aiResult.modelName,
      unavailableReason: aiResult.unavailableReason,
      disclaimer: AI_INFORMATIONAL_DISCLAIMER,
      generatedAt: nowIso,
    };
  }

  async compareBusinesses(
    user: AuthenticatedUser,
    dto: InvestorCompareDto,
  ): Promise<InvestorCompareResponse> {
    const uniqueIds = Array.from(new Set(dto.businessIds));
    const details = await Promise.all(
      uniqueIds.map((id) => this.discoveryService.getPermittedBusinessDetail(id, user.id)),
    );

    const compared: ComparedBusinessEntry[] = details.map((d) => {
      const missing: string[] = [];
      if (!d.permittedScopes.includes('FINANCIAL_SUMMARY')) {
        missing.push('FINANCIAL_SUMMARY not shared by owner');
      } else if (d.financialSummary?.missingDataNotices.length) {
        missing.push(...d.financialSummary.missingDataNotices);
      }
      if (!d.permittedScopes.includes('OPERATIONAL_METRICS')) {
        missing.push('OPERATIONAL_METRICS not shared');
      }
      if (!d.permittedScopes.includes('FUNDING_NEEDS')) {
        missing.push('FUNDING_NEEDS not shared');
      }
      if (!d.permittedScopes.includes('READINESS_REPORT')) {
        missing.push('READINESS_REPORT requires owner connection/grant');
      }

      return {
        businessId: d.id,
        name: d.name,
        sectorName: d.sector.name,
        categoryName: d.category.name,
        county: d.county,
        stage: d.stage,
        verificationStatus: d.verificationStatus,
        isDemoData: d.isDemoData,
        permittedScopes: d.permittedScopes,
        productsServices: d.productsServices,
        operationalCapacity: d.operationalMetrics?.operationalCapacity ?? null,
        employeeCount: d.operationalMetrics?.employeeCount ?? null,
        financialSummary: d.financialSummary
          ? {
              currency: d.financialSummary.currency,
              totalRevenue: d.financialSummary.totalRevenue,
              totalExpenses: d.financialSummary.totalExpenses,
              operatingSurplus: d.financialSummary.operatingSurplus,
              surplusMarginPercent: d.financialSummary.surplusMarginPercent,
              monthsTracked: d.financialSummary.monthlyTrends.length,
            }
          : null,
        fundingNeeds: d.fundingNeeds,
        missingOrUnsharedFields: missing,
      };
    });

    const nowIso = new Date().toISOString();
    const fallbackOverview = `[Deterministic Comparison] Side-by-side comparison across ${compared.length} permitted enterprises (${compared.map((c) => c.name).join(' vs ')}). Unshared scopes are explicitly marked unavailable.`;
    const fallbackInsights: StructuredInsight[] = [
      {
        title: 'Comparable Data Coverage & Differences',
        insightType: 'COMPARISON',
        summary: fallbackOverview,
        finding: compared
          .map(
            (c) =>
              `${c.name} (${c.stage}, ${c.county}): ${c.financialSummary ? `${c.financialSummary.currency} ${(c.financialSummary.totalRevenue ?? 0).toLocaleString()} revenue (${c.financialSummary.monthsTracked} mos)` : 'Financials not shared'}`,
          )
          .join(' | '),
        evidence: compared.map((c) => `${c.name}: Permitted scopes [${c.permittedScopes.join(', ')}]`),
        businessImpact: 'Prevents apples-to-oranges comparisons when enterprises share different consent scopes.',
        recommendedAction: 'Request missing READINESS_REPORT or FINANCIAL_SUMMARY access via connection requests before comparing margins.',
        confidence: compared.every((c) => c.financialSummary !== null) ? 'MEDIUM' : 'LOW',
        limitations: compared.flatMap((c) => c.missingOrUnsharedFields).slice(0, 6),
        createdAt: nowIso,
      },
    ];

    const aiResult = await this.aiService.runStructuredWithFallback({
      taskLabel: `Investor comparison for user ${user.id}`,
      systemPrompt: [
        'You are BlueHub Investor Comparison Analyst.',
        'STRICT RULES: Compare ONLY the supplied permitted fields across the selected enterprises.',
        'Highlight meaningful sector, stage, margin, and funding ask differences, plus missing/unverified data.',
        'NEVER rank businesses with invented scores or declare one a better investment.',
        NARRATIVE_LIST_JSON_SHAPE,
      ].join('\n'),
      userPayload: { comparedEnterprises: compared },
      schema: aiNarrativeSummaryListSchema,
      fallback: () => buildFallbackNarrativeSummary(fallbackOverview, fallbackInsights),
    });

    await this.auditService.log({
      actorUserId: user.id,
      action: 'AI_INVESTOR_COMPARISON',
      targetType: 'Business',
      targetId: uniqueIds.join(','),
      metadata: { businessCount: compared.length, status: aiResult.status },
    });

    return {
      overviewSummary: aiResult.data.overviewSummary,
      businesses: compared,
      structuredInsights: aiResult.data.structuredInsights,
      status: aiResult.status,
      providerName: aiResult.providerName,
      modelName: aiResult.modelName,
      unavailableReason: aiResult.unavailableReason,
      disclaimer: AI_INFORMATIONAL_DISCLAIMER,
      generatedAt: nowIso,
    };
  }

  async askDueDiligence(
    user: AuthenticatedUser,
    dto: InvestorDueDiligenceDto,
  ): Promise<InvestorDueDiligenceResponse> {
    const detail = await this.discoveryService.getPermittedBusinessDetail(dto.businessId, user.id);

    const verifiedFacts: string[] = [
      `Platform Verification Status: ${detail.verificationStatus}`,
      `Visibility: DISCOVERABLE/Permitted (Scopes: ${detail.permittedScopes.join(', ') || 'Basic Summary'})`,
    ];
    if (detail.financialSummary) {
      verifiedFacts.push(
        `Backend Ledger Summary (${detail.financialSummary.monthlyTrends.length} mos): Revenue ${detail.financialSummary.currency} ${detail.financialSummary.totalRevenue?.toLocaleString() ?? 'N/A'}, Expenses ${detail.financialSummary.totalExpenses?.toLocaleString() ?? 'N/A'}, Operating Surplus ${detail.financialSummary.operatingSurplus?.toLocaleString() ?? 'N/A'} (${detail.financialSummary.surplusMarginPercent ?? 'N/A'}% margin).`,
      );
    }

    const declaredClaims: string[] = [
      `Owner-declared Stage & Location: ${detail.stage} in ${detail.county}${detail.town ? `, ${detail.town}` : ''}`,
      `Declared Products/Services: ${detail.productsServices.join(', ')}`,
    ];
    if (detail.operationalMetrics) {
      declaredClaims.push(
        `Declared Operational Capacity: ${detail.operationalMetrics.operationalCapacity ?? 'Not stated'} (Employees: ${detail.operationalMetrics.employeeCount ?? 'Not stated'})`,
      );
    }
    if (detail.fundingNeeds) {
      declaredClaims.push(
        `Declared Funding Purpose: ${detail.fundingNeeds.fundingPurpose ?? 'Not specified'} (${detail.fundingNeeds.currency} ${detail.fundingNeeds.fundingAmountMin?.toLocaleString() ?? '?'} – ${detail.fundingNeeds.fundingAmountMax?.toLocaleString() ?? '?'})`,
      );
    }

    const missingEvidence: string[] = [];
    if (!detail.permittedScopes.includes('FINANCIAL_SUMMARY')) {
      missingEvidence.push('FINANCIAL_SUMMARY scope is not currently permitted to this investor.');
    }
    if (!detail.permittedScopes.includes('CONTACT_DETAILS')) {
      missingEvidence.push('CONTACT_DETAILS remain private until explicitly granted.');
    }
    if (!detail.permittedScopes.includes('READINESS_REPORT')) {
      missingEvidence.push('READINESS_REPORT has not been granted to this investor.');
    }
    if (detail.financialSummary?.missingDataNotices.length) {
      missingEvidence.push(...detail.financialSummary.missingDataNotices);
    }

    const verificationQuestions = [
      'Can you share bank statements or mobile-money records reconciling reported monthly revenues?',
      'Which sector licenses, quality certifications, or environmental permits are currently active?',
      'What exact milestones govern deployment of requested capital or partnership assets?',
    ];

    const aiResult = await this.aiService.runStructuredWithFallback({
      taskLabel: `Investor due-diligence Q&A for ${detail.id}`,
      systemPrompt: [
        'You are BlueHub Investor Due Diligence Assistant.',
        'STRICT INTEGRITY RULES:',
        '1. Use ONLY permitted data supplied for this business.',
        '2. Clearly distinguish verifiedPlatformFacts (ledger totals/platform verification) from businessDeclaredClaims (owner-entered capacity/goals).',
        '3. Highlight missingOrUnsharedEvidence and suggest verification questions.',
        '4. NEVER make investment recommendations, issue credit ratings, or guarantee returns.',
        DUE_DILIGENCE_JSON_SHAPE,
      ].join('\n'),
      userPayload: {
        question: dto.question,
        permittedBusinessDetail: detail,
        verifiedPlatformFacts: verifiedFacts,
        businessDeclaredClaims: declaredClaims,
        missingOrUnsharedEvidence: missingEvidence,
      },
      schema: aiDueDiligenceOutputSchema,
      fallback: () =>
        buildFallbackDueDiligenceQa({
          businessName: detail.name,
          verifiedFacts,
          declaredClaims,
          missingEvidence,
          verificationQuestions,
        }),
    });

    await this.auditService.log({
      actorUserId: user.id,
      businessId: detail.id,
      action: 'AI_INVESTOR_DUE_DILIGENCE',
      targetType: 'Business',
      targetId: detail.id,
      metadata: { status: aiResult.status },
    });

    return {
      businessId: detail.id,
      businessName: detail.name,
      permittedScopes: detail.permittedScopes,
      question: dto.question,
      ...aiResult.data,
      status: aiResult.status,
      providerName: aiResult.providerName,
      modelName: aiResult.modelName,
      unavailableReason: aiResult.unavailableReason,
      disclaimer: AI_INFORMATIONAL_DISCLAIMER,
      answeredAt: new Date().toISOString(),
    };
  }

  async recommendConnections(user: AuthenticatedUser): Promise<InvestorConnectionsAiResponse> {
    const profile = await this.investorsService.getMyProfile(user.id);
    const existingConns = profile
      ? await this.prisma.connectionRequest.findMany({
          where: { investorProfileId: profile.id, status: { in: [ConnectionStatus.PENDING, ConnectionStatus.ACCEPTED] } },
          select: { businessId: true },
        })
      : [];
    const connectedBizIds = new Set(existingConns.map((c) => c.businessId));

    const discoverable = await this.prisma.business.findMany({
      where: {
        archivedAt: null,
        id: { notIn: Array.from(connectedBizIds) },
        dataPermission: { is: { visibility: VisibilityLevel.DISCOVERABLE } },
      },
      include: {
        sector: { select: { id: true, name: true } },
        dataPermission: true,
        investmentProfile: true,
      },
      take: 20,
    });

    const prefSectors = new Set((profile?.preferredSectors ?? []).map((s) => s.id));
    const prefPartners = new Set(
      (profile?.preference?.partnershipTypes ?? []).map((p) => p.toLowerCase()),
    );

    const recommendations: ConnectionRecommendationItem[] = discoverable.map((b) => {
      const reasons: string[] = [];
      const shareFunding = Boolean(b.dataPermission?.shareFundingNeeds);
      const interests = shareFunding && b.investmentProfile ? b.investmentProfile.partnershipInterests : [];

      if (prefSectors.has(b.sectorId)) {
        reasons.push(`Active in preferred sector (${b.sector.name})`);
      } else {
        reasons.push(`Coastal enterprise in ${b.sector.name} (${b.county})`);
      }

      const matchingPartnerships = interests.filter((i) => prefPartners.has(i.toLowerCase()));
      if (matchingPartnerships.length > 0) {
        reasons.push(`Shared partnership interest: ${matchingPartnerships.join(', ')}`);
      } else if (interests.length > 0) {
        reasons.push(`Seeking: ${interests.join(', ')}`);
      }

      return {
        businessId: b.id,
        name: b.name,
        sectorName: b.sector.name,
        county: b.county,
        stage: b.stage,
        isDemoData: b.isDemoData,
        alignmentReasons: reasons,
        sharedNeedsAndOfferings: [...b.productsServices.slice(0, 3), ...interests.slice(0, 3)],
        suggestedIntroPrompt: `We are exploring coastal ${b.sector.name} partnerships in ${b.county}${interests[0] ? ` around ${interests[0]}` : ''}. Could we review additional operational metrics?`,
        canConnect: true,
      };
    });

    const nowIso = new Date().toISOString();
    const fallbackOverview =
      recommendations.length > 0
        ? `[Deterministic Connection Recommendations] Found ${recommendations.length} discoverable enterprise(s) without existing pending/accepted requests.`
        : 'You already have pending or accepted connections with all discoverable enterprises matching current filters.';

    const fallbackInsights: StructuredInsight[] = recommendations.slice(0, 3).map((rec) => ({
      title: `Partnership Candidate: ${rec.name}`,
      insightType: 'CONNECTION',
      summary: rec.alignmentReasons.join(' • '),
      finding: `Enterprise offers ${rec.sharedNeedsAndOfferings.join(', ') || rec.sectorName}.`,
      evidence: rec.alignmentReasons,
      businessImpact: 'Initiating a connection allows the business owner to review and grant granular data access.',
      recommendedAction: 'Review permitted profile and send tailored introduction message.',
      confidence: 'MEDIUM',
      limitations: ['Connection depends on owner approval and consent scopes.'],
      createdAt: nowIso,
    }));

    if (fallbackInsights.length === 0) {
      fallbackInsights.push({
        title: 'No Unconnected Candidates Remaining',
        insightType: 'CONNECTION',
        summary: fallbackOverview,
        finding: 'All discoverable enterprises already have active or pending connection requests.',
        evidence: [`Existing active/pending connections: ${connectedBizIds.size}`],
        businessImpact: 'Focus on responding to or following up with existing connections.',
        recommendedAction: 'Manage existing requests in Connection Requests.',
        confidence: 'HIGH',
        limitations: ['Only DISCOVERABLE businesses are eligible for recommendations.'],
        createdAt: nowIso,
      });
    }

    const aiResult = await this.aiService.runStructuredWithFallback({
      taskLabel: `Investor connection recommendations for ${user.id}`,
      systemPrompt: [
        'You are BlueHub Investor Connection & Partnership Advisor.',
        'STRICT RULES: Recommend connections ONLY from the supplied discoverable candidate list.',
        'Explain partnership synergy clearly without inventing revenue numbers or guaranteeing deal outcomes.',
        NARRATIVE_LIST_JSON_SHAPE,
      ].join('\n'),
      userPayload: {
        investorOrganization: profile?.organizationName ?? 'Investor',
        investorPreferences: profile?.preference ?? null,
        candidates: recommendations,
      },
      schema: aiNarrativeSummaryListSchema,
      fallback: () => buildFallbackNarrativeSummary(fallbackOverview, fallbackInsights),
    });

    return {
      overviewSummary: aiResult.data.overviewSummary,
      recommendations,
      structuredInsights: aiResult.data.structuredInsights,
      status: aiResult.status,
      providerName: aiResult.providerName,
      modelName: aiResult.modelName,
      unavailableReason: aiResult.unavailableReason,
      disclaimer: AI_INFORMATIONAL_DISCLAIMER,
      generatedAt: nowIso,
    };
  }
}

