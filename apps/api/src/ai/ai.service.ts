import {
  AI_INFORMATIONAL_DISCLAIMER,
  type AiBusinessIntelligenceOutput,
  aiBusinessIntelligenceOutputSchema,
  type AiQuestionAnswerOutput,
  aiQuestionAnswerOutputSchema,
  type AiReadinessNarrative,
  aiReadinessNarrativeSchema,
  type BusinessAnalyticsSummary,
  type BusinessScenarioResultView,
  type DeterministicBusinessIntelligence,
} from '@bluehub/shared';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { AIReportStatus, AIReportType, Prisma } from '@prisma/client';
import type { ZodType } from 'zod';
import { AuditService } from '../audit/audit.service';
import { BusinessesService } from '../businesses/businesses.service';
import type { AuthenticatedUser } from '../common/decorators/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';
import { AI_PROVIDER_TOKEN, type AiProvider } from './ai-provider.interface';
import {
  computeBusinessIntelligence,
  computeWhatIfScenario,
} from './business-intelligence.calculator';
import { ContextBuilderService, type SingleBusinessAiContext } from './context-builder.service';
import {
  buildFallbackBusinessQa,
  buildFallbackPerformanceInsight,
  buildFallbackReadinessNarrative,
  buildFallbackScenarioInterpretation,
  ensureUpgradedPerformanceFields,
} from './deterministic-fallback';
import {
  PERFORMANCE_JSON_SHAPE,
  QA_JSON_SHAPE,
} from './prompt-specs';
import {
  AskBusinessAiDto,
  BusinessScenarioDto,
  GenerateAiRequestDto,
} from './dto/ai.dto';

export interface AiInsightsResult {
  id: string;
  businessId: string;
  status: AIReportStatus;
  providerName: string | null;
  modelName: string | null;
  unavailableReason: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  disclaimer: string;
  generatedAt: Date;
  metricsSnapshot: BusinessAnalyticsSummary;
  deterministicIntelligence: DeterministicBusinessIntelligence;
  insights: AiBusinessIntelligenceOutput;
}

export interface BusinessAskAiResult extends AiQuestionAnswerOutput {
  businessId: string;
  question: string;
  status: 'GENERATED' | 'UNAVAILABLE_FALLBACK';
  providerName: string | null;
  modelName: string | null;
  unavailableReason: string | null;
  disclaimer: string;
  answeredAt: string;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    @Inject(AI_PROVIDER_TOKEN) private readonly aiProvider: AiProvider,
    private readonly contextBuilder: ContextBuilderService,
    private readonly businessesService: BusinessesService,
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async runStructuredWithFallback<T>(params: {
    taskLabel: string;
    systemPrompt: string;
    userPayload: unknown;
    schema: ZodType<T>;
    fallback: () => T;
    fallbackReasonPrefix?: string;
  }): Promise<{
    data: T;
    status: 'GENERATED' | 'UNAVAILABLE_FALLBACK';
    providerName: string;
    modelName: string;
    unavailableReason: string | null;
  }> {
    const providerInfo = this.aiProvider.getProviderInfo();

    if (!this.aiProvider.isConfigured()) {
      return {
        data: params.fallback(),
        status: 'UNAVAILABLE_FALLBACK',
        providerName: providerInfo.providerName,
        modelName: providerInfo.modelName,
        unavailableReason:
          params.fallbackReasonPrefix ??
          'No AI_API_KEY configured. Showing deterministic fallback summary instead of a live LLM call.',
      };
    }

    try {
      const data = await this.aiProvider.generateStructuredJson({
        systemPrompt: params.systemPrompt,
        userPrompt: JSON.stringify(params.userPayload),
        schema: params.schema,
      });
      return {
        data,
        status: 'GENERATED',
        providerName: providerInfo.providerName,
        modelName: providerInfo.modelName,
        unavailableReason: null,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Provider failure';
      this.logger.warn(`${params.taskLabel} fell back: ${msg}`);
      return {
        data: params.fallback(),
        status: 'UNAVAILABLE_FALLBACK',
        providerName: providerInfo.providerName,
        modelName: providerInfo.modelName,
        unavailableReason: `AI provider unavailable (${msg}). Showing deterministic fallback summary.`,
      };
    }
  }

  private buildPerformanceSystemPrompt(): string {
    return [
      'You are BlueHub AI Business Intelligence Analyst for coastal Blue Economy enterprises.',
      'STRICT INTEGRITY RULES:',
      '1. Reference ONLY facts and numbers explicitly present in the supplied JSON context and deterministicIntelligence.',
      '2. NEVER invent, alter, recalculate, or extrapolate authoritative financial figures.',
      '3. Summarize revenue, expense trends, margin shifts, unusual activity, and cost drivers from supplied data.',
      '4. Populate structuredInsights and prioritizedRecommendations grounded strictly in evidence.',
      '5. Explicitly explain forecastInterpretation and readinessGuidance, calling out insufficient data clearly and NEVER guaranteeing funding or returns.',
      PERFORMANCE_JSON_SHAPE,
    ].join('\n');
  }

  private buildReadinessSystemPrompt(): string {
    return [
      'You are BlueHub Investment Readiness Narrative Assistant.',
      'STRICT INTEGRITY RULES:',
      '1. Reference ONLY facts and numbers explicitly present in the supplied JSON context.',
      '2. NEVER fabricate certifications, financial metrics, or market statistics.',
      '3. Explicitly call out information gaps and state clearly when records are insufficient to evaluate a dimension.',
      '4. NEVER recommend an investment, guarantee returns, or issue a credit rating.',
      '5. Return valid JSON matching keys: overviewNarrative (string), strengthsSupportedByData (string[]), identifiedInformationGaps (string[]), areasRequiringFurtherAssessment (string[]), sectorContextCommentary (string).',
    ].join('\n');
  }

  async generatePerformanceInsights(
    businessId: string,
    user: AuthenticatedUser,
    dto: GenerateAiRequestDto,
  ): Promise<AiInsightsResult> {
    const context = await this.contextBuilder.buildSingleBusinessContext(businessId, user, {
      startDate: dto.startDate,
      endDate: dto.endDate,
    });
    const deterministicIntelligence = computeBusinessIntelligence(context);

    const execResult = await this.runStructuredWithFallback({
      taskLabel: `AI insight generation for business ${businessId}`,
      systemPrompt: this.buildPerformanceSystemPrompt(),
      userPayload: { context, deterministicIntelligence },
      schema: aiBusinessIntelligenceOutputSchema,
      fallback: () => buildFallbackPerformanceInsight(context, deterministicIntelligence),
    });

    const enrichedInsights = ensureUpgradedPerformanceFields(
      execResult.data,
      context,
      deterministicIntelligence,
    );
    const status =
      execResult.status === 'GENERATED'
        ? AIReportStatus.GENERATED
        : AIReportStatus.UNAVAILABLE_FALLBACK;

    const saved = await this.prisma.$transaction(async (tx) => {
      const report = await tx.aIReport.create({
        data: {
          businessId,
          generatedByUserId: user.id,
          reportType: AIReportType.PERFORMANCE_SUMMARY,
          status,
          providerName: execResult.providerName,
          modelName: execResult.modelName,
          periodStart: context.analytics.periodStart
            ? new Date(`${context.analytics.periodStart}T00:00:00Z`)
            : null,
          periodEnd: context.analytics.periodEnd
            ? new Date(`${context.analytics.periodEnd}T00:00:00Z`)
            : null,
          metricsSnapshot: context.analytics as unknown as Prisma.InputJsonValue,
          narrativeContent: {
            insights: enrichedInsights,
            deterministicIntelligence,
            unavailableReason: execResult.unavailableReason,
          } as unknown as Prisma.InputJsonValue,
          disclaimer: AI_INFORMATIONAL_DISCLAIMER,
          isDemoData: context.business.isDemoData,
        },
      });

      await this.auditService.log(
        {
          actorUserId: user.id,
          businessId,
          action: 'AI_INSIGHTS_GENERATED',
          targetType: 'AIReport',
          targetId: report.id,
          metadata: { status, providerName: execResult.providerName },
        },
        tx,
      );

      return report;
    });

    return {
      id: saved.id,
      businessId: saved.businessId,
      status: saved.status,
      providerName: saved.providerName,
      modelName: saved.modelName,
      unavailableReason: execResult.unavailableReason,
      periodStart: context.analytics.periodStart,
      periodEnd: context.analytics.periodEnd,
      disclaimer: saved.disclaimer,
      generatedAt: saved.generatedAt,
      metricsSnapshot: context.analytics,
      deterministicIntelligence,
      insights: enrichedInsights,
    };
  }

  async listPerformanceInsights(
    businessId: string,
    user: AuthenticatedUser,
  ): Promise<AiInsightsResult[]> {
    await this.businessesService.assertMemberAccess(businessId, user);

    const rows = await this.prisma.aIReport.findMany({
      where: { businessId, reportType: AIReportType.PERFORMANCE_SUMMARY },
      orderBy: { generatedAt: 'desc' },
      take: 15,
    });

    return rows.map((r) => {
      const narrative = r.narrativeContent as unknown as {
        insights: AiBusinessIntelligenceOutput;
        deterministicIntelligence?: DeterministicBusinessIntelligence;
        unavailableReason?: string | null;
      };
      const fallbackAnalytics = r.metricsSnapshot as unknown as BusinessAnalyticsSummary;
      const defaultIntel: DeterministicBusinessIntelligence = narrative.deterministicIntelligence ?? {
        latestMonth: null,
        previousMonth: null,
        revenueChangePercent: null,
        expenseChangePercent: null,
        latestSurplusMarginPercent: fallbackAnalytics.surplusMarginPercent ?? null,
        marginChangePoints: null,
        topRevenueCategories: [],
        topExpenseCategories: [],
        unusualActivityAlerts: [],
        forecast: {
          available: false,
          insufficientReason: 'Historical insight record created before trend forecast tracking.',
          method: 'Linear trend extrapolation',
          basedOnMonths: fallbackAnalytics.monthlyTrends?.length ?? 0,
          currency: fallbackAnalytics.currency ?? 'KES',
          nextMonthProjectedRevenue: null,
          nextMonthProjectedExpenses: null,
          nextMonthProjectedSurplus: null,
          revenueLowEstimate: null,
          revenueHighEstimate: null,
          assumptions: [],
          limitations: [],
        },
        readiness: {
          completenessPercent: fallbackAnalytics.dataQuality?.profileCompletenessPercent ?? 0,
          hasMinimumFinancialTrackRecord: (fallbackAnalytics.dataQuality?.monthsWithSales ?? 0) >= 3,
          hasOperationalRecords: (fallbackAnalytics.recordCounts?.OPERATIONAL ?? 0) > 0,
          missingFinancialItems: [],
          missingProfileItems: [],
          missingOperationalItems: [],
          documentPreparationChecklist: [],
        },
      };

      return {
        id: r.id,
        businessId: r.businessId,
        status: r.status,
        providerName: r.providerName,
        modelName: r.modelName,
        unavailableReason: narrative.unavailableReason ?? null,
        periodStart: r.periodStart ? r.periodStart.toISOString().slice(0, 10) : null,
        periodEnd: r.periodEnd ? r.periodEnd.toISOString().slice(0, 10) : null,
        disclaimer: r.disclaimer,
        generatedAt: r.generatedAt,
        metricsSnapshot: fallbackAnalytics,
        deterministicIntelligence: defaultIntel,
        insights: narrative.insights,
      };
    });
  }

  async simulateScenario(
    businessId: string,
    user: AuthenticatedUser,
    dto: BusinessScenarioDto,
  ): Promise<BusinessScenarioResultView> {
    const context = await this.contextBuilder.buildSingleBusinessContext(businessId, user, {});
    const computed = computeWhatIfScenario(context, {
      revenueChangePercent: dto.revenueChangePercent,
      expenseChangePercent: dto.expenseChangePercent,
      horizonMonths: dto.horizonMonths,
    });

    const fallbackPayload = buildFallbackScenarioInterpretation(context, computed);

    const execResult = await this.runStructuredWithFallback<AiQuestionAnswerOutput>({
      taskLabel: `What-if scenario for business ${businessId}`,
      systemPrompt: [
        'You are BlueHub Scenario Planning Assistant.',
        'STRICT RULES: Do NOT recalculate or alter the scenario numbers in computedScenario.',
        'Explain the practical operational trade-offs, risks, and assumptions behind these exact figures in plain business language.',
        'If computedScenario.available is false, clearly state why the simulation cannot run and what data is missing.',
        QA_JSON_SHAPE,
      ].join('\n'),
      userPayload: { business: context.business.name, computedScenario: computed },
      schema: aiQuestionAnswerOutputSchema,
      fallback: () => ({
        answer: fallbackPayload.aiCommentary,
        confidence: fallbackPayload.structuredInsight.confidence,
        evidenceUsed: computed.assumptions,
        dataGapsAndLimits: computed.limitations,
        suggestedNextQuestions: [],
        structuredInsight: fallbackPayload.structuredInsight,
      }),
    });

    return {
      businessId,
      ...computed,
      aiCommentary: execResult.data.answer,
      structuredInsight: execResult.data.structuredInsight,
      status: execResult.status,
      providerName: execResult.providerName,
      modelName: execResult.modelName,
      unavailableReason: execResult.unavailableReason,
      disclaimer: AI_INFORMATIONAL_DISCLAIMER,
      generatedAt: new Date().toISOString(),
    };
  }

  async askBusinessQuestion(
    businessId: string,
    user: AuthenticatedUser,
    dto: AskBusinessAiDto,
  ): Promise<BusinessAskAiResult> {
    const context = await this.contextBuilder.buildSingleBusinessContext(businessId, user, {
      startDate: dto.startDate,
      endDate: dto.endDate,
    });
    const deterministicIntelligence = computeBusinessIntelligence(context);

    const execResult = await this.runStructuredWithFallback({
      taskLabel: `Ask BlueHub AI for business ${businessId}`,
      systemPrompt: [
        'You are BlueHub Ask-AI Decision Assistant for a single Blue Economy enterprise.',
        'STRICT INTEGRITY RULES:',
        '1. Answer ONLY using facts, metrics, and categories inside the supplied context and deterministicIntelligence.',
        '2. NEVER invent figures, tax advice, loan approvals, or guaranteed returns.',
        '3. If data needed to answer the question is missing or insufficient, state that explicitly.',
        QA_JSON_SHAPE,
      ].join('\n'),
      userPayload: {
        question: dto.question,
        context,
        deterministicIntelligence,
      },
      schema: aiQuestionAnswerOutputSchema,
      fallback: () =>
        buildFallbackBusinessQa(context, deterministicIntelligence, dto.question),
    });

    await this.auditService.log({
      actorUserId: user.id,
      businessId,
      action: 'AI_BUSINESS_QA',
      targetType: 'Business',
      targetId: businessId,
      metadata: {
        status: execResult.status,
        questionLength: dto.question.length,
      },
    });

    return {
      businessId,
      question: dto.question,
      ...execResult.data,
      status: execResult.status,
      providerName: execResult.providerName,
      modelName: execResult.modelName,
      unavailableReason: execResult.unavailableReason,
      disclaimer: AI_INFORMATIONAL_DISCLAIMER,
      answeredAt: new Date().toISOString(),
    };
  }

  async generateReadinessNarrative(context: SingleBusinessAiContext): Promise<{
    status: AIReportStatus;
    providerName: string;
    modelName: string;
    unavailableReason: string | null;
    narrative: AiReadinessNarrative;
  }> {
    const res = await this.runStructuredWithFallback({
      taskLabel: `Readiness narrative for ${context.business.id}`,
      systemPrompt: this.buildReadinessSystemPrompt(),
      userPayload: context,
      schema: aiReadinessNarrativeSchema,
      fallback: () => buildFallbackReadinessNarrative(context),
      fallbackReasonPrefix:
        'No AI_API_KEY configured. Narrative populated using deterministic fallback.',
    });

    return {
      status:
        res.status === 'GENERATED'
          ? AIReportStatus.GENERATED
          : AIReportStatus.UNAVAILABLE_FALLBACK,
      providerName: res.providerName,
      modelName: res.modelName,
      unavailableReason: res.unavailableReason,
      narrative: res.data,
    };
  }
}
