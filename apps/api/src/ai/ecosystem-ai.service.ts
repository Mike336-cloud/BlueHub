import {
  AI_INFORMATIONAL_DISCLAIMER,
  aiNarrativeSummaryListSchema,
  KENYA_COASTAL_COUNTIES,
  type StructuredInsight,
} from '@bluehub/shared';
import { Injectable } from '@nestjs/common';
import {
  BusinessVerificationStatus,
  ConnectionStatus,
  OpportunityStatus,
  SectorStatus,
  ShareGrantStatus,
  UserRole,
  VisibilityLevel,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { calculateBusinessCompleteness } from '../businesses/completeness';
import type { AuthenticatedUser } from '../common/decorators/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from './ai.service';
import { buildFallbackNarrativeSummary } from './deterministic-fallback';
import {
  type ExternalMarketDataView,
  ExternalMarketFeedsService,
} from './external-market-feeds.service';
import { NARRATIVE_LIST_JSON_SHAPE } from './prompt-specs';

export interface SectorTrendSummaryItem {
  sectorId: string;
  sectorSlug: string;
  sectorName: string;
  businessCount: number;
  discoverableCount: number;
  seekingFundingCount: number;
  activeOpportunitiesCount: number;
  totalLedgerActivityCount: number;
  recent30DaysRecordsCount: number;
  topCounties: Array<{ county: string; count: number }>;
  commonChallengesOrGaps: string[];
}

export interface CrossSectorOpportunityItem {
  title: string;
  sectorsInvolved: string[];
  classification: 'EVIDENCE_LINKED' | 'ECOSYSTEM_HYPOTHESIS';
  rationale: string;
  evidenceBasis: string;
  limitations: string;
}

export interface MarketIntelligenceResponse {
  overviewSummary: string;
  sectors: SectorTrendSummaryItem[];
  crossSectorOpportunities: CrossSectorOpportunityItem[];
  ecosystemHighlights: string[];
  structuredInsights: StructuredInsight[];
  externalMarketData: ExternalMarketDataView;
  privacyNotice: string;
  status: 'GENERATED' | 'UNAVAILABLE_FALLBACK';
  providerName: string;
  modelName: string;
  unavailableReason: string | null;
  disclaimer: string;
  generatedAt: string;
}

export interface AdminPlatformMetricsSnapshot {
  usersTotal: number;
  businessOwnersTotal: number;
  businessOwnersOnboarded: number;
  investorsTotal: number;
  investorsOnboarded: number;
  businessesTotal: number;
  verifiedBusinessesCount: number;
  pendingVerificationCount: number;
  flaggedBusinessesCount: number;
  discoverableBusinessesCount: number;
  privateBusinessesCount: number;
  activeShareGrantsCount: number;
  connectionsTotal: number;
  connectionsAccepted: number;
  connectionsPending: number;
  aiReportsTotal: number;
  averageCompletenessPercent: number;
  underCompleteBusinessesCount: number;
  activeSectors: Array<{ name: string; slug: string; businessCount: number }>;
  underrepresentedCounties: string[];
  commonCompletenessGaps: Array<{ gap: string; count: number }>;
}

export interface AdminIntelligenceResponse {
  overviewSummary: string;
  metrics: AdminPlatformMetricsSnapshot;
  structuredInsights: StructuredInsight[];
  privacyGuarantee: string;
  status: 'GENERATED' | 'UNAVAILABLE_FALLBACK';
  providerName: string;
  modelName: string;
  unavailableReason: string | null;
  disclaimer: string;
  generatedAt: string;
}

@Injectable()
export class EcosystemAiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AiService,
    private readonly externalMarketFeeds: ExternalMarketFeedsService,
    private readonly auditService: AuditService,
  ) {}

  async getMarketIntelligence(
    user: AuthenticatedUser,
    forceExternalRefresh = false,
  ): Promise<MarketIntelligenceResponse> {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [externalMarketData, [sectors, businesses, opportunities]] = await Promise.all([
      this.externalMarketFeeds.fetchMarketContext(forceExternalRefresh),
      this.prisma.$transaction([
      this.prisma.sector.findMany({
        where: { status: SectorStatus.ACTIVE },
        orderBy: { sortOrder: 'asc' },
        select: { id: true, slug: true, name: true },
      }),
      this.prisma.business.findMany({
        where: { archivedAt: null },
        select: {
          id: true,
          sectorId: true,
          county: true,
          dataPermission: { select: { visibility: true } },
          investmentProfile: { select: { seekingFunding: true } },
          _count: { select: { financialRecords: true } },
        },
      }),
      this.prisma.opportunity.findMany({
        where: { status: OpportunityStatus.ACTIVE },
        select: { id: true, sectorId: true, title: true, opportunityType: true, county: true, isDemoData: true },
      }),
    ]),
    ]);

    const recentRecordCountsRaw = await this.prisma.financialRecord.groupBy({
      by: ['businessId'],
      where: { archivedAt: null, createdAt: { gte: thirtyDaysAgo } },
      _count: { _all: true },
    });
    const recentByBiz = new Map(recentRecordCountsRaw.map((r) => [r.businessId, r._count._all]));

    const sectorSummaries: SectorTrendSummaryItem[] = sectors.map((sec) => {
      const secBusinesses = businesses.filter((b) => b.sectorId === sec.id);
      const secOpps = opportunities.filter((o) => o.sectorId === sec.id);
      const countyCounts = new Map<string, number>();
      let discoverableCount = 0;
      let seekingFundingCount = 0;
      let totalLedgerActivityCount = 0;
      let recent30DaysRecordsCount = 0;

      for (const b of secBusinesses) {
        if (b.dataPermission?.visibility === VisibilityLevel.DISCOVERABLE) discoverableCount += 1;
        if (b.investmentProfile?.seekingFunding) seekingFundingCount += 1;
        totalLedgerActivityCount += b._count.financialRecords;
        recent30DaysRecordsCount += recentByBiz.get(b.id) ?? 0;
        countyCounts.set(b.county, (countyCounts.get(b.county) ?? 0) + 1);
      }

      const commonGaps: string[] = [];
      if (secBusinesses.length === 0) {
        commonGaps.push('No active businesses currently registered in this sector.');
      } else {
        if (discoverableCount < secBusinesses.length) {
          commonGaps.push(
            `${secBusinesses.length - discoverableCount} of ${secBusinesses.length} business(es) remain PRIVATE (not visible in investor discovery).`,
          );
        }
        if (secOpps.length === 0) {
          commonGaps.push('No active market/procurement opportunities currently listed for this sector.');
        }
      }

      return {
        sectorId: sec.id,
        sectorSlug: sec.slug,
        sectorName: sec.name,
        businessCount: secBusinesses.length,
        discoverableCount,
        seekingFundingCount,
        activeOpportunitiesCount: secOpps.length,
        totalLedgerActivityCount,
        recent30DaysRecordsCount,
        topCounties: Array.from(countyCounts.entries())
          .map(([county, count]) => ({ county, count }))
          .sort((a, b) => b.count - a.count),
        commonChallengesOrGaps: commonGaps,
      };
    });

    const crossSectorOpportunities: CrossSectorOpportunityItem[] = [];
    const fisheriesSec = sectorSummaries.find((s) => s.sectorSlug.includes('fisheries'));
    const tourismSec = sectorSummaries.find((s) => s.sectorSlug.includes('tourism'));

    if (fisheriesSec && tourismSec) {
      const hospitalityOfftake = opportunities.find((o) =>
        o.title.toLowerCase().includes('hospitality') || o.title.toLowerCase().includes('seafood'),
      );
      crossSectorOpportunities.push({
        title: 'Coastal Hospitality & Traceable Sustainable Seafood Supply Linkage',
        sectorsInvolved: [fisheriesSec.sectorName, tourismSec.sectorName],
        classification: hospitalityOfftake ? 'EVIDENCE_LINKED' : 'ECOSYSTEM_HYPOTHESIS',
        rationale:
          'Cold-chain seafood processors and mariculture collectives can supply fresh, traceable coastal proteins directly to coastal eco-lodges and hospitality operators.',
        evidenceBasis: hospitalityOfftake
          ? `Supported by active opportunity listing: "${hospitalityOfftake.title}" plus ${fisheriesSec.businessCount} fisheries and ${tourismSec.businessCount} tourism business(es).`
          : `Hypothesized synergy based on ${fisheriesSec.businessCount} fisheries and ${tourismSec.businessCount} tourism enterprises on platform (no confirmed purchase orders verified).`,
        limitations:
          'Actual B2B contract volumes depend on cold-chain delivery consistency, pricing agreements, and food-safety certification.',
      });
    }

    crossSectorOpportunities.push({
      title: 'Coastal Transport, Cold-Chain Logistics & Excursion Infrastructure',
      sectorsInvolved:
        sectors.length >= 2
          ? [sectors[0]!.name, sectors[1]!.name, 'Marine Transport & Logistics (Extensible Registry)']
          : ['Coastal Blue Economy Sectors'],
      classification: 'ECOSYSTEM_HYPOTHESIS',
      rationale:
        'Shared solar-hybrid marine propulsion, ice distribution, and coastal cold logistics reduce unit overhead across coastal food and eco-tourism operators.',
      evidenceBasis:
        'Ecosystem structural hypothesis; Maritime Transport and Ports sectors can be added directly via Admin Sector Registry when onboarded.',
      limitations:
        'Requires registered transport/logistics enterprises and verified demand before quantifying partnership value.',
    });

    const ecosystemHighlights = [
      `${businesses.length} active enterprise(s) aggregated across ${sectors.length} active sector(s).`,
      `${opportunities.length} active market/programme opportunity listing(s) on platform.`,
      'All market metrics reflect aggregated, non-private platform counts; individual PRIVATE ledgers are excluded.',
    ];

    const nowIso = new Date().toISOString();
    const fallbackOverview = `[Deterministic Market Summary] Aggregated activity across ${sectors.length} Blue Economy sector(s), ${businesses.length} active enterprise(s), and ${opportunities.length} active opportunity listing(s). External market feed status: ${externalMarketData.status}.`;
    const fallbackInsights: StructuredInsight[] = sectorSummaries.slice(0, 3).map((s) => ({
      title: `Sector Activity: ${s.sectorName}`,
      insightType: 'MARKET_TREND',
      summary: `${s.businessCount} enterprises (${s.discoverableCount} discoverable), ${s.totalLedgerActivityCount} ledger entries, and ${s.activeOpportunitiesCount} active opportunities.`,
      finding:
        s.topCounties.length > 0
          ? `Active counties: ${s.topCounties.map((c) => `${c.county} (${c.count})`).join(', ')}.`
          : 'No active enterprises registered yet.',
      evidence: [
        `Seeking funding: ${s.seekingFundingCount}`,
        `Recent 30-day record additions: ${s.recent30DaysRecordsCount}`,
      ],
      businessImpact: 'Helps sector participants and investors spot active coastal corridors and supply gaps.',
      recommendedAction:
        s.activeOpportunitiesCount > 0
          ? 'Review active sector opportunities and cross-sector supplier linkages.'
          : 'Administrators can publish curated sector programmes in this corridor.',
      confidence: s.businessCount >= 2 ? 'MEDIUM' : 'LOW',
      limitations: [
        'Reflects only participating BlueHub platform businesses (includes labelled synthetic demo enterprises).',
        'No external macro marine statistics connected.',
      ],
      createdAt: nowIso,
    }));

    const aiResult = await this.aiService.runStructuredWithFallback({
      taskLabel: 'Blue Economy market intelligence',
      systemPrompt: [
        'You are BlueHub Blue Economy Market Intelligence Analyst.',
        'STRICT INTEGRITY RULES:',
        '1. Use ONLY aggregated sector counts, opportunity counts, crossSectorOpportunities, and timestamped externalMarketData feeds in supplied context.',
        '2. NEVER invent Kenyan GDP, catch tonnage, tourist arrival numbers, or external statistics not present in externalMarketData.',
        '3. When citing externalMarketData (Open-Meteo Marine or World Bank v2), cite exact source and year/timestamp.',
        '4. Clearly distinguish evidenced opportunities from unverified ECOSYSTEM_HYPOTHESIS synergies.',
        NARRATIVE_LIST_JSON_SHAPE,
      ].join('\n'),
      userPayload: {
        sectors: sectorSummaries,
        crossSectorOpportunities,
        ecosystemHighlights,
        externalMarketData: externalMarketData.integrated
          ? {
              coastalMarineConditions: externalMarketData.coastalMarineConditions,
              kenyaSectorIndicators: externalMarketData.kenyaSectorIndicators,
            }
          : { status: externalMarketData.status },
      },
      schema: aiNarrativeSummaryListSchema,
      fallback: () => buildFallbackNarrativeSummary(fallbackOverview, fallbackInsights),
    });

    await this.auditService.log({
      actorUserId: user.id,
      action: 'AI_MARKET_INTELLIGENCE',
      targetType: 'PlatformMarket',
      targetId: 'blue-economy',
      metadata: { sectorCount: sectors.length, status: aiResult.status },
    });

    return {
      overviewSummary: aiResult.data.overviewSummary,
      sectors: sectorSummaries,
      crossSectorOpportunities,
      ecosystemHighlights,
      structuredInsights: aiResult.data.structuredInsights,
      externalMarketData,
      privacyNotice:
        'Aggregated non-identifying sector view only. Individual enterprise financial ledgers and PRIVATE business identities are never exposed.',
      status: aiResult.status,
      providerName: aiResult.providerName,
      modelName: aiResult.modelName,
      unavailableReason: aiResult.unavailableReason,
      disclaimer: AI_INFORMATIONAL_DISCLAIMER,
      generatedAt: nowIso,
    };
  }

  async getAdminIntelligence(user: AuthenticatedUser): Promise<AdminIntelligenceResponse> {
    const [
      usersTotal,
      businessOwnersTotal,
      businessOwnersOnboarded,
      investorsTotal,
      investorsOnboarded,
      businesses,
      sectors,
      activeShareGrantsCount,
      connectionsTotal,
      connectionsAccepted,
      connectionsPending,
      aiReportsTotal,
    ] = await this.prisma.$transaction([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { role: UserRole.BUSINESS_OWNER } }),
      this.prisma.user.count({ where: { role: UserRole.BUSINESS_OWNER, onboardingCompleted: true } }),
      this.prisma.user.count({ where: { role: UserRole.INVESTOR } }),
      this.prisma.user.count({ where: { role: UserRole.INVESTOR, onboardingCompleted: true } }),
      this.prisma.business.findMany({
        where: { archivedAt: null },
        select: {
          id: true,
          name: true,
          description: true,
          yearEstablished: true,
          county: true,
          town: true,
          productsServices: true,
          targetCustomers: true,
          contactEmail: true,
          contactPhone: true,
          operationalCapacity: true,
          employeeCount: true,
          verificationStatus: true,
          sectorId: true,
          sector: { select: { name: true, profileSchema: true } },
          profileData: { select: { data: true } },
          investmentProfile: {
            select: {
              growthObjectives: true,
              seekingFunding: true,
              fundingAmountMin: true,
              fundingAmountMax: true,
              fundingPurpose: true,
              partnershipInterests: true,
            },
          },
          dataPermission: { select: { visibility: true } },
        },
      }),
      this.prisma.sector.findMany({
        where: { status: SectorStatus.ACTIVE },
        orderBy: { sortOrder: 'asc' },
        select: { id: true, name: true, slug: true },
      }),
      this.prisma.dataShareGrant.count({ where: { status: ShareGrantStatus.ACTIVE } }),
      this.prisma.connectionRequest.count(),
      this.prisma.connectionRequest.count({ where: { status: ConnectionStatus.ACCEPTED } }),
      this.prisma.connectionRequest.count({ where: { status: ConnectionStatus.PENDING } }),
      this.prisma.aIReport.count(),
    ]);

    let completenessSum = 0;
    let underCompleteCount = 0;
    let verifiedCount = 0;
    let pendingVerifCount = 0;
    let flaggedCount = 0;
    let discoverableCount = 0;
    const gapCounts = new Map<string, number>();
    const activeCounties = new Set<string>();

    for (const b of businesses) {
      activeCounties.add(b.county.toLowerCase());
      if (b.verificationStatus === BusinessVerificationStatus.VERIFIED) verifiedCount += 1;
      if (b.verificationStatus === BusinessVerificationStatus.PENDING_REVIEW) pendingVerifCount += 1;
      if (b.verificationStatus === BusinessVerificationStatus.FLAGGED) flaggedCount += 1;
      if (b.dataPermission?.visibility === VisibilityLevel.DISCOVERABLE) discoverableCount += 1;

      const comp = calculateBusinessCompleteness({
        name: b.name,
        description: b.description,
        yearEstablished: b.yearEstablished,
        county: b.county,
        town: b.town,
        productsServices: b.productsServices,
        targetCustomers: b.targetCustomers,
        contactEmail: b.contactEmail,
        contactPhone: b.contactPhone,
        operationalCapacity: b.operationalCapacity,
        employeeCount: b.employeeCount,
        sectorSchemaRaw: b.sector.profileSchema,
        profileDataRaw: b.profileData?.data ?? null,
        investmentProfile: b.investmentProfile,
      });
      completenessSum += comp.scorePercent;
      if (comp.scorePercent < 80) underCompleteCount += 1;

      for (const gap of [
        ...comp.missingCoreFields,
        ...comp.missingSectorFields,
        ...comp.missingInvestmentFields,
      ]) {
        gapCounts.set(gap, (gapCounts.get(gap) ?? 0) + 1);
      }
    }

    const averageCompletenessPercent =
      businesses.length > 0 ? Math.round((completenessSum / businesses.length) * 10) / 10 : 0;

    const underrepresentedCounties = KENYA_COASTAL_COUNTIES.filter(
      (c) => !activeCounties.has(c.toLowerCase()),
    );

    const commonCompletenessGaps = Array.from(gapCounts.entries())
      .map(([gap, count]) => ({ gap, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const activeSectors = sectors.map((s) => ({
      name: s.name,
      slug: s.slug,
      businessCount: businesses.filter((b) => b.sectorId === s.id).length,
    }));

    const metrics: AdminPlatformMetricsSnapshot = {
      usersTotal,
      businessOwnersTotal,
      businessOwnersOnboarded,
      investorsTotal,
      investorsOnboarded,
      businessesTotal: businesses.length,
      verifiedBusinessesCount: verifiedCount,
      pendingVerificationCount: pendingVerifCount,
      flaggedBusinessesCount: flaggedCount,
      discoverableBusinessesCount: discoverableCount,
      privateBusinessesCount: businesses.length - discoverableCount,
      activeShareGrantsCount,
      connectionsTotal,
      connectionsAccepted,
      connectionsPending,
      aiReportsTotal,
      averageCompletenessPercent,
      underCompleteBusinessesCount: underCompleteCount,
      activeSectors,
      underrepresentedCounties,
      commonCompletenessGaps,
    };

    const nowIso = new Date().toISOString();
    const fallbackOverview = `[Deterministic Admin Summary] Platform manages ${businesses.length} active enterprise(s) averaging ${averageCompletenessPercent}% completeness, ${discoverableCount} discoverable, ${connectionsTotal} connection request(s), and ${underrepresentedCounties.length} uncovered coastal county/counties.`;
    const fallbackInsights: StructuredInsight[] = [
      {
        title: 'Onboarding & Profile Completeness',
        insightType: 'ADMIN_PLATFORM',
        summary: `Owner onboarding: ${businessOwnersOnboarded}/${businessOwnersTotal}; average enterprise completeness: ${averageCompletenessPercent}%.`,
        finding:
          commonCompletenessGaps.length > 0
            ? `Most frequent missing fields: ${commonCompletenessGaps.slice(0, 3).map((g) => `${g.gap} (${g.count})`).join(', ')}.`
            : 'No widespread profile completeness gaps detected.',
        evidence: [
          `Businesses below 80% completeness: ${underCompleteCount}/${businesses.length}`,
          `Pending verification backlog: ${pendingVerifCount}`,
        ],
        businessImpact: 'Incomplete profiles reduce investor discovery quality and due-diligence readiness.',
        recommendedAction:
          pendingVerifCount > 0
            ? 'Review pending enterprise verification queue in Admin Businesses.'
            : 'Target owner nudges on most common missing contact or sector attributes.',
        confidence: 'HIGH',
        limitations: ['Aggregated presence check only; private financial ledgers are excluded.'],
        createdAt: nowIso,
      },
      {
        title: 'Coastal Geographic & Sector Coverage',
        insightType: 'ECOSYSTEM',
        summary: `${activeSectors.length} active sectors; ${underrepresentedCounties.length} coastal county/counties without registered enterprises.`,
        finding:
          underrepresentedCounties.length > 0
            ? `Zero registered enterprises currently in: ${underrepresentedCounties.join(', ')}.`
            : 'All listed Kenyan coastal counties have registered representation.',
        evidence: activeSectors.map((s) => `${s.name}: ${s.businessCount} enterprise(s)`),
        businessImpact: 'Closing county coverage gaps broadens Blue Economy resilience and investor pipeline.',
        recommendedAction:
          underrepresentedCounties.length > 0
            ? `Plan coastal SME outreach or list regional programmes in ${underrepresentedCounties.slice(0, 2).join(', ')}.`
            : 'Consider adding Maritime Transport or Marine Services sectors when partner pipelines onboard.',
        confidence: 'HIGH',
        limitations: ['Reflects registered platform accounts only.'],
        createdAt: nowIso,
      },
    ];

    const aiResult = await this.aiService.runStructuredWithFallback({
      taskLabel: 'Admin platform intelligence',
      systemPrompt: [
        'You are BlueHub Platform Governance & Ecosystem Intelligence Analyst.',
        'STRICT INTEGRITY RULES:',
        '1. Use ONLY the aggregated metrics object supplied (zero private financial amounts exist or are permitted).',
        '2. Identify onboarding bottlenecks, profile completeness gaps, sector/county coverage gaps, and investor-business engagement patterns.',
        NARRATIVE_LIST_JSON_SHAPE,
      ].join('\n'),
      userPayload: { aggregatedPlatformMetrics: metrics },
      schema: aiNarrativeSummaryListSchema,
      fallback: () => buildFallbackNarrativeSummary(fallbackOverview, fallbackInsights),
    });

    await this.auditService.log({
      actorUserId: user.id,
      action: 'AI_ADMIN_INTELLIGENCE',
      targetType: 'Platform',
      targetId: 'admin-intelligence',
      metadata: { status: aiResult.status },
    });

    return {
      overviewSummary: aiResult.data.overviewSummary,
      metrics,
      structuredInsights: aiResult.data.structuredInsights,
      privacyGuarantee:
        'Aggregated governance view strictly excludes private business financial ledgers and individual transaction records.',
      status: aiResult.status,
      providerName: aiResult.providerName,
      modelName: aiResult.modelName,
      unavailableReason: aiResult.unavailableReason,
      disclaimer: AI_INFORMATIONAL_DISCLAIMER,
      generatedAt: nowIso,
    };
  }
}

