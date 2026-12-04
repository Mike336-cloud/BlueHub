'use client';

import * as React from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import { StructuredInsightCard } from '@/components/ai/structured-insight-card';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest } from '@/lib/api-client';
import {
  type AdminIntelligenceResponse,
  useAdminIntelligenceQuery,
} from '@/lib/queries/intelligence';
import { useQueryClient } from '@tanstack/react-query';

export default function AdminIntelligencePage(): React.ReactElement {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const intelQuery = useAdminIntelligenceQuery();
  const [refreshing, setRefreshing] = React.useState(false);

  const handleRefresh = async (): Promise<void> => {
    setRefreshing(true);
    try {
      const fresh = await apiRequest<AdminIntelligenceResponse>('/admin/intelligence/refresh', {
        method: 'POST',
        body: '{}',
      });
      queryClient.setQueryData(['admin', 'intelligence'], fresh);
      notify({
        variant: fresh.status === 'GENERATED' ? 'success' : 'info',
        title: 'Platform intelligence refreshed',
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Refresh failed',
        description: err instanceof ApiError ? err.message : 'Unable to refresh intelligence.',
      });
    } finally {
      setRefreshing(false);
    }
  };

  const data = intelQuery.data;

  return (
    <DashboardShell>
      {intelQuery.isLoading ? (
        <LoadingState label="Computing aggregated platform intelligence..." />
      ) : intelQuery.isError ? (
        <ErrorState
          message={
            intelQuery.error instanceof Error
              ? intelQuery.error.message
              : 'Failed to load Admin Intelligence'
          }
          onRetry={() => void intelQuery.refetch()}
        />
      ) : !data ? null : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-navy-900">
                Blue Economy & Platform Admin Intelligence
              </h1>
              <p className="mt-1 text-sm text-coastal-muted">
                Aggregated onboarding funnels, profile completeness diagnostics, sector/county
                coverage, and investor engagement trends.
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" disabled={refreshing} onClick={() => void handleRefresh()}>
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Refreshing...' : 'Refresh Analysis'}
            </Button>
          </div>

          <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3 text-xs text-teal-950">
            <ShieldCheck className="mr-1.5 inline h-4 w-4 text-teal-700" />
            <strong>Privacy Boundary:</strong> {data.privacyGuarantee}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card>
              <CardContent className="pt-6">
                <p className="text-xs font-medium uppercase text-coastal-muted">
                  Average Profile Completeness
                </p>
                <p className="mt-1 text-2xl font-bold text-navy-900">
                  {data.metrics.averageCompletenessPercent}%
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {data.metrics.underCompleteBusinessesCount} below 80% threshold
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <p className="text-xs font-medium uppercase text-coastal-muted">
                  Onboarding Completion
                </p>
                <p className="mt-1 text-2xl font-bold text-navy-900">
                  {data.metrics.businessOwnersOnboarded}/{data.metrics.businessOwnersTotal} Owners
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {data.metrics.investorsOnboarded}/{data.metrics.investorsTotal} Investors onboarded
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <p className="text-xs font-medium uppercase text-coastal-muted">
                  Discovery & Consent Adoption
                </p>
                <p className="mt-1 text-2xl font-bold text-teal-600">
                  {data.metrics.discoverableBusinessesCount}/{data.metrics.businessesTotal}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {data.metrics.activeShareGrantsCount} active DataShareGrants
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <p className="text-xs font-medium uppercase text-coastal-muted">
                  Investor-Business Connections
                </p>
                <p className="mt-1 text-2xl font-bold text-ocean-600">
                  {data.metrics.connectionsAccepted}/{data.metrics.connectionsTotal} Accepted
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {data.metrics.connectionsPending} pending review
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">Executive Governance Summary</CardTitle>
                <Badge variant={data.status === 'GENERATED' ? 'teal' : 'warning'}>
                  {data.status}
                </Badge>
              </div>
              <CardDescription>{data.disclaimer}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <p className="text-slate-800">{data.overviewSummary}</p>

              <div className="grid gap-4 border-t border-coastal-border pt-4 md:grid-cols-2 text-xs">
                <div>
                  <p className="font-semibold text-navy-900">Most Frequent Onboarding / Profile Gaps</p>
                  <ul className="mt-2 space-y-1 text-slate-700">
                    {data.metrics.commonCompletenessGaps.length > 0 ? (
                      data.metrics.commonCompletenessGaps.map((g) => (
                        <li key={g.gap}>
                          • {g.gap}: <strong>{g.count}</strong> enterprise(s)
                        </li>
                      ))
                    ) : (
                      <li>No recurring field gaps detected.</li>
                    )}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-navy-900">Sector & Coastal County Coverage</p>
                  <ul className="mt-2 space-y-1 text-slate-700">
                    {data.metrics.activeSectors.map((s) => (
                      <li key={s.slug}>
                        • {s.name}: <strong>{s.businessCount}</strong> active enterprise(s)
                      </li>
                    ))}
                    <li className="pt-1 text-amber-800">
                      Uncovered Coastal Counties:{' '}
                      {data.metrics.underrepresentedCounties.join(', ') || 'None'}
                    </li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            {data.structuredInsights.map((s) => (
              <StructuredInsightCard key={`${s.title}-${s.insightType}`} insight={s} />
            ))}
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

