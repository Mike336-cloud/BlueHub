'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { apiRequest } from '@/lib/api-client';
import { useSavedBusinessesQuery } from '@/lib/queries/investor';

export default function InvestorSavedPage(): React.ReactElement {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const savedQuery = useSavedBusinessesQuery();

  const handleUnsave = async (businessId: string): Promise<void> => {
    await apiRequest(`/discovery/saved/${businessId}`, { method: 'DELETE' });
    await queryClient.invalidateQueries({ queryKey: ['discovery'] });
    notify({ variant: 'info', title: 'Removed from saved list' });
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">Saved Enterprises</h1>
          <p className="mt-1 text-sm text-coastal-muted">
            Enterprises you have bookmarked during discovery.
          </p>
        </div>

        {savedQuery.isLoading ? (
          <LoadingState label="Loading saved enterprises..." />
        ) : savedQuery.isError ? (
          <ErrorState
            message={
              savedQuery.error instanceof Error ? savedQuery.error.message : 'Unable to load saved'
            }
            onRetry={() => void savedQuery.refetch()}
          />
        ) : !savedQuery.data || savedQuery.data.length === 0 ? (
          <EmptyState
            title="No saved businesses yet"
            description="Browse discoverable coastal enterprises and bookmark candidates to review them here."
            action={
              <Link href="/dashboard/investor/discover">
                <Button variant="primary">Explore Discovery</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {savedQuery.data.map((biz) => (
              <Card key={biz.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg">{biz.name}</CardTitle>
                      <CardDescription>
                        {biz.sector.name} • {biz.county}
                      </CardDescription>
                    </div>
                    {biz.isDemoData ? <Badge variant="warning">Demo</Badge> : null}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="line-clamp-2 text-sm text-slate-600">{biz.description}</p>
                  <div className="flex items-center justify-between">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleUnsave(biz.id)}
                    >
                      <Trash2 className="h-4 w-4 text-red-600" /> Remove
                    </Button>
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
        )}
      </div>
    </DashboardShell>
  );
}

