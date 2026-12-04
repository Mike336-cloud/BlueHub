'use client';

import * as React from 'react';
import { SHARE_GRANT_SCOPES, type ShareGrantScope } from '@bluehub/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Check, X } from 'lucide-react';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label, Textarea } from '@/components/ui/form-controls';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest } from '@/lib/api-client';
import {
  type BusinessConnectionItem,
  useBusinessConnectionsQuery,
  useMyBusinessesQuery,
} from '@/lib/queries/business';
import { formatShortDate } from '@/lib/utils';

export default function BusinessConnectionsPage(): React.ReactElement {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { data: businesses, isLoading: bizLoading } = useMyBusinessesQuery();
  const business = businesses?.[0];
  const connectionsQuery = useBusinessConnectionsQuery(business?.id);

  const [statusFilter, setStatusFilter] = React.useState<string>('ALL');
  const [activeRequestId, setActiveRequestId] = React.useState<string | null>(null);
  const [responseNote, setResponseNote] = React.useState('');
  const [selectedScopes, setSelectedScopes] = React.useState<ShareGrantScope[]>([
    'FINANCIAL_SUMMARY',
    'FUNDING_NEEDS',
  ]);
  const [submitting, setSubmitting] = React.useState(false);

  const toggleScope = (scope: ShareGrantScope): void => {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope],
    );
  };

  const handleRespond = async (
    item: BusinessConnectionItem,
    status: 'ACCEPTED' | 'DECLINED',
  ): Promise<void> => {
    if (!business) return;
    setSubmitting(true);
    try {
      await apiRequest(`/businesses/${business.id}/connections/${item.id}/respond`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          responseNote: responseNote.trim() || undefined,
          grantScopes: status === 'ACCEPTED' ? selectedScopes : undefined,
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['businesses', business.id] });
      notify({
        variant: status === 'ACCEPTED' ? 'success' : 'info',
        title: `Connection request ${status.toLowerCase()}`,
      });
      setActiveRequestId(null);
      setResponseNote('');
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Action failed',
        description: err instanceof ApiError ? err.message : 'Unable to respond to request.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = React.useMemo(() => {
    const list = connectionsQuery.data ?? [];
    if (statusFilter === 'ALL') return list;
    return list.filter((c) => c.status === statusFilter);
  }, [connectionsQuery.data, statusFilter]);

  return (
    <DashboardShell>
      {bizLoading ? (
        <LoadingState label="Loading enterprise..." />
      ) : !business ? (
        <EmptyState title="No business found" description="Create a business profile first." />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-navy-900">
                Investor Connection Requests
              </h1>
              <p className="mt-1 text-sm text-coastal-muted">
                Review investor interest and explicitly approve data-sharing scopes upon acceptance.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {['ALL', 'PENDING', 'ACCEPTED', 'DECLINED', 'WITHDRAWN'].map((st) => (
                <Button
                  key={st}
                  type="button"
                  size="sm"
                  variant={statusFilter === st ? 'primary' : 'outline'}
                  onClick={() => setStatusFilter(st)}
                >
                  {st}
                </Button>
              ))}
            </div>
          </div>

          {connectionsQuery.isLoading ? (
            <LoadingState label="Loading connection requests..." />
          ) : connectionsQuery.isError ? (
            <ErrorState
              message={
                connectionsQuery.error instanceof Error
                  ? connectionsQuery.error.message
                  : 'Unable to load requests'
              }
              onRetry={() => void connectionsQuery.refetch()}
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No connection requests"
              description="When investors discover your enterprise and express interest, their requests appear here."
            />
          ) : (
            <div className="space-y-4">
              {filtered.map((item) => (
                <Card key={item.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <CardTitle className="text-base">
                            {item.investor.organizationName}
                          </CardTitle>
                          {item.isDemoData ? <Badge variant="warning">Demo</Badge> : null}
                        </div>
                        <CardDescription>
                          {item.investor.investorType}
                          {item.investor.county ? ` • ${item.investor.county}` : ''} • Received{' '}
                          {formatShortDate(item.createdAt)}
                        </CardDescription>
                      </div>
                      <Badge
                        variant={
                          item.status === 'ACCEPTED'
                            ? 'teal'
                            : item.status === 'PENDING'
                              ? 'ocean'
                              : 'neutral'
                        }
                      >
                        {item.status}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                      {item.message}
                    </p>

                    {item.responseNote ? (
                      <p className="text-xs text-coastal-muted">
                        <strong>Your response:</strong> {item.responseNote}
                      </p>
                    ) : null}

                    {item.status === 'PENDING' ? (
                      activeRequestId === item.id ? (
                        <div className="space-y-4 rounded-xl border border-ocean-100 bg-ocean-50/40 p-4">
                          <div>
                            <Label htmlFor={`resp-${item.id}`}>Response Note (Optional)</Label>
                            <Textarea
                              id={`resp-${item.id}`}
                              value={responseNote}
                              onChange={(e) => setResponseNote(e.target.value)}
                              placeholder="Share next steps or conditions for data sharing..."
                            />
                          </div>

                          <div>
                            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-navy-900">
                              Scopes to Grant if Accepting
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {SHARE_GRANT_SCOPES.map((sc) => (
                                <label
                                  key={sc}
                                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-coastal-border bg-white px-3 py-1.5 text-xs"
                                >
                                  <input
                                    type="checkbox"
                                    checked={selectedScopes.includes(sc)}
                                    onChange={() => toggleScope(sc)}
                                  />
                                  {sc}
                                </label>
                              ))}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              variant="teal"
                              size="sm"
                              disabled={submitting}
                              onClick={() => void handleRespond(item, 'ACCEPTED')}
                            >
                              <Check className="h-4 w-4" />
                              Accept & Grant Access
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              disabled={submitting}
                              onClick={() => void handleRespond(item, 'DECLINED')}
                            >
                              <X className="h-4 w-4" />
                              Decline
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={submitting}
                              onClick={() => setActiveRequestId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={() => setActiveRequestId(item.id)}
                        >
                          Respond to Request
                        </Button>
                      )
                    ) : null}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
}

