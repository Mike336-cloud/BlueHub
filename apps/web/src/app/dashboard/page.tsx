'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Compass,
  FileSpreadsheet,
  Handshake,
  LockKeyhole,
  Receipt,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { useSessionQuery } from '@/components/providers/app-providers';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { ApiError, apiRequest } from '@/lib/api-client';
import { useToast } from '@/components/ui/toast';
import { useAdminStatsQuery } from '@/lib/queries/admin';
import {
  useBusinessAnalyticsQuery,
  useBusinessCompletenessQuery,
  useBusinessConnectionsQuery,
  useBusinessRecordsQuery,
  useMyBusinessesQuery,
} from '@/lib/queries/business';
import {
  useInvestorProfileQuery,
  useMyConnectionsQuery,
  useNotificationsQuery,
  useSavedBusinessesQuery,
} from '@/lib/queries/investor';
import { useSectorsQuery } from '@/lib/queries/sectors';
import { formatCurrency, formatShortDate } from '@/lib/utils';

function BusinessOwnerOverview(): React.ReactElement {
  const { data: businesses, isLoading, isError, error, refetch } = useMyBusinessesQuery();
  const primaryBusiness = businesses?.[0] ?? null;

  const completenessQuery = useBusinessCompletenessQuery(primaryBusiness?.id);
  const analyticsQuery = useBusinessAnalyticsQuery(primaryBusiness?.id);
  const recordsQuery = useBusinessRecordsQuery(primaryBusiness?.id, { page: 1, limit: 5 });
  const connectionsQuery = useBusinessConnectionsQuery(primaryBusiness?.id);

  if (isLoading) return <LoadingState label="Loading enterprise overview..." />;
  if (isError) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : 'Unable to load businesses'}
        onRetry={() => void refetch()}
      />
    );
  }

  if (!primaryBusiness) {
    return (
      <EmptyState
        title="No business profile found"
        description="Complete your enterprise registration to unlock analytics and readiness tracking."
        action={
          <Link href="/onboarding">
            <Button variant="primary">Create Business Profile</Button>
          </Link>
        }
      />
    );
  }

  const analytics = analyticsQuery.data;
  const completeness = completenessQuery.data;
  const pendingConnections = (connectionsQuery.data ?? []).filter(
    (c) => c.status === 'PENDING',
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-navy-900">
              {primaryBusiness.name}
            </h1>
            {primaryBusiness.isDemoData ? (
              <Badge variant="warning">Synthetic Demo Enterprise</Badge>
            ) : null}
            <Badge variant="ocean">
              {primaryBusiness.dataPermission?.visibility ?? 'PRIVATE'}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-coastal-muted">
            {primaryBusiness.sector.name} • {primaryBusiness.category.name} •{' '}
            {primaryBusiness.county}
            {primaryBusiness.town ? `, ${primaryBusiness.town}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/business/records">
            <Button variant="primary" size="sm">
              <Receipt className="h-4 w-4" /> Add Record
            </Button>
          </Link>
          <Link href="/dashboard/business/imports">
            <Button variant="outline" size="sm">
              <FileSpreadsheet className="h-4 w-4" /> Import CSV
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
              Profile Completeness
            </p>
            <p className="mt-1 text-2xl font-bold text-navy-900">
              {completeness ? `${completeness.scorePercent}%` : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {completeness
                ? `${completeness.completedCount} of ${completeness.totalCount} fields complete`
                : 'Calculating...'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
              Total Revenue ({analytics?.currency ?? 'KES'})
            </p>
            <p className="mt-1 text-2xl font-bold text-navy-900">
              {analytics ? formatCurrency(analytics.totalRevenue, analytics.currency) : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {analytics ? `${analytics.recordCounts.SALE} sales records` : 'Loading...'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
              Operating Surplus ({analytics?.currency ?? 'KES'})
            </p>
            <p className="mt-1 text-2xl font-bold text-teal-600">
              {analytics ? formatCurrency(analytics.operatingSurplus, analytics.currency) : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {analytics?.surplusMarginPercent !== null &&
              analytics?.surplusMarginPercent !== undefined
                ? `${analytics.surplusMarginPercent}% operating margin`
                : 'Requires sales and expense records'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
              Pending Investor Requests
            </p>
            <p className="mt-1 text-2xl font-bold text-ocean-600">{pendingConnections}</p>
            <Link
              href="/dashboard/business/connections"
              className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-ocean-600 hover:underline"
            >
              Manage connections <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {analytics && analytics.dataQuality.missingDataNotices.length > 0 ? (
        <Card className="border-amber-200 bg-amber-50/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-amber-900">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Data Quality & Missing Information Notices
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-amber-900">
            {analytics.dataQuality.missingDataNotices.map((notice) => (
              <p key={notice}>• {notice}</p>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Recent Business Records</CardTitle>
              <CardDescription>Latest 5 entries feeding your analytics</CardDescription>
            </div>
            <Link href="/dashboard/business/records">
              <Button variant="outline" size="sm">
                View All
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {recordsQuery.isLoading ? (
              <LoadingState label="Loading recent records..." />
            ) : !recordsQuery.data || recordsQuery.data.data.length === 0 ? (
              <p className="text-sm text-coastal-muted">
                No records yet. Add your first sale or expense record to begin tracking.
              </p>
            ) : (
              <div className="divide-y divide-coastal-border text-sm">
                {recordsQuery.data.data.map((rec) => (
                  <div key={rec.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-medium text-navy-900">{rec.description}</p>
                      <p className="text-xs text-coastal-muted">
                        {formatShortDate(rec.recordDate)} • {rec.recordType}
                      </p>
                    </div>
                    <span className="font-semibold text-navy-900">
                      {formatCurrency(rec.amount, rec.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Quick Workspace Controls</CardTitle>
            <CardDescription>{primaryBusiness.description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <Link href="/dashboard/business/profile" className="block">
              <Button variant="outline" className="w-full justify-start">
                <Building2 className="h-4 w-4 text-ocean-600" />
                Edit Profile & Funding Ask
              </Button>
            </Link>
            <Link href="/dashboard/business/analytics" className="block">
              <Button variant="outline" className="w-full justify-start">
                <Compass className="h-4 w-4 text-teal-600" />
                Explore Analytics & Charts
              </Button>
            </Link>
            <Link href="/dashboard/business/sharing" className="block">
              <Button variant="outline" className="w-full justify-start">
                <LockKeyhole className="h-4 w-4 text-navy-800" />
                Manage Sharing & Privacy
              </Button>
            </Link>
            <Link href="/dashboard/business/connections" className="block">
              <Button variant="outline" className="w-full justify-start">
                <Handshake className="h-4 w-4 text-ocean-600" />
                Investor Requests ({pendingConnections} pending)
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function InvestorOverview(): React.ReactElement {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const profileQuery = useInvestorProfileQuery();
  const savedQuery = useSavedBusinessesQuery();
  const connectionsQuery = useMyConnectionsQuery();
  const notificationsQuery = useNotificationsQuery();
  const [markingAll, setMarkingAll] = React.useState(false);

  const savedCount = savedQuery.data?.length ?? 0;
  const connections = connectionsQuery.data ?? [];
  const pendingCount = connections.filter((c) => c.status === 'PENDING').length;
  const acceptedCount = connections.filter((c) => c.status === 'ACCEPTED').length;
  const unreadNotifs = notificationsQuery.data?.unreadCount ?? 0;

  const handleMarkRead = async (id: string): Promise<void> => {
    try {
      await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Update failed',
        description: err instanceof ApiError ? err.message : 'Unable to mark notification read.',
      });
    }
  };

  const handleMarkAllRead = async (): Promise<void> => {
    setMarkingAll(true);
    try {
      await apiRequest('/notifications/read-all', { method: 'POST' });
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Update failed',
        description: err instanceof ApiError ? err.message : 'Unable to mark notifications read.',
      });
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">
            {profileQuery.data?.organizationName ?? 'Investor Discovery Workspace'}
          </h1>
          <p className="mt-1 text-sm text-coastal-muted">
            {profileQuery.data
              ? `${profileQuery.data.investorType} • ${profileQuery.data.preferredSectors.length} preferred sectors`
              : 'Configure your investor preferences to tailor discovery.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/investor/intelligence">
            <Button variant="outline" size="sm">
              Investor AI Intelligence
            </Button>
          </Link>
          <Link href="/dashboard/investor/discover">
            <Button variant="teal" size="sm">
              Discover Enterprises <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
              Saved Enterprises
            </p>
            <p className="mt-1 text-2xl font-bold text-navy-900">{savedCount}</p>
            <Link
              href="/dashboard/investor/saved"
              className="mt-1 inline-block text-xs text-ocean-600 hover:underline"
            >
              View saved list
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
              Pending Connections
            </p>
            <p className="mt-1 text-2xl font-bold text-ocean-600">{pendingCount}</p>
            <Link
              href="/dashboard/investor/connections"
              className="mt-1 inline-block text-xs text-ocean-600 hover:underline"
            >
              Manage requests
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
              Accepted Connections
            </p>
            <p className="mt-1 text-2xl font-bold text-teal-600">{acceptedCount}</p>
            <p className="mt-1 text-xs text-slate-600">Authorized sharing eligible</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
              Unread Notifications
            </p>
            <p className="mt-1 text-2xl font-bold text-navy-900">{unreadNotifs}</p>
            <p className="mt-1 text-xs text-slate-600">Connection & grant updates</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-base">Recent Notifications</CardTitle>
          {unreadNotifs > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={markingAll}
              onClick={() => void handleMarkAllRead()}
            >
              {markingAll ? 'Updating...' : 'Mark all read'}
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          {!notificationsQuery.data || notificationsQuery.data.data.length === 0 ? (
            <p className="text-sm text-coastal-muted">No recent notifications.</p>
          ) : (
            <div className="space-y-2 text-sm">
              {notificationsQuery.data.data.slice(0, 5).map((n) => (
                <div
                  key={n.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 ${
                    n.readAt
                      ? 'border-coastal-border bg-white'
                      : 'border-ocean-200 bg-ocean-50/40'
                  }`}
                >
                  <div>
                    <p className="font-medium text-navy-900">{n.title}</p>
                    <p className="text-xs text-coastal-muted">{n.body}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-coastal-muted">
                      {formatShortDate(n.createdAt)}
                    </span>
                    {!n.readAt ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleMarkRead(n.id)}
                      >
                        Mark read
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function AdminOverview(): React.ReactElement {
  const { data: sectors, isLoading } = useSectorsQuery();
  const statsQuery = useAdminStatsQuery();
  const stats = statsQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">
            Platform Administration
          </h1>
          <p className="mt-1 text-sm text-coastal-muted">
            Live platform overview, moderation controls, sector registry, and security audit trail.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/admin/intelligence">
            <Button variant="teal" size="sm">
              Blue Economy AI Intelligence
            </Button>
          </Link>
          <Link href="/dashboard/admin/audit">
            <Button variant="outline" size="sm">
              Inspect Audit Logs
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
              Registered Users
            </p>
            <p className="mt-1 text-2xl font-bold text-navy-900">
              {stats ? stats.usersTotal : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {stats
                ? `${stats.businessOwnersCount} owners • ${stats.investorsCount} investors`
                : 'Loading...'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
              Active Enterprises
            </p>
            <p className="mt-1 text-2xl font-bold text-navy-900">
              {stats ? stats.businessesTotal : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {stats
                ? `${stats.discoverableBusinessesCount} discoverable (${stats.demoBusinessesCount} demo)`
                : 'Loading...'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
              Active Opportunities
            </p>
            <p className="mt-1 text-2xl font-bold text-teal-600">
              {stats ? stats.activeOpportunitiesCount : '—'}
            </p>
            <Link
              href="/dashboard/admin/opportunities"
              className="mt-1 inline-block text-xs text-ocean-600 hover:underline"
            >
              Manage listings
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
              Connections & AI Reports
            </p>
            <p className="mt-1 text-2xl font-bold text-ocean-600">
              {stats ? `${stats.connectionRequestsCount} / ${stats.aiReportsCount}` : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-600">Requests / generated reports</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <Compass className="mb-1 h-5 w-5 text-ocean-600" />
            <CardTitle className="text-base">Active Blue Economy Sectors</CardTitle>
            <CardDescription>Live count from `/api/v1/sectors`</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-sm text-coastal-muted">Loading sectors...</p>
            ) : (
              <div className="space-y-2">
                {(sectors ?? []).map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-lg border border-coastal-border p-2.5 text-sm"
                  >
                    <span className="font-medium text-navy-900">{s.name}</span>
                    <Badge variant="neutral">{s.categories.length} categories</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <ShieldCheck className="mb-1 h-5 w-5 text-teal-600" />
            <CardTitle className="text-base">Quick Admin Controls</CardTitle>
            <CardDescription>
              All admin mutations record immutable entries in AuditLog.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Link href="/dashboard/admin/users">
              <Button variant="outline" size="sm">
                Manage Users
              </Button>
            </Link>
            <Link href="/dashboard/admin/businesses">
              <Button variant="outline" size="sm">
                Moderate Businesses
              </Button>
            </Link>
            <Link href="/dashboard/admin/sectors">
              <Button variant="outline" size="sm">
                Manage Sectors
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function DashboardPage(): React.ReactElement {
  const { data: session } = useSessionQuery();

  return (
    <DashboardShell>
      {session?.user.role === 'BUSINESS_OWNER' ? (
        <BusinessOwnerOverview />
      ) : session?.user.role === 'INVESTOR' ? (
        <InvestorOverview />
      ) : (
        <AdminOverview />
      )}
    </DashboardShell>
  );
}
