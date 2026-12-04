import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api-client';
import type { PaginatedResult } from './business';
import type { SectorRegistryItem } from './sectors';

export interface OpportunityItem {
  id: string;
  sectorId: string;
  title: string;
  description: string;
  opportunityType:
    | 'PARTNERSHIP'
    | 'PROCUREMENT'
    | 'TOURISM_COLLABORATION'
    | 'MARKET_ACCESS'
    | 'SECTOR_PROGRAMME'
    | 'FUNDING_PROGRAMME';
  categoryLabel: string | null;
  eligibilityCriteria: string | null;
  county: string | null;
  sourceName: string;
  sourceUrl: string | null;
  publishedAt: string;
  expiresAt: string | null;
  status: 'ACTIVE' | 'EXPIRED' | 'ARCHIVED';
  isDemoData: boolean;
  sector: { id: string; slug: string; name: string };
}

export interface PlatformStatsItem {
  usersTotal: number;
  businessOwnersCount: number;
  investorsCount: number;
  businessesTotal: number;
  discoverableBusinessesCount: number;
  demoBusinessesCount: number;
  activeSectorsCount: number;
  activeOpportunitiesCount: number;
  connectionRequestsCount: number;
  aiReportsCount: number;
}

export interface AdminUserItem {
  id: string;
  email: string;
  role: 'BUSINESS_OWNER' | 'INVESTOR' | 'ADMIN';
  status: 'ACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION';
  onboardingCompleted: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  profile: { fullName: string; county: string | null } | null;
}

export interface AdminBusinessItem {
  id: string;
  name: string;
  slug: string;
  county: string;
  stage: string;
  verificationStatus: 'UNVERIFIED' | 'PENDING_REVIEW' | 'VERIFIED' | 'FLAGGED';
  isDemoData: boolean;
  archivedAt: string | null;
  createdAt: string;
  sector: { id: string; name: string };
  category: { id: string; name: string };
  dataPermission: { visibility: 'PRIVATE' | 'DISCOVERABLE' } | null;
}

export interface AuditLogItem {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
  actor: { id: string; email: string; role: string } | null;
  business: { id: string; name: string } | null;
}

export function useOpportunitiesQuery(params: {
  page?: number;
  sectorId?: string;
  opportunityType?: string;
  county?: string;
  search?: string;
  status?: string;
}) {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.sectorId) qs.set('sectorId', params.sectorId);
  if (params.opportunityType) qs.set('opportunityType', params.opportunityType);
  if (params.county) qs.set('county', params.county);
  if (params.search) qs.set('search', params.search);
  if (params.status) qs.set('status', params.status);

  return useQuery<PaginatedResult<OpportunityItem>>({
    queryKey: ['opportunities', params],
    queryFn: () =>
      apiRequest<PaginatedResult<OpportunityItem>>(`/opportunities?${qs.toString()}`),
  });
}

export function useAdminStatsQuery(enabled = true) {
  return useQuery<PlatformStatsItem>({
    queryKey: ['admin', 'stats'],
    queryFn: () => apiRequest<PlatformStatsItem>('/admin/stats'),
    enabled,
  });
}

export function useAdminUsersQuery(params: {
  page?: number;
  role?: string;
  status?: string;
  search?: string;
}) {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.role) qs.set('role', params.role);
  if (params.status) qs.set('status', params.status);
  if (params.search) qs.set('search', params.search);

  return useQuery<PaginatedResult<AdminUserItem>>({
    queryKey: ['admin', 'users', params],
    queryFn: () => apiRequest<PaginatedResult<AdminUserItem>>(`/admin/users?${qs.toString()}`),
  });
}

export function useAdminBusinessesQuery(params: {
  page?: number;
  sectorId?: string;
  verificationStatus?: string;
  search?: string;
}) {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.sectorId) qs.set('sectorId', params.sectorId);
  if (params.verificationStatus) qs.set('verificationStatus', params.verificationStatus);
  if (params.search) qs.set('search', params.search);

  return useQuery<PaginatedResult<AdminBusinessItem>>({
    queryKey: ['admin', 'businesses', params],
    queryFn: () =>
      apiRequest<PaginatedResult<AdminBusinessItem>>(`/admin/businesses?${qs.toString()}`),
  });
}

export function useAdminAllSectorsQuery() {
  return useQuery<SectorRegistryItem[]>({
    queryKey: ['sectors', 'all'],
    queryFn: () => apiRequest<SectorRegistryItem[]>('/sectors/all'),
  });
}

export function useAdminAuditLogsQuery(params: { page?: number; action?: string }) {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.action) qs.set('action', params.action);

  return useQuery<PaginatedResult<AuditLogItem>>({
    queryKey: ['admin', 'audit-logs', params],
    queryFn: () => apiRequest<PaginatedResult<AuditLogItem>>(`/admin/audit-logs?${qs.toString()}`),
  });
}

