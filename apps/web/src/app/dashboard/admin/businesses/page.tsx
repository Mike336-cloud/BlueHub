'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/form-controls';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest } from '@/lib/api-client';
import { useAdminBusinessesQuery } from '@/lib/queries/admin';

export default function AdminBusinessesPage(): React.ReactElement {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [verificationStatus, setVerificationStatus] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const bizQuery = useAdminBusinessesQuery({
    verificationStatus: verificationStatus || undefined,
    search: search || undefined,
  });

  const handleModerate = async (
    businessId: string,
    payload: { verificationStatus?: string; archived?: boolean },
  ): Promise<void> => {
    setBusyId(businessId);
    try {
      await apiRequest(`/admin/businesses/${businessId}/moderation`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      await queryClient.invalidateQueries({ queryKey: ['admin'] });
      notify({ variant: 'success', title: 'Enterprise moderation updated' });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Moderation failed',
        description: err instanceof ApiError ? err.message : 'Unable to moderate business.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">
            Enterprise Moderation
          </h1>
          <p className="mt-1 text-sm text-coastal-muted">
            Review registrations, verify profiles, flag questionable submissions, or archive
            records.
          </p>
        </div>

        <Card>
          <CardHeader>
            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                aria-label="Filter verification status"
                value={verificationStatus}
                onChange={(e) => setVerificationStatus(e.target.value)}
              >
                <option value="">All Verification Statuses</option>
                <option value="UNVERIFIED">UNVERIFIED</option>
                <option value="PENDING_REVIEW">PENDING_REVIEW</option>
                <option value="VERIFIED">VERIFIED</option>
                <option value="FLAGGED">FLAGGED</option>
              </Select>
              <Input
                aria-label="Search enterprise"
                placeholder="Search business or county..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </CardHeader>
          <CardContent>
            {bizQuery.isLoading ? (
              <LoadingState label="Loading enterprises..." />
            ) : bizQuery.isError ? (
              <ErrorState
                message={
                  bizQuery.error instanceof Error ? bizQuery.error.message : 'Unable to load'
                }
                onRetry={() => void bizQuery.refetch()}
              />
            ) : !bizQuery.data || bizQuery.data.data.length === 0 ? (
              <EmptyState title="No enterprises found" description="No businesses match filters." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-coastal-border text-xs uppercase text-coastal-muted">
                    <tr>
                      <th className="py-2.5 pr-4">Enterprise</th>
                      <th className="py-2.5 pr-4">Sector</th>
                      <th className="py-2.5 pr-4">Visibility</th>
                      <th className="py-2.5 pr-4">Verification</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-coastal-border">
                    {bizQuery.data.data.map((b) => (
                      <tr key={b.id}>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-navy-900">
                            {b.name}{' '}
                            {b.isDemoData ? (
                              <Badge variant="warning" className="ml-1">
                                Demo
                              </Badge>
                            ) : null}
                          </p>
                          <p className="text-xs text-coastal-muted">
                            {b.county} • {b.stage}
                          </p>
                        </td>
                        <td className="py-3 pr-4 text-slate-700">{b.sector.name}</td>
                        <td className="py-3 pr-4">
                          <Badge variant="neutral">
                            {b.dataPermission?.visibility ?? 'PRIVATE'}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={
                              b.verificationStatus === 'VERIFIED'
                                ? 'teal'
                                : b.verificationStatus === 'FLAGGED'
                                  ? 'danger'
                                  : 'warning'
                            }
                          >
                            {b.verificationStatus}
                          </Badge>
                        </td>
                        <td className="space-x-2 py-3 text-right">
                          <Button
                            type="button"
                            variant="teal"
                            size="sm"
                            disabled={busyId === b.id}
                            onClick={() =>
                              void handleModerate(b.id, { verificationStatus: 'VERIFIED' })
                            }
                          >
                            Verify
                          </Button>
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            disabled={busyId === b.id}
                            onClick={() =>
                              void handleModerate(b.id, { verificationStatus: 'FLAGGED' })
                            }
                          >
                            Flag
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}

