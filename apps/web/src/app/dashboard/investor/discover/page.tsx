'use client';

import * as React from 'react';
import { BUSINESS_STAGES, KENYA_COASTAL_COUNTIES } from '@bluehub/shared';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Bookmark, BookmarkCheck, MapPin } from 'lucide-react';
import Link from 'next/link';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Select } from '@/components/ui/form-controls';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest } from '@/lib/api-client';
import { type DiscoveryCardItem, useDiscoveryBusinessesQuery } from '@/lib/queries/investor';
import { useSectorsQuery } from '@/lib/queries/sectors';
import { formatCurrency } from '@/lib/utils';

export default function InvestorDiscoverPage(): React.ReactElement {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { data: sectors } = useSectorsQuery();

  const [page, setPage] = React.useState(1);
  const [sectorId, setSectorId] = React.useState('');
  const [county, setCounty] = React.useState('');
  const [stage, setStage] = React.useState('');
  const [seekingFunding, setSeekingFunding] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [savingId, setSavingId] = React.useState<string | null>(null);

  const discoveryQuery = useDiscoveryBusinessesQuery({
    page,
    limit: 12,
    sectorId: sectorId || undefined,
    county: county || undefined,
    stage: stage || undefined,
    seekingFunding: seekingFunding || undefined,
    search: search || undefined,
  });

  const handleToggleSave = async (biz: DiscoveryCardItem): Promise<void> => {
    setSavingId(biz.id);
    try {
      await apiRequest(`/discovery/saved/${biz.id}`, {
        method: biz.isSaved ? 'DELETE' : 'POST',
        body: biz.isSaved ? undefined : JSON.stringify({}),
      });
      await queryClient.invalidateQueries({ queryKey: ['discovery'] });
      notify({
        variant: 'success',
        title: biz.isSaved ? 'Removed from saved' : 'Enterprise saved',
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Action failed',
        description: err instanceof ApiError ? err.message : 'Unable to update saved state.',
      });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-navy-900">
              Discover Blue Economy Enterprises
            </h1>
            <p className="mt-1 text-sm text-coastal-muted">
              Showing only enterprises that have explicitly opted into DISCOVERABLE mode.
            </p>
          </div>
          <Link href="/dashboard/investor/preferences">
            <Button variant="outline" size="sm">
              Edit My Preferences
            </Button>
          </Link>
        </div>

        <Card>
          <CardContent className="grid gap-3 pt-6 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <Label htmlFor="f-sector" className="text-xs">
                Sector
              </Label>
              <Select
                id="f-sector"
                value={sectorId}
                onChange={(e) => {
                  setSectorId(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Sectors</option>
                {(sectors ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <Label htmlFor="f-county" className="text-xs">
                County
              </Label>
              <Select
                id="f-county"
                value={county}
                onChange={(e) => {
                  setCounty(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Counties</option>
                {KENYA_COASTAL_COUNTIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <Label htmlFor="f-stage" className="text-xs">
                Stage
              </Label>
              <Select
                id="f-stage"
                value={stage}
                onChange={(e) => {
                  setStage(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Stages</option>
                {BUSINESS_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <Label htmlFor="f-funding" className="text-xs">
                Funding Status
              </Label>
              <Select
                id="f-funding"
                value={seekingFunding}
                onChange={(e) => {
                  setSeekingFunding(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Any</option>
                <option value="true">Seeking Funding</option>
                <option value="false">Not Seeking Funding</option>
              </Select>
            </div>

            <div>
              <Label htmlFor="f-search" className="text-xs">
                Search
              </Label>
              <Input
                id="f-search"
                placeholder="Name, town, product..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </CardContent>
        </Card>

        {discoveryQuery.isLoading ? (
          <LoadingState label="Searching discoverable enterprises..." />
        ) : discoveryQuery.isError ? (
          <ErrorState
            message={
              discoveryQuery.error instanceof Error
                ? discoveryQuery.error.message
                : 'Discovery failed'
            }
            onRetry={() => void discoveryQuery.refetch()}
          />
        ) : !discoveryQuery.data || discoveryQuery.data.data.length === 0 ? (
          <EmptyState
            title="No matching enterprises"
            description="Adjust your filters or check back as more coastal businesses opt into discovery."
          />
        ) : (
          <>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {discoveryQuery.data.data.map((biz) => (
                <Card key={biz.id} className="flex flex-col justify-between">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="ocean">{biz.sector.name}</Badge>
                        {biz.isDemoData ? <Badge variant="warning">Demo</Badge> : null}
                      </div>
                      <button
                        type="button"
                        disabled={savingId === biz.id}
                        aria-label={biz.isSaved ? `Unsave ${biz.name}` : `Save ${biz.name}`}
                        onClick={() => void handleToggleSave(biz)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-ocean-600"
                      >
                        {biz.isSaved ? (
                          <BookmarkCheck className="h-5 w-5 text-teal-600" />
                        ) : (
                          <Bookmark className="h-5 w-5" />
                        )}
                      </button>
                    </div>

                    <CardTitle className="mt-2 text-lg">{biz.name}</CardTitle>
                    <CardDescription className="flex items-center gap-1.5 text-xs">
                      <MapPin className="h-3.5 w-3.5" />
                      {biz.county}
                      {biz.town ? `, ${biz.town}` : ''} • {biz.category.name} • {biz.stage}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <p className="line-clamp-3 text-sm text-slate-600">{biz.description}</p>

                    {biz.fundingSummary?.seekingFunding ? (
                      <div className="rounded-lg bg-teal-50/70 p-3 text-xs text-teal-900">
                        <span className="font-semibold">Funding Ask: </span>
                        {formatCurrency(
                          biz.fundingSummary.fundingAmountMin,
                          biz.fundingSummary.currency,
                        )}{' '}
                        –{' '}
                        {formatCurrency(
                          biz.fundingSummary.fundingAmountMax,
                          biz.fundingSummary.currency,
                        )}
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between border-t border-coastal-border pt-3">
                      {biz.connectionStatus ? (
                        <Badge variant="teal">Connection: {biz.connectionStatus}</Badge>
                      ) : (
                        <span className="text-xs text-coastal-muted">Not connected</span>
                      )}

                      <Link href={`/dashboard/investor/businesses/${biz.id}`}>
                        <Button variant="primary" size="sm">
                          Inspect <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {discoveryQuery.data.meta.totalPages > 1 ? (
              <div className="flex items-center justify-between pt-2 text-sm">
                <span className="text-coastal-muted">
                  Page {discoveryQuery.data.meta.page} of {discoveryQuery.data.meta.totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page >= discoveryQuery.data.meta.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </DashboardShell>
  );
}

