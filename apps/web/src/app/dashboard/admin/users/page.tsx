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
import { useAdminUsersQuery } from '@/lib/queries/admin';
import { formatShortDate } from '@/lib/utils';

export default function AdminUsersPage(): React.ReactElement {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [role, setRole] = React.useState('');
  const [status, setStatus] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const usersQuery = useAdminUsersQuery({
    role: role || undefined,
    status: status || undefined,
    search: search || undefined,
  });

  const handleStatusChange = async (
    userId: string,
    nextStatus: 'ACTIVE' | 'SUSPENDED',
  ): Promise<void> => {
    setBusyId(userId);
    try {
      await apiRequest(`/admin/users/${userId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await queryClient.invalidateQueries({ queryKey: ['admin'] });
      notify({ variant: 'success', title: `User marked ${nextStatus}` });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Update failed',
        description: err instanceof ApiError ? err.message : 'Unable to update user status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">User Management</h1>
          <p className="mt-1 text-sm text-coastal-muted">
            Inspect user accounts, roles, and active/suspended status.
          </p>
        </div>

        <Card>
          <CardHeader>
            <div className="grid gap-3 sm:grid-cols-3">
              <Select
                aria-label="Filter by role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                <option value="">All Roles</option>
                <option value="BUSINESS_OWNER">BUSINESS_OWNER</option>
                <option value="INVESTOR">INVESTOR</option>
                <option value="ADMIN">ADMIN</option>
              </Select>
              <Select
                aria-label="Filter by status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="SUSPENDED">SUSPENDED</option>
              </Select>
              <Input
                aria-label="Search email or name"
                placeholder="Search email or name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </CardHeader>
          <CardContent>
            {usersQuery.isLoading ? (
              <LoadingState label="Loading users..." />
            ) : usersQuery.isError ? (
              <ErrorState
                message={
                  usersQuery.error instanceof Error ? usersQuery.error.message : 'Failed to load'
                }
                onRetry={() => void usersQuery.refetch()}
              />
            ) : !usersQuery.data || usersQuery.data.data.length === 0 ? (
              <EmptyState title="No users found" description="No accounts match your filter." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-coastal-border text-xs uppercase text-coastal-muted">
                    <tr>
                      <th className="py-2.5 pr-4">User</th>
                      <th className="py-2.5 pr-4">Role</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 pr-4">Joined</th>
                      <th className="py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-coastal-border">
                    {usersQuery.data.data.map((u) => (
                      <tr key={u.id}>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-navy-900">
                            {u.profile?.fullName ?? u.email}
                          </p>
                          <p className="text-xs text-coastal-muted">{u.email}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge variant="ocean">{u.role}</Badge>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge variant={u.status === 'ACTIVE' ? 'teal' : 'danger'}>
                            {u.status}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4 text-slate-600">
                          {formatShortDate(u.createdAt)}
                        </td>
                        <td className="py-3 text-right">
                          {u.status === 'ACTIVE' ? (
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              disabled={busyId === u.id}
                              onClick={() => void handleStatusChange(u.id, 'SUSPENDED')}
                            >
                              Suspend
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="teal"
                              size="sm"
                              disabled={busyId === u.id}
                              onClick={() => void handleStatusChange(u.id, 'ACTIVE')}
                            >
                              Activate
                            </Button>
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
      </div>
    </DashboardShell>
  );
}

