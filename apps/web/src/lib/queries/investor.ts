import type { BusinessAnalyticsSummary } from '@bluehub/shared';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api-client';
import type { PaginatedResult } from './business';

export interface InvestorProfileItem {
  id: string;
  userId: string;
  organizationName: string;
  investorType: string;
  bio: string | null;
  county: string | null;
  websiteUrl: string | null;
  isDemoData: boolean;
  preferredSectors: Array<{ id: string; slug: string; name: string }>;
  preference: {
    preferredCounties: string[];
    preferredStages: Array<'IDEA' | 'EARLY' | 'GROWTH' | 'ESTABLISHED'>;
    minTicketKes: number | null;
    maxTicketKes: number | null;
    partnershipTypes: string[];
    investmentThesis: string | null;
  } | null;
}

export interface DiscoveryCardItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  county: string;
  town: string | null;
  stage: 'IDEA' | 'EARLY' | 'GROWTH' | 'ESTABLISHED';
  productsServices: string[];
  verificationStatus: string;
  isDemoData: boolean;
  sector: { id: string; slug: string; name: string; icon: string };
  category: { id: string; slug: string; name: string };
  fundingSummary: {
    seekingFunding: boolean;
    fundingAmountMin: number | null;
    fundingAmountMax: number | null;
    currency: string;
    partnershipInterests: string[];
  } | null;
  isSaved: boolean;
  connectionStatus: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN' | null;
}

export interface DiscoveryDetailItem extends DiscoveryCardItem {
  yearEstablished: number | null;
  targetCustomers: string | null;
  permittedScopes: string[];
  operationalMetrics: {
    operationalCapacity: string | null;
    employeeCount: number | null;
    sectorAttributes: Record<string, unknown> | null;
  } | null;
  fundingNeeds: {
    growthObjectives: string | null;
    seekingFunding: boolean;
    fundingAmountMin: number | null;
    fundingAmountMax: number | null;
    currency: string;
    fundingPurpose: string | null;
    partnershipInterests: string[];
  } | null;
  contactDetails: {
    contactEmail: string | null;
    contactPhone: string | null;
    websiteUrl: string | null;
  } | null;
  financialSummary: {
    currency: string;
    periodStart: string | null;
    periodEnd: string | null;
    totalRevenue: number | null;
    totalExpenses: number | null;
    operatingSurplus: number | null;
    surplusMarginPercent: number | null;
    monthlyTrends: BusinessAnalyticsSummary['monthlyTrends'];
    missingDataNotices: string[];
  } | null;
  readinessReportSummary: {
    id: string;
    status: string;
    generatedAt: string;
    disclaimer: string;
    overviewNarrative: string;
    strengthsSupportedByData: string[];
    identifiedInformationGaps: string[];
    areasRequiringFurtherAssessment: string[];
  } | null;
}

export interface InvestorConnectionItem {
  id: string;
  businessId: string;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN';
  message: string;
  responseNote: string | null;
  respondedAt: string | null;
  isDemoData: boolean;
  createdAt: string;
  business: {
    id: string;
    name: string;
    county: string;
    town: string | null;
    stage: string;
    sectorName: string;
    categoryName: string;
  };
}

export interface NotificationsResult extends PaginatedResult<{
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}> {
  unreadCount: number;
}

export function useInvestorProfileQuery(enabled = true) {
  return useQuery<InvestorProfileItem | null>({
    queryKey: ['investors', 'me'],
    queryFn: () => apiRequest<InvestorProfileItem | null>('/investors/me'),
    enabled,
  });
}

export function useDiscoveryBusinessesQuery(params: {
  page?: number;
  limit?: number;
  sectorId?: string;
  county?: string;
  stage?: string;
  seekingFunding?: string;
  search?: string;
}) {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.sectorId) qs.set('sectorId', params.sectorId);
  if (params.county) qs.set('county', params.county);
  if (params.stage) qs.set('stage', params.stage);
  if (params.seekingFunding) qs.set('seekingFunding', params.seekingFunding);
  if (params.search) qs.set('search', params.search);

  return useQuery<PaginatedResult<DiscoveryCardItem>>({
    queryKey: ['discovery', 'businesses', params],
    queryFn: () =>
      apiRequest<PaginatedResult<DiscoveryCardItem>>(
        `/discovery/businesses?${qs.toString()}`,
      ),
  });
}

export function useDiscoveryDetailQuery(businessId: string) {
  return useQuery<DiscoveryDetailItem>({
    queryKey: ['discovery', 'business', businessId],
    queryFn: () => apiRequest<DiscoveryDetailItem>(`/discovery/businesses/${businessId}`),
    enabled: Boolean(businessId),
  });
}

export function useSavedBusinessesQuery(enabled = true) {
  return useQuery<DiscoveryCardItem[]>({
    queryKey: ['discovery', 'saved'],
    queryFn: () => apiRequest<DiscoveryCardItem[]>('/discovery/saved'),
    enabled,
  });
}

export function useMyConnectionsQuery(enabled = true) {
  return useQuery<InvestorConnectionItem[]>({
    queryKey: ['connections', 'mine'],
    queryFn: () => apiRequest<InvestorConnectionItem[]>('/connections/mine'),
    enabled,
  });
}

export function useNotificationsQuery(enabled = true) {
  return useQuery<NotificationsResult>({
    queryKey: ['notifications'],
    queryFn: () => apiRequest<NotificationsResult>('/notifications?limit=10'),
    enabled,
  });
}

