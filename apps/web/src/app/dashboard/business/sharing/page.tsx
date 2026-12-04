'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { LockKeyhole, ShieldAlert, ShieldCheck } from 'lucide-react';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest } from '@/lib/api-client';
import {
  useBusinessPermissionsQuery,
  useMyBusinessesQuery,
} from '@/lib/queries/business';
import { formatShortDate } from '@/lib/utils';

export default function BusinessSharingPage(): React.ReactElement {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { data: businesses, isLoading: bizLoading } = useMyBusinessesQuery();
  const business = businesses?.[0];
  const permissionsQuery = useBusinessPermissionsQuery(business?.id);

  const [visibility, setVisibility] = React.useState<'PRIVATE' | 'DISCOVERABLE'>('PRIVATE');
  const [shareFinancialSummary, setShareFinancialSummary] = React.useState(false);
  const [shareOperationalMetrics, setShareOperationalMetrics] = React.useState(false);
  const [shareFundingNeeds, setShareFundingNeeds] = React.useState(true);
  const [shareContactDetails, setShareContactDetails] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [revokingGrantId, setRevokingGrantId] = React.useState<string | null>(null);
  const [revokingBusy, setRevokingBusy] = React.useState(false);

  React.useEffect(() => {
    const p = permissionsQuery.data?.permission;
    if (!p) return;
    setVisibility(p.visibility);
    setShareFinancialSummary(p.shareFinancialSummary);
    setShareOperationalMetrics(p.shareOperationalMetrics);
    setShareFundingNeeds(p.shareFundingNeeds);
    setShareContactDetails(p.shareContactDetails);
  }, [permissionsQuery.data]);

  const handleSavePermissions = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!business) return;
    setSaving(true);
    try {
      await apiRequest(`/businesses/${business.id}/permissions`, {
        method: 'PATCH',
        body: JSON.stringify({
          visibility,
          shareFinancialSummary,
          shareOperationalMetrics,
          shareFundingNeeds,
          shareContactDetails,
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['businesses', business.id] });
      await queryClient.invalidateQueries({ queryKey: ['businesses', 'mine'] });
      notify({
        variant: 'success',
        title: 'Sharing settings saved',
        description: `Discovery visibility is now ${visibility}.`,
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Save failed',
        description: err instanceof ApiError ? err.message : 'Could not update sharing settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRevokeGrant = async (): Promise<void> => {
    if (!business || !revokingGrantId) return;
    setRevokingBusy(true);
    try {
      await apiRequest(
        `/businesses/${business.id}/permissions/grants/${revokingGrantId}/revoke`,
        { method: 'POST' },
      );
      await queryClient.invalidateQueries({ queryKey: ['businesses', business.id, 'permissions'] });
      notify({ variant: 'info', title: 'Investor share grant revoked' });
      setRevokingGrantId(null);
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Revoke failed',
        description: err instanceof ApiError ? err.message : 'Unable to revoke share grant.',
      });
    } finally {
      setRevokingBusy(false);
    }
  };

  return (
    <DashboardShell>
      {bizLoading ? (
        <LoadingState label="Loading enterprise..." />
      ) : !business ? (
        <EmptyState title="No business found" description="Create a business profile first." />
      ) : (
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-navy-900">
              Data Sharing & Privacy Controls
            </h1>
            <p className="mt-1 text-sm text-coastal-muted">
              All business permission checks are enforced on the backend API. Raw financial ledger
              rows are never exposed in public discovery.
            </p>
          </div>

          {permissionsQuery.isLoading ? (
            <LoadingState label="Loading sharing settings..." />
          ) : permissionsQuery.isError ? (
            <ErrorState
              message={
                permissionsQuery.error instanceof Error
                  ? permissionsQuery.error.message
                  : 'Unable to load permissions'
              }
              onRetry={() => void permissionsQuery.refetch()}
            />
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <LockKeyhole className="h-4 w-4 text-ocean-600" />
                    Discovery Visibility & Default Summary Categories
                  </CardTitle>
                  <CardDescription>
                    Control whether your enterprise appears in Investor Discovery and which summary
                    categories are visible.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSavePermissions} className="space-y-5">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setVisibility('PRIVATE')}
                        className={`rounded-xl border p-4 text-left transition-colors ${
                          visibility === 'PRIVATE'
                            ? 'border-navy-900 bg-slate-50'
                            : 'border-coastal-border bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-navy-900">PRIVATE</span>
                          <ShieldAlert className="h-4 w-4 text-slate-600" />
                        </div>
                        <p className="mt-1 text-xs text-coastal-muted">
                          Hidden from investor discovery. Visible only to authorized enterprise
                          members.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setVisibility('DISCOVERABLE')}
                        className={`rounded-xl border p-4 text-left transition-colors ${
                          visibility === 'DISCOVERABLE'
                            ? 'border-teal-600 bg-teal-50/50'
                            : 'border-coastal-border bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-navy-900">DISCOVERABLE</span>
                          <ShieldCheck className="h-4 w-4 text-teal-600" />
                        </div>
                        <p className="mt-1 text-xs text-coastal-muted">
                          Listed in investor discovery with only the approved summary categories
                          below.
                        </p>
                      </button>
                    </div>

                    <div className="space-y-2.5 border-t border-coastal-border pt-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-navy-900">
                        Approved Discovery Summary Fields
                      </p>

                      {[
                        {
                          id: 'shareFundingNeeds',
                          label: 'Share funding requirements & partnership interests',
                          checked: shareFundingNeeds,
                          setter: setShareFundingNeeds,
                        },
                        {
                          id: 'shareFinancialSummary',
                          label: 'Share high-level financial summary (revenue/expense/surplus)',
                          checked: shareFinancialSummary,
                          setter: setShareFinancialSummary,
                        },
                        {
                          id: 'shareOperationalMetrics',
                          label: 'Share operational capacity & sector profile attributes',
                          checked: shareOperationalMetrics,
                          setter: setShareOperationalMetrics,
                        },
                        {
                          id: 'shareContactDetails',
                          label: 'Share business contact email/phone in discovery',
                          checked: shareContactDetails,
                          setter: setShareContactDetails,
                        },
                      ].map((toggle) => (
                        <label
                          key={toggle.id}
                          htmlFor={toggle.id}
                          className="flex cursor-pointer items-center gap-3 rounded-lg border border-coastal-border p-3 hover:bg-slate-50"
                        >
                          <input
                            id={toggle.id}
                            type="checkbox"
                            checked={toggle.checked}
                            onChange={(e) => toggle.setter(e.target.checked)}
                            className="h-4 w-4 rounded border-slate-300 text-ocean-600"
                          />
                          <span className="text-sm text-slate-800">{toggle.label}</span>
                        </label>
                      ))}
                    </div>

                    <Button type="submit" variant="primary" disabled={saving}>
                      {saving ? 'Saving permissions...' : 'Save Sharing Settings'}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Explicit Investor Share Grants (SHARED_WITH_INVESTOR)
                  </CardTitle>
                  <CardDescription>
                    Grants issued to specific investors (for example upon accepting a connection
                    request). Revoking immediately removes access.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {!permissionsQuery.data || permissionsQuery.data.grants.length === 0 ? (
                    <EmptyState
                      title="No investor share grants yet"
                      description="Accept an investor connection request with data scopes to issue an explicit share grant."
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-coastal-border text-xs uppercase text-coastal-muted">
                          <tr>
                            <th className="py-2.5 pr-4">Investor</th>
                            <th className="py-2.5 pr-4">Scopes</th>
                            <th className="py-2.5 pr-4">Status</th>
                            <th className="py-2.5 pr-4">Granted</th>
                            <th className="py-2.5 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-coastal-border">
                          {permissionsQuery.data.grants.map((grant) => (
                            <tr key={grant.id}>
                              <td className="py-3 pr-4">
                                <p className="font-medium text-navy-900">
                                  {grant.organizationName}
                                </p>
                                <p className="text-xs text-coastal-muted">{grant.investorType}</p>
                              </td>
                              <td className="py-3 pr-4">
                                <div className="flex flex-wrap gap-1">
                                  {grant.scopes.map((sc) => (
                                    <Badge key={sc} variant="ocean">
                                      {sc}
                                    </Badge>
                                  ))}
                                </div>
                              </td>
                              <td className="py-3 pr-4">
                                <Badge variant={grant.status === 'ACTIVE' ? 'teal' : 'danger'}>
                                  {grant.status}
                                </Badge>
                              </td>
                              <td className="py-3 pr-4 text-slate-600">
                                {formatShortDate(grant.grantedAt)}
                              </td>
                              <td className="py-3 text-right">
                                {grant.status === 'ACTIVE' ? (
                                  <Button
                                    type="button"
                                    variant="danger"
                                    size="sm"
                                    onClick={() => setRevokingGrantId(grant.id)}
                                  >
                                    Revoke Access
                                  </Button>
                                ) : (
                                  <span className="text-xs text-coastal-muted">
                                    Revoked {formatShortDate(grant.revokedAt)}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Sharing & Permission Audit Trail</CardTitle>
                </CardHeader>
                <CardContent>
                  {!permissionsQuery.data || permissionsQuery.data.history.length === 0 ? (
                    <p className="text-sm text-coastal-muted">No sharing events logged yet.</p>
                  ) : (
                    <ul className="space-y-2 text-sm">
                      {permissionsQuery.data.history.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-coastal-border p-3"
                        >
                          <span className="font-medium text-navy-900">{item.action}</span>
                          <span className="text-xs text-coastal-muted">
                            {formatShortDate(item.createdAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <ConfirmDialog
                open={Boolean(revokingGrantId)}
                title="Revoke investor data access?"
                description="This investor will immediately lose access to all scopes under this grant."
                confirmLabel="Revoke Access"
                isPending={revokingBusy}
                onConfirm={() => void handleRevokeGrant()}
                onCancel={() => setRevokingGrantId(null)}
              />
            </>
          )}
        </div>
      )}
    </DashboardShell>
  );
}

