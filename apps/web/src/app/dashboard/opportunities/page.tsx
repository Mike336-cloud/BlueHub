'use client';

import * as React from 'react';
import { KENYA_COASTAL_COUNTIES } from '@bluehub/shared';
import { ExternalLink, MapPin } from 'lucide-react';
import { MarketIntelligencePanel } from '@/components/ai/market-intelligence-panel';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Select } from '@/components/ui/form-controls';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useOpportunitiesQuery } from '@/lib/queries/admin';
import { useSectorsQuery } from '@/lib/queries/sectors';
import { formatShortDate } from '@/lib/utils';

const OPPORTUNITY_TYPES = [
  'PARTNERSHIP',
  'PROCUREMENT',
  'TOURISM_COLLABORATION',
  'MARKET_ACCESS',
  'SECTOR_PROGRAMME',
  'FUNDING_PROGRAMME',
];

export default function OpportunitiesPage(): React.ReactElement {
  const { data: sectors } = useSectorsQuery();
  const [sectorId, setSectorId] = React.useState('');
  const [opportunityType, setOpportunityType] = React.useState('');
  const [county, setCounty] = React.useState('');
  const [search, setSearch] = React.useState('');

  const oppsQuery = useOpportunitiesQuery({
    sectorId: sectorId || undefined,
    opportunityType: opportunityType || undefined,
    county: county || undefined,
    search: search || undefined,
  });

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">
            Market & Sector Opportunities
          </h1>
          <p className="mt-1 text-sm text-coastal-muted">
            Supply, procurement, collaboration, and sector support listings. Demonstration records
            are explicitly labelled.
          </p>
        </div>

        <Card>
          <CardContent className="grid gap-3 pt-6 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label htmlFor="opp-sector" className="text-xs">
                Sector
              </Label>
              <Select
                id="opp-sector"
                value={sectorId}
                onChange={(e) => setSectorId(e.target.value)}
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
              <Label htmlFor="opp-type" className="text-xs">
                Opportunity Type
              </Label>
              <Select
                id="opp-type"
                value={opportunityType}
                onChange={(e) => setOpportunityType(e.target.value)}
              >
                <option value="">All Types</option>
                {OPPORTUNITY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace(/_/g, ' ')}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <Label htmlFor="opp-county" className="text-xs">
                County
              </Label>
              <Select
                id="opp-county"
                value={county}
                onChange={(e) => setCounty(e.target.value)}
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
              <Label htmlFor="opp-search" className="text-xs">
                Search
              </Label>
              <Input
                id="opp-search"
                placeholder="Keyword..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        {oppsQuery.isLoading ? (
          <LoadingState label="Loading market opportunities..." />
        ) : oppsQuery.isError ? (
          <ErrorState
            message={
              oppsQuery.error instanceof Error
                ? oppsQuery.error.message
                : 'Unable to load opportunities'
            }
            onRetry={() => void oppsQuery.refetch()}
          />
        ) : !oppsQuery.data || oppsQuery.data.data.length === 0 ? (
          <EmptyState
            title="No opportunities match your filters"
            description="Adjust filters above to inspect active coastal opportunities."
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {oppsQuery.data.data.map((opp) => (
              <Card key={opp.id} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="ocean">{opp.sector.name}</Badge>
                    <Badge variant="teal">{opp.opportunityType.replace(/_/g, ' ')}</Badge>
                    {opp.isDemoData ? <Badge variant="warning">Synthetic Demo</Badge> : null}
                  </div>
                  <CardTitle className="mt-2 text-lg">{opp.title}</CardTitle>
                  <CardDescription className="flex flex-wrap items-center gap-2 text-xs">
                    {opp.county ? (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" /> {opp.county}
                      </span>
                    ) : null}
                    <span>Published {formatShortDate(opp.publishedAt)}</span>
                    <span>• Source: {opp.sourceName}</span>
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-sm text-slate-700">
                  <p>{opp.description}</p>
                  {opp.eligibilityCriteria ? (
                    <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                      <strong>Eligibility:</strong> {opp.eligibilityCriteria}
                    </div>
                  ) : null}
                  {opp.sourceUrl ? (
                    <a
                      href={opp.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-ocean-600 hover:underline"
                    >
                      Source Reference <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <div className="border-t border-coastal-border pt-6">
          <MarketIntelligencePanel />
        </div>
      </div>
    </DashboardShell>
  );
}

