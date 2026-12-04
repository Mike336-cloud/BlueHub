import type {
  AiBusinessIntelligenceOutput,
  BusinessAnalyticsSummary,
  DeterministicBusinessIntelligence,
  InvestmentReadinessReportContent,
  RecordType,
  SectorProfileSchemaDefinition,
} from '@bluehub/shared';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api-client';

export interface BusinessDetailItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  sectorId: string;
  categoryId: string;
  yearEstablished: number | null;
  stage: 'IDEA' | 'EARLY' | 'GROWTH' | 'ESTABLISHED';
  county: string;
  town: string | null;
  productsServices: string[];
  targetCustomers: string | null;
  websiteUrl: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  operationalCapacity: string | null;
  employeeCount: number | null;
  verificationStatus: string;
  isDemoData: boolean;
  sector: {
    id: string;
    slug: string;
    name: string;
    icon: string;
    profileSchema: SectorProfileSchemaDefinition;
  };
  category: {
    id: string;
    slug: string;
    name: string;
  };
  profileData: {
    schemaVersion: number;
    data: Record<string, unknown>;
    updatedAt: string;
  } | null;
  investmentProfile: {
    growthObjectives: string | null;
    seekingFunding: boolean;
    fundingAmountMin: string | number | null;
    fundingAmountMax: string | number | null;
    currency: string;
    fundingPurpose: string | null;
    partnershipInterests: string[];
  } | null;
  dataPermission: {
    visibility: 'PRIVATE' | 'DISCOVERABLE';
    shareFinancialSummary: boolean;
    shareOperationalMetrics: boolean;
    shareFundingNeeds: boolean;
    shareContactDetails: boolean;
  } | null;
}

export interface BusinessCompletenessView {
  scorePercent: number;
  completedCount: number;
  totalCount: number;
  missingCoreFields: string[];
  missingSectorFields: string[];
  missingInvestmentFields: string[];
}

export interface FinancialRecordItem {
  id: string;
  businessId: string;
  recordType: RecordType;
  amount: number;
  currency: string;
  recordDate: string;
  category: string | null;
  description: string;
  isDemoData: boolean;
  createdAt: string;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface DataImportItem {
  id: string;
  businessId: string;
  fileName: string;
  status: 'PENDING' | 'COMPLETED' | 'COMPLETED_WITH_ERRORS' | 'FAILED';
  totalRows: number;
  acceptedRows: number;
  rejectedRows: number;
  rowErrors: Array<{
    rowNumber: number;
    raw: Record<string, string>;
    errors: string[];
  }>;
  createdAt: string;
}

export interface PermissionsOverviewItem {
  permission: {
    id: string;
    businessId: string;
    visibility: 'PRIVATE' | 'DISCOVERABLE';
    shareFinancialSummary: boolean;
    shareOperationalMetrics: boolean;
    shareFundingNeeds: boolean;
    shareContactDetails: boolean;
    updatedAt: string;
  };
  grants: Array<{
    id: string;
    investorProfileId: string;
    organizationName: string;
    investorType: string;
    scopes: string[];
    status: 'ACTIVE' | 'REVOKED';
    notes: string | null;
    grantedAt: string;
    revokedAt: string | null;
  }>;
  history: Array<{
    id: string;
    action: string;
    targetType: string;
    targetId: string;
    metadata: Record<string, unknown> | null;
    createdAt: string;
  }>;
}

export interface BusinessConnectionItem {
  id: string;
  businessId: string;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN';
  message: string;
  responseNote: string | null;
  respondedAt: string | null;
  isDemoData: boolean;
  createdAt: string;
  investor: {
    id: string;
    organizationName: string;
    investorType: string;
    county: string | null;
    bio: string | null;
  };
}

export function useMyBusinessesQuery(enabled = true) {
  return useQuery<BusinessDetailItem[]>({
    queryKey: ['businesses', 'mine'],
    queryFn: () => apiRequest<BusinessDetailItem[]>('/businesses/mine'),
    enabled,
  });
}

export function useBusinessCompletenessQuery(businessId: string | undefined) {
  return useQuery<BusinessCompletenessView>({
    queryKey: ['businesses', businessId, 'completeness'],
    queryFn: () =>
      apiRequest<BusinessCompletenessView>(`/businesses/${businessId}/completeness`),
    enabled: Boolean(businessId),
  });
}

export function useBusinessAnalyticsQuery(
  businessId: string | undefined,
  params: { startDate?: string; endDate?: string } = {},
) {
  const qs = new URLSearchParams();
  if (params.startDate) qs.set('startDate', params.startDate);
  if (params.endDate) qs.set('endDate', params.endDate);
  const querySuffix = qs.toString() ? `?${qs.toString()}` : '';

  return useQuery<BusinessAnalyticsSummary>({
    queryKey: ['businesses', businessId, 'analytics', params.startDate ?? '', params.endDate ?? ''],
    queryFn: () =>
      apiRequest<BusinessAnalyticsSummary>(
        `/businesses/${businessId}/analytics${querySuffix}`,
      ),
    enabled: Boolean(businessId),
  });
}

export function useBusinessRecordsQuery(
  businessId: string | undefined,
  params: {
    page?: number;
    limit?: number;
    recordType?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
  } = {},
) {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.recordType) qs.set('recordType', params.recordType);
  if (params.search) qs.set('search', params.search);
  if (params.startDate) qs.set('startDate', params.startDate);
  if (params.endDate) qs.set('endDate', params.endDate);

  return useQuery<PaginatedResult<FinancialRecordItem>>({
    queryKey: ['businesses', businessId, 'records', params],
    queryFn: () =>
      apiRequest<PaginatedResult<FinancialRecordItem>>(
        `/businesses/${businessId}/records?${qs.toString()}`,
      ),
    enabled: Boolean(businessId),
  });
}

export function useBusinessImportsQuery(businessId: string | undefined) {
  return useQuery<PaginatedResult<DataImportItem>>({
    queryKey: ['businesses', businessId, 'imports'],
    queryFn: () =>
      apiRequest<PaginatedResult<DataImportItem>>(`/businesses/${businessId}/imports`),
    enabled: Boolean(businessId),
  });
}

export function useBusinessPermissionsQuery(businessId: string | undefined) {
  return useQuery<PermissionsOverviewItem>({
    queryKey: ['businesses', businessId, 'permissions'],
    queryFn: () =>
      apiRequest<PermissionsOverviewItem>(`/businesses/${businessId}/permissions`),
    enabled: Boolean(businessId),
  });
}

export interface AiInsightItem {
  id: string;
  businessId: string;
  status: 'GENERATED' | 'UNAVAILABLE_FALLBACK' | 'FAILED';
  providerName: string | null;
  modelName: string | null;
  unavailableReason: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  disclaimer: string;
  generatedAt: string;
  metricsSnapshot: BusinessAnalyticsSummary;
  deterministicIntelligence: DeterministicBusinessIntelligence;
  insights: AiBusinessIntelligenceOutput;
}

export interface ReadinessReportItem {
  id: string;
  businessId: string;
  status: 'GENERATED' | 'UNAVAILABLE_FALLBACK' | 'FAILED';
  providerName: string | null;
  modelName: string | null;
  unavailableReason: string | null;
  generatedAt: string;
  report: InvestmentReadinessReportContent;
}

export function useBusinessConnectionsQuery(businessId: string | undefined) {
  return useQuery<BusinessConnectionItem[]>({
    queryKey: ['businesses', businessId, 'connections'],
    queryFn: () =>
      apiRequest<BusinessConnectionItem[]>(`/businesses/${businessId}/connections`),
    enabled: Boolean(businessId),
  });
}

export function useBusinessAiInsightsQuery(businessId: string | undefined) {
  return useQuery<AiInsightItem[]>({
    queryKey: ['businesses', businessId, 'ai', 'insights'],
    queryFn: () => apiRequest<AiInsightItem[]>(`/businesses/${businessId}/ai/insights`),
    enabled: Boolean(businessId),
  });
}

export function useBusinessReportsQuery(businessId: string | undefined) {
  return useQuery<ReadinessReportItem[]>({
    queryKey: ['businesses', businessId, 'reports'],
    queryFn: () => apiRequest<ReadinessReportItem[]>(`/businesses/${businessId}/reports`),
    enabled: Boolean(businessId),
  });
}

