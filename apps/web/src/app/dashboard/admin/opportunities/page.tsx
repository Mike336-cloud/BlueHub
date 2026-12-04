'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Select, Textarea } from '@/components/ui/form-controls';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest } from '@/lib/api-client';
import { useOpportunitiesQuery } from '@/lib/queries/admin';
import { useSectorsQuery } from '@/lib/queries/sectors';

export default function AdminOpportunitiesPage(): React.ReactElement {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const oppsQuery = useOpportunitiesQuery({});
  const { data: sectors } = useSectorsQuery();

  const [sectorId, setSectorId] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [opportunityType, setOpportunityType] = React.useState('PARTNERSHIP');
  const [sourceName, setSourceName] = React.useState('BlueHub Demonstration Programme Registry');
  const [county, setCounty] = React.useState('Mombasa');
  const [isDemoData, setIsDemoData] = React.useState(true);
  const [creating, setCreating] = React.useState(false);

  React.useEffect(() => {
    if (sectors && sectors.length > 0 && !sectorId) {
      setSectorId(sectors[0]!.id);
    }
  }, [sectors, sectorId]);

  const handleCreate = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setCreating(true);
    try {
      await apiRequest('/opportunities', {
        method: 'POST',
        body: JSON.stringify({
          sectorId,
          title,
          description,
          opportunityType,
          sourceName,
          county,
          isDemoData,
        }),
      });
      setTitle('');
      setDescription('');
      await queryClient.invalidateQueries({ queryKey: ['opportunities'] });
      await queryClient.invalidateQueries({ queryKey: ['admin'] });
      notify({ variant: 'success', title: 'Opportunity published' });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Create failed',
        description: err instanceof ApiError ? err.message : 'Unable to create opportunity.',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleArchive = async (id: string): Promise<void> => {
    await apiRequest(`/opportunities/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'ARCHIVED' }),
    });
    await queryClient.invalidateQueries({ queryKey: ['opportunities'] });
    notify({ variant: 'info', title: 'Opportunity archived' });
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">
            Opportunity Management
          </h1>
          <p className="mt-1 text-sm text-coastal-muted">
            Publish and moderate sector programmes, procurement, and partnership opportunities.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Plus className="h-4 w-4 text-ocean-600" />
              Create Opportunity Listing
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="adm-opp-sector">Sector *</Label>
                <Select
                  id="adm-opp-sector"
                  value={sectorId}
                  onChange={(e) => setSectorId(e.target.value)}
                >
                  {(sectors ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="adm-opp-type">Type *</Label>
                <Select
                  id="adm-opp-type"
                  value={opportunityType}
                  onChange={(e) => setOpportunityType(e.target.value)}
                >
                  <option value="PARTNERSHIP">PARTNERSHIP</option>
                  <option value="PROCUREMENT">PROCUREMENT</option>
                  <option value="TOURISM_COLLABORATION">TOURISM_COLLABORATION</option>
                  <option value="MARKET_ACCESS">MARKET_ACCESS</option>
                  <option value="SECTOR_PROGRAMME">SECTOR_PROGRAMME</option>
                  <option value="FUNDING_PROGRAMME">FUNDING_PROGRAMME</option>
                </Select>
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="adm-opp-title">Title *</Label>
                <Input
                  id="adm-opp-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div>
                <Label htmlFor="adm-opp-source">Source *</Label>
                <Input
                  id="adm-opp-source"
                  required
                  value={sourceName}
                  onChange={(e) => setSourceName(e.target.value)}
                />
              </div>

              <div>
                <Label htmlFor="adm-opp-county">County</Label>
                <Input
                  id="adm-opp-county"
                  value={county}
                  onChange={(e) => setCounty(e.target.value)}
                />
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="adm-opp-desc">Description *</Label>
                <Textarea
                  id="adm-opp-desc"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  checked={isDemoData}
                  onChange={(e) => setIsDemoData(e.target.checked)}
                />
                Flag as synthetic demonstration data (`isDemoData: true`)
              </label>

              <div>
                <Button type="submit" variant="primary" disabled={creating}>
                  {creating ? 'Publishing...' : 'Publish Opportunity'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">All Opportunity Listings</CardTitle>
          </CardHeader>
          <CardContent>
            {oppsQuery.isLoading ? (
              <LoadingState label="Loading listings..." />
            ) : oppsQuery.isError ? (
              <ErrorState
                message={oppsQuery.error instanceof Error ? oppsQuery.error.message : 'Error'}
                onRetry={() => void oppsQuery.refetch()}
              />
            ) : (
              <div className="space-y-3">
                {(oppsQuery.data?.data ?? []).map((opp) => (
                  <div
                    key={opp.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-coastal-border p-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-navy-900">
                        {opp.title}{' '}
                        {opp.isDemoData ? <Badge variant="warning">Demo</Badge> : null}
                      </p>
                      <p className="text-xs text-coastal-muted">
                        {opp.sector.name} • {opp.opportunityType} • {opp.status}
                      </p>
                    </div>
                    {opp.status === 'ACTIVE' ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void handleArchive(opp.id)}
                      >
                        Archive
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}

