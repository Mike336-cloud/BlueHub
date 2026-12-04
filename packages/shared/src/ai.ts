import { z } from 'zod';
import type { BusinessAnalyticsSummary } from './analytics';

export const AI_INFORMATIONAL_DISCLAIMER =
  'Informational insight only. This output is NOT a verified financial audit, credit rating, investment recommendation, loan approval, or guarantee of financial returns.';

export const aiPerformanceInsightSchema = z.object({
  executiveSummary: z.string().min(10).max(1500),
  recordedFactHighlights: z.array(z.string().min(1)).max(10),
  aiObservations: z.array(z.string().min(1)).max(10),
  unusualPatterns: z.array(z.string().min(1)).max(8),
  missingDataAndUncertainty: z.array(z.string().min(1)).max(10),
  operationalFocusAreas: z.array(z.string().min(1)).max(8),
});

export type AiPerformanceInsight = z.infer<typeof aiPerformanceInsightSchema>;

export const aiReadinessNarrativeSchema = z.object({
  overviewNarrative: z.string().min(10).max(1500),
  strengthsSupportedByData: z.array(z.string().min(1)).max(10),
  identifiedInformationGaps: z.array(z.string().min(1)).max(12),
  areasRequiringFurtherAssessment: z.array(z.string().min(1)).max(10),
  sectorContextCommentary: z.string().min(10).max(1200),
});

export type AiReadinessNarrative = z.infer<typeof aiReadinessNarrativeSchema>;

export interface InvestmentReadinessReportContent {
  generatedAt: string;
  periodStart: string | null;
  periodEnd: string | null;
  disclaimer: string;
  isDemoData: boolean;
  sections: {
    businessOverview: {
      name: string;
      description: string;
      county: string;
      town: string | null;
      stage: string;
      yearEstablished: number | null;
      profileCompletenessPercent: number;
      overviewNarrative: string;
    };
    sectorAndCategory: {
      sectorName: string;
      categoryName: string;
      sectorContextCommentary: string;
    };
    productsAndServices: {
      productsServices: string[];
      targetCustomers: string | null;
    };
    performanceIndicators: {
      currency: string;
      hasSufficientFinancialData: boolean;
      totalRevenue: number | null;
      totalExpenses: number | null;
      operatingSurplus: number | null;
      surplusMarginPercent: number | null;
      totalRecords: number;
    };
    revenueAndExpenseTrends: BusinessAnalyticsSummary['monthlyTrends'];
    operationalInformation: {
      operationalCapacity: string | null;
      employeeCount: number | null;
      sectorAttributes: Record<string, unknown>;
      operationalIndicators: BusinessAnalyticsSummary['operationalIndicators'];
    };
    growthObjectives: string | null;
    fundingOrPartnershipRequirements: {
      seekingFunding: boolean;
      fundingAmountMin: number | null;
      fundingAmountMax: number | null;
      currency: string;
      fundingPurpose: string | null;
      partnershipInterests: string[];
    };
    strengthsSupportedByData: string[];
    identifiedInformationGaps: string[];
    areasRequiringFurtherAssessment: string[];
  };
}

export const insightConfidenceSchema = z.enum(['HIGH', 'MEDIUM', 'LOW', 'INSUFFICIENT_DATA']);
export type InsightConfidence = z.infer<typeof insightConfidenceSchema>;

export const insightTypeSchema = z.enum([
  'PERFORMANCE',
  'COST_DRIVER',
  'RECOMMENDATION',
  'FORECAST',
  'READINESS',
  'OPPORTUNITY_MATCH',
  'COMPARISON',
  'DUE_DILIGENCE',
  'CONNECTION',
  'MARKET_TREND',
  'CROSS_SECTOR',
  'ECOSYSTEM',
  'ADMIN_PLATFORM',
]);
export type InsightType = z.infer<typeof insightTypeSchema>;

export const structuredInsightSchema = z.object({
  title: z.string().min(3).max(200),
  insightType: insightTypeSchema,
  summary: z.string().min(5).max(1000),
  finding: z.string().min(5).max(1200),
  evidence: z.array(z.string().min(1)).max(8),
  businessImpact: z.string().min(3).max(800),
  recommendedAction: z.string().min(3).max(800),
  confidence: insightConfidenceSchema,
  limitations: z.array(z.string().min(1)).max(8),
  createdAt: z.string().optional(),
});
export type StructuredInsight = z.infer<typeof structuredInsightSchema>;

export const prioritizedRecommendationSchema = z.object({
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  title: z.string().min(3).max(180),
  observedIssueOrOpportunity: z.string().min(5).max(800),
  supportingData: z.array(z.string().min(1)).max(6),
  whyItMatters: z.string().min(5).max(700),
  suggestedAction: z.string().min(5).max(700),
  assumptionsAndGaps: z.string().min(3).max(700),
});
export type PrioritizedRecommendation = z.infer<typeof prioritizedRecommendationSchema>;

export const aiBusinessIntelligenceOutputSchema = aiPerformanceInsightSchema.extend({
  structuredInsights: z.array(structuredInsightSchema).max(8).optional(),
  prioritizedRecommendations: z.array(prioritizedRecommendationSchema).max(6).optional(),
  forecastInterpretation: z.string().max(1400).optional(),
  readinessGuidance: z.string().max(1400).optional(),
});
export type AiBusinessIntelligenceOutput = z.infer<typeof aiBusinessIntelligenceOutputSchema>;

export interface DeterministicCategoryShare {
  category: string;
  total: number;
  sharePercent: number;
  count: number;
}

export interface DeterministicForecastSummary {
  available: boolean;
  insufficientReason: string | null;
  method: string;
  basedOnMonths: number;
  currency: string;
  nextMonthProjectedRevenue: number | null;
  nextMonthProjectedExpenses: number | null;
  nextMonthProjectedSurplus: number | null;
  revenueLowEstimate: number | null;
  revenueHighEstimate: number | null;
  assumptions: string[];
  limitations: string[];
}

export interface DeterministicReadinessBreakdown {
  completenessPercent: number;
  hasMinimumFinancialTrackRecord: boolean;
  hasOperationalRecords: boolean;
  missingFinancialItems: string[];
  missingProfileItems: string[];
  missingOperationalItems: string[];
  documentPreparationChecklist: string[];
}

export interface DeterministicBusinessIntelligence {
  latestMonth: string | null;
  previousMonth: string | null;
  revenueChangePercent: number | null;
  expenseChangePercent: number | null;
  latestSurplusMarginPercent: number | null;
  marginChangePoints: number | null;
  topRevenueCategories: DeterministicCategoryShare[];
  topExpenseCategories: DeterministicCategoryShare[];
  unusualActivityAlerts: string[];
  forecast: DeterministicForecastSummary;
  readiness: DeterministicReadinessBreakdown;
}

export const aiQuestionAnswerOutputSchema = z.object({
  answer: z.string().min(10).max(2000),
  confidence: insightConfidenceSchema,
  evidenceUsed: z.array(z.string().min(1)).max(8),
  dataGapsAndLimits: z.array(z.string().min(1)).max(8),
  suggestedNextQuestions: z.array(z.string().min(1)).max(5),
  structuredInsight: structuredInsightSchema,
});
export type AiQuestionAnswerOutput = z.infer<typeof aiQuestionAnswerOutputSchema>;

export interface BusinessScenarioResultView {
  businessId: string;
  available: boolean;
  insufficientReason: string | null;
  currency: string;
  baselineMonthlyRevenue: number | null;
  baselineMonthlyExpenses: number | null;
  baselineMonthlySurplus: number | null;
  scenarioMonthlyRevenue: number | null;
  scenarioMonthlyExpenses: number | null;
  scenarioMonthlySurplus: number | null;
  projectedHorizonSurplus: number | null;
  deltaMonthlySurplus: number | null;
  horizonMonths: number;
  assumptions: string[];
  limitations: string[];
  aiCommentary: string;
  structuredInsight: StructuredInsight;
  status: 'GENERATED' | 'UNAVAILABLE_FALLBACK';
  providerName: string | null;
  modelName: string | null;
  unavailableReason: string | null;
  disclaimer: string;
  generatedAt: string;
}

export const aiNarrativeSummaryListSchema = z.object({
  overviewSummary: z.string().min(10).max(1500),
  structuredInsights: z.array(structuredInsightSchema).min(1).max(8),
});
export type AiNarrativeSummaryList = z.infer<typeof aiNarrativeSummaryListSchema>;

export const aiDueDiligenceOutputSchema = aiQuestionAnswerOutputSchema.extend({
  verifiedPlatformFacts: z.array(z.string().min(1)).max(8),
  businessDeclaredClaims: z.array(z.string().min(1)).max(8),
  missingOrUnsharedEvidence: z.array(z.string().min(1)).max(8),
  recommendedVerificationQuestions: z.array(z.string().min(1)).max(6),
});
export type AiDueDiligenceOutput = z.infer<typeof aiDueDiligenceOutputSchema>;

