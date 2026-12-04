'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Globe2, Layers, RefreshCw, ShieldCheck, Waves } from 'lucide-react';
import { StructuredInsightCard } from '@/components/ai/structured-insight-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest } from '@/lib/api-client';
import {
  type MarketIntelligenceResponse,
  useMarketIntelligenceQuery,
} from '@/lib/queries/intelligence';

export function MarketIntelligencePanel(): React.ReactElement {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const marketQuery = useMarketIntelligenceQuery();
  const [refreshing, setRefreshing] = React.useState(false);

  const handleRefresh = async (): Promise<void> => {
    setRefreshing(true);
    try {
      const fresh = await apiRequest<MarketIntelligenceResponse>('/intelligence/market/refresh', {
        method: 'POST',
        body: '{}',
      });
      queryClient.setQueryData(['intelligence', 'market'], fresh);
      notify({
        variant: fresh.status === 'GENERATED' ? 'success' : 'info',
        title: 'Market intelligence refreshed',
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Refresh failed',
        description: err instanceof ApiError ? err.message : 'Unable to refresh market intelligence.',
      });
    } finally {
      setRefreshing(false);
    }
  };

  if (marketQuery.isLoading) {
    return <LoadingState label="Loading aggregated Blue Economy intelligence..." />;
  }
  if (marketQuery.isError) {
    return (
      <ErrorState
        message={
          marketQuery.error instanceof Error
            ? marketQuery.error.message
            : 'Unable to load Blue Economy market intelligence'
        }
        onRetry={() => void marketQuery.refetch()}
      />
    );
  }
  const data = marketQuery.data;
  if (!data) return <></>;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Globe2 className="h-5 w-5 text-ocean-600" />
              Blue Economy Market & Ecosystem Intelligence
            </CardTitle>
            <CardDescription>{data.privacyNotice}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={data.status === 'GENERATED' ? 'teal' : 'warning'}>{data.status}</Badge>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={refreshing}
              onClick={() => void handleRefresh()}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-5 text-sm">
          <p className="text-slate-800">{data.overviewSummary}</p>

          <div className="grid gap-4 md:grid-cols-2">
            {data.sectors.map((s) => (
              <div key={s.sectorId} className="rounded-xl border border-coastal-border p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-navy-900">{s.sectorName}</p>
                  <Badge variant="ocean">{s.businessCount} enterprise(s)</Badge>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-slate-700">
                  <span>Discoverable: {s.discoverableCount}</span>
                  <span>Seeking Funding: {s.seekingFundingCount}</span>
                  <span>Ledger Records: {s.totalLedgerActivityCount}</span>
                  <span>Opportunities: {s.activeOpportunitiesCount}</span>
                </div>
                {s.commonChallengesOrGaps.length > 0 ? (
                  <p className="mt-2 text-amber-800">{s.commonChallengesOrGaps[0]}</p>
                ) : null}
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-navy-900">
              <Layers className="h-4 w-4 text-teal-600" />
              Cross-Sector Synergy Opportunities
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              {data.crossSectorOpportunities.map((c) => (
                <div key={c.title} className="rounded-xl border border-coastal-border bg-slate-50/70 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-navy-900">{c.title}</p>
                    <Badge variant={c.classification === 'EVIDENCE_LINKED' ? 'teal' : 'warning'}>
                      {c.classification.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-slate-700">{c.rationale}</p>
                  <p className="mt-1.5 text-slate-600">
                    <strong>Basis:</strong> {c.evidenceBasis}
                  </p>
                  <p className="mt-1 text-amber-800">
                    <strong>Limit:</strong> {c.limitations}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-ocean-200 bg-ocean-50/50 p-4 text-xs text-navy-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-semibold">
                <ShieldCheck className="h-4 w-4 text-ocean-600" />
                Live External Blue Economy Feeds (Open-Meteo Marine & World Bank Kenya)
              </span>
              <Badge
                variant={
                  data.externalMarketData.status === 'LIVE'
                    ? 'teal'
                    : data.externalMarketData.status === 'PARTIAL'
                      ? 'ocean'
                      : 'warning'
                }
              >
                {data.externalMarketData.status}
              </Badge>
            </div>
            <p className="text-slate-700">{data.externalMarketData.note}</p>

            {data.externalMarketData.coastalMarineConditions.length > 0 ? (
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 font-semibold text-navy-900">
                  <Waves className="h-3.5 w-3.5 text-ocean-600" />
                  Coastal Sea Conditions (City/Hub Reference — Open-Meteo Marine API)
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {data.externalMarketData.coastalMarineConditions.map((hub) => (
                    <div
                      key={hub.hub}
                      className="rounded-lg border border-coastal-border bg-white p-3"
                    >
                      <p className="font-semibold text-navy-900">{hub.hub}</p>
                      <p className="mt-1 text-slate-700">
                        Wave: <strong>{hub.waveHeightMeters ?? '—'} m</strong>
                        {hub.wavePeriodSeconds !== null ? ` (${hub.wavePeriodSeconds}s)` : ''}
                      </p>
                      <p className="text-slate-700">
                        Sea Temp: <strong>{hub.seaSurfaceTempC ?? '—'} °C</strong>
                      </p>
                      <p className="mt-1 text-[11px] text-coastal-muted">
                        {hub.source} • {hub.observedAt.replace('T', ' ')}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {data.externalMarketData.kenyaSectorIndicators.length > 0 ? (
              <div className="space-y-2">
                <p className="font-semibold text-navy-900">
                  Kenya Macro Sector Benchmarks (World Bank Open Data v2)
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {data.externalMarketData.kenyaSectorIndicators.map((ind) => (
                    <div
                      key={ind.indicatorCode}
                      className="rounded-lg border border-coastal-border bg-white p-3"
                    >
                      <p className="font-semibold text-navy-900">{ind.label}</p>
                      <p className="mt-1 text-sm font-bold text-teal-700">
                        {ind.latestValue?.toLocaleString() ?? 'N/A'} {ind.unit} (Year{' '}
                        {ind.latestYear ?? '—'})
                      </p>
                      {ind.previousValue !== null ? (
                        <p className="text-slate-600">
                          Prior ({ind.previousYear}): {ind.previousValue.toLocaleString()} {ind.unit}
                        </p>
                      ) : null}
                      <p className="mt-1 text-[11px] text-coastal-muted">
                        Source: {ind.source} ({ind.indicatorCode})
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="border-t border-ocean-200/70 pt-2">
              <p className="font-semibold text-slate-700">
                Additional Planned Institutional Integrations (Not Yet Live):
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600">
                {data.externalMarketData.plannedSources.map((src) => (
                  <li key={src}>{src}</li>
                ))}
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {data.structuredInsights.map((ins) => (
          <StructuredInsightCard key={`${ins.title}-${ins.insightType}`} insight={ins} />
        ))}
      </div>
    </div>
  );
}

