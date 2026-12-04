'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest } from '@/lib/api-client';
import { useMyConnectionsQuery } from '@/lib/queries/investor';
import { formatShortDate } from '@/lib/utils';

export default function InvestorConnectionsPage(): React.ReactElement {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const connectionsQuery = useMyConnectionsQuery();

  const [withdrawingId, setWithdrawingId] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const handleWithdraw = async (): Promise<void> => {
    if (!withdrawingId) return;
    setBusy(true);
    try {
      await apiRequest(`/connections/${withdrawingId}/withdraw`, { method: 'PATCH' });
      await queryClient.invalidateQueries({ queryKey: ['connections'] });
      await queryClient.invalidateQueries({ queryKey: ['discovery'] });
      notify({ variant: 'info', title: 'Connection request withdrawn' });
      setWithdrawingId(null);
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Withdraw failed',
        description: err instanceof ApiError ? err.message : 'Unable to withdraw request.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">
            My Connection Requests
          </h1>
          <p className="mt-1 text-sm text-coastal-muted">
            Track pending, accepted, declined, or withdrawn requests sent to coastal enterprises.
          </p>
        </div>

        {connectionsQuery.isLoading ? (
          <LoadingState label="Loading your connection requests..." />
        ) : connectionsQuery.isError ? (
          <ErrorState
            message={
              connectionsQuery.error instanceof Error
                ? connectionsQuery.error.message
                : 'Unable to load connections'
            }
            onRetry={() => void connectionsQuery.refetch()}
          />
        ) : !connectionsQuery.data || connectionsQuery.data.length === 0 ? (
          <EmptyState
            title="No connection requests sent yet"
            description="Inspect a discoverable enterprise to submit an introductory connection request."
            action={
              <Link href="/dashboard/investor/discover">
                <Button variant="primary">Browse Enterprises</Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {connectionsQuery.data.map((req) => (
              <Card key={req.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{req.business.name}</CardTitle>
                      <CardDescription>
                        {req.business.sectorName} • {req.business.county} • Sent{' '}
                        {formatShortDate(req.createdAt)}
                      </CardDescription>
                    </div>
                    <Badge
                      variant={
                        req.status === 'ACCEPTED'
                          ? 'teal'
                          : req.status === 'PENDING'
                            ? 'ocean'
                            : 'neutral'
                      }
                    >
                      {req.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <p className="rounded-lg bg-slate-50 p-3 text-slate-700">{req.message}</p>
                  {req.responseNote ? (
                    <p className="text-xs text-coastal-muted">
                      <strong>Owner response:</strong> {req.responseNote}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/dashboard/investor/businesses/${req.businessId}`}>
                      <Button variant="outline" size="sm">
                        View Enterprise
                      </Button>
                    </Link>
                    {req.status === 'PENDING' ? (
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => setWithdrawingId(req.id)}
                      >
                        Withdraw Request
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <ConfirmDialog
          open={Boolean(withdrawingId)}
          title="Withdraw connection request?"
          description="The business owner will see this request as withdrawn."
          confirmLabel="Withdraw"
          isPending={busy}
          onConfirm={() => void handleWithdraw()}
          onCancel={() => setWithdrawingId(null)}
        />
      </div>
    </DashboardShell>
  );
}

