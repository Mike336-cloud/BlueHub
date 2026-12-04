import type {
  AiDueDiligenceOutput,
  AiQuestionAnswerOutput,
  BusinessScenarioResultView,
  StructuredInsight,
} from '@bluehub/shared';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api-client';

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

export type ScenarioResult = BusinessScenarioResultView;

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
  connectionStatus: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN' | null;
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

export interface MarketIntelligenceResponse {
  overviewSummary: string;
  sectors: Array<{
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
  }>;
  crossSectorOpportunities: Array<{
    title: string;
    sectorsInvolved: string[];
    classification: 'EVIDENCE_LINKED' | 'ECOSYSTEM_HYPOTHESIS';
    rationale: string;
    evidenceBasis: string;
    limitations: string;
  }>;
  ecosystemHighlights: string[];
  structuredInsights: StructuredInsight[];
  externalMarketData: {
    integrated: boolean;
    status: 'LIVE' | 'PARTIAL' | 'UNAVAILABLE' | 'FUTURE_INTEGRATION_POINT';
    fetchedAt: string;
    coastalMarineConditions: Array<{
      hub: string;
      waveHeightMeters: number | null;
      wavePeriodSeconds: number | null;
      seaSurfaceTempC: number | null;
      observedAt: string;
      source: string;
    }>;
    kenyaSectorIndicators: Array<{
      indicatorCode: string;
      label: string;
      unit: string;
      latestYear: string | null;
      latestValue: number | null;
      previousYear: string | null;
      previousValue: number | null;
      source: string;
      sourceUrl: string;
    }>;
    plannedSources: string[];
    note: string;
  };
  privacyNotice: string;
  status: 'GENERATED' | 'UNAVAILABLE_FALLBACK';
  providerName: string;
  modelName: string;
  unavailableReason: string | null;
  disclaimer: string;
  generatedAt: string;
}

export interface AdminIntelligenceResponse {
  overviewSummary: string;
  metrics: {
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
  };
  structuredInsights: StructuredInsight[];
  privacyGuarantee: string;
  status: 'GENERATED' | 'UNAVAILABLE_FALLBACK';
  providerName: string;
  modelName: string;
  unavailableReason: string | null;
  disclaimer: string;
  generatedAt: string;
}

export function useMarketIntelligenceQuery() {
  return useQuery<MarketIntelligenceResponse>({
    queryKey: ['intelligence', 'market'],
    queryFn: () => apiRequest<MarketIntelligenceResponse>('/intelligence/market'),
  });
}

export function useAdminIntelligenceQuery() {
  return useQuery<AdminIntelligenceResponse>({
    queryKey: ['admin', 'intelligence'],
    queryFn: () => apiRequest<AdminIntelligenceResponse>('/admin/intelligence'),
  });
}

