'use client';

import * as React from 'react';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/form-controls';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useAdminAuditLogsQuery } from '@/lib/queries/admin';
import { formatShortDate } from '@/lib/utils';

export default function AdminAuditPage(): React.ReactElement {
  const [action, setAction] = React.useState('');
  const logsQuery = useAdminAuditLogsQuery({ action: action || undefined });

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">
            Security & Activity Audit Log
          </h1>
          <p className="mt-1 text-sm text-coastal-muted">
            Immutable audit trail of authentication, sharing grants, connections, and moderation.
          </p>
        </div>

        <Card>
          <CardHeader>
            <Input
              aria-label="Filter by action"
              placeholder="Filter by action (e.g. DATA_PERMISSION, AUTH_LOGIN, ADMIN_)..."
              value={action}
              onChange={(e) => setAction(e.target.value)}
            />
          </CardHeader>
          <CardContent>
            {logsQuery.isLoading ? (
              <LoadingState label="Loading audit events..." />
            ) : logsQuery.isError ? (
              <ErrorState
                message={logsQuery.error instanceof Error ? logsQuery.error.message : 'Error'}
                onRetry={() => void logsQuery.refetch()}
              />
            ) : !logsQuery.data || logsQuery.data.data.length === 0 ? (
              <EmptyState title="No matching audit events" description="Try clearing the filter." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-coastal-border uppercase text-coastal-muted">
                    <tr>
                      <th className="py-2.5 pr-4">Timestamp</th>
                      <th className="py-2.5 pr-4">Action</th>
                      <th className="py-2.5 pr-4">Actor</th>
                      <th className="py-2.5 pr-4">Target</th>
                      <th className="py-2.5">Business</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-coastal-border">
                    {logsQuery.data.data.map((log) => (
                      <tr key={log.id}>
                        <td className="whitespace-nowrap py-2.5 pr-4 text-slate-600">
                          {formatShortDate(log.createdAt)}
                        </td>
                        <td className="py-2.5 pr-4">
                          <Badge variant="ocean">{log.action}</Badge>
                        </td>
                        <td className="py-2.5 pr-4 text-slate-700">
                          {log.actor ? `${log.actor.email} (${log.actor.role})` : 'System'}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-slate-600">
                          {log.targetType}:{log.targetId.slice(0, 10)}
                        </td>
                        <td className="py-2.5 text-slate-700">{log.business?.name ?? '—'}</td>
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

