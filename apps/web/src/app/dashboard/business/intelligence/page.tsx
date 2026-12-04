'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Info, ShieldAlert, Sparkles } from 'lucide-react';
import { BusinessIntelligenceWorkspace } from '@/components/ai/business-intelligence-tabs';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/form-controls';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest } from '@/lib/api-client';
import {
  type AiInsightItem,
  useBusinessAiInsightsQuery,
  useMyBusinessesQuery,
} from '@/lib/queries/business';
import { formatShortDate } from '@/lib/utils';

export default function BusinessIntelligencePage(): React.ReactElement {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { data: businesses, isLoading: bizLoading } = useMyBusinessesQuery();
  const business = businesses?.[0];
  const insightsQuery = useBusinessAiInsightsQuery(business?.id);

  const [startDate, setStartDate] = React.useState('');
  const [endDate, setEndDate] = React.useState('');
  const [generating, setGenerating] = React.useState(false);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const activeItem: AiInsightItem | null = React.useMemo(() => {
    const list = insightsQuery.data ?? [];
    if (list.length === 0) return null;
    if (selectedId) {
      return list.find((i) => i.id === selectedId) ?? list[0]!;
    }
    return list[0]!;
  }, [insightsQuery.data, selectedId]);

  const handleGenerate = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!business) return;
    setGenerating(true);
    try {
      const created = await apiRequest<AiInsightItem>(
        `/businesses/${business.id}/ai/insights`,
        {
          method: 'POST',
          body: JSON.stringify({
            startDate: startDate || undefined,
            endDate: endDate || undefined,
          }),
        },
      );
      setSelectedId(created.id);
      await queryClient.invalidateQueries({
        queryKey: ['businesses', business.id, 'ai', 'insights'],
      });
      notify({
        variant: created.status === 'GENERATED' ? 'success' : 'info',
        title:
          created.status === 'GENERATED'
            ? 'AI insights generated'
            : 'Deterministic fallback summary generated',
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Generation failed',
        description: err instanceof ApiError ? err.message : 'Unable to generate insights.',
      });
    } finally {
      setGenerating(false);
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
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-navy-900">
                AI Business Intelligence Assistant
              </h1>
              <p className="mt-1 text-sm text-coastal-muted">
                Explains deterministic single-business context without altering authoritative
                financial calculations.
              </p>
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-ocean-600" />
                Generate Performance Summary
              </CardTitle>
              <CardDescription>
                Optional date filter narrows the deterministic records supplied to the assistant.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleGenerate} className="flex flex-wrap items-end gap-3">
                <div>
                  <Label htmlFor="ai-start" className="text-xs">
                    Start Date
                  </Label>
                  <Input
                    id="ai-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="ai-end" className="text-xs">
                    End Date
                  </Label>
                  <Input
                    id="ai-end"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
                <Button type="submit" variant="primary" disabled={generating}>
                  <Sparkles className="h-4 w-4" />
                  {generating ? 'Analysing Context...' : 'Generate AI Insights'}
                </Button>
              </form>
            </CardContent>
          </Card>

          {insightsQuery.isLoading ? (
            <LoadingState label="Loading insight history..." />
          ) : insightsQuery.isError ? (
            <ErrorState
              message={
                insightsQuery.error instanceof Error
                  ? insightsQuery.error.message
                  : 'Unable to load AI insights'
              }
              onRetry={() => void insightsQuery.refetch()}
            />
          ) : !activeItem ? (
            <EmptyState
              title="No intelligence summaries generated yet"
              description="Click Generate AI Insights above to produce a grounded summary from your enterprise profile and records."
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-4 lg:self-start">
                <CardHeader>
                  <CardTitle className="text-base">Insight History</CardTitle>
                  <CardDescription>
                    {(insightsQuery.data ?? []).length} saved run(s)
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {(insightsQuery.data ?? []).map((item) => {
                    const isSelected = item.id === activeItem.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        className={`w-full rounded-lg border p-3 text-left text-xs transition ${
                          isSelected
                            ? 'border-ocean-500 bg-ocean-50 text-navy-900'
                            : 'border-coastal-border hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant={item.status === 'GENERATED' ? 'teal' : 'warning'}>
                            {item.status}
                          </Badge>
                          <span className="text-coastal-muted">
                            {formatShortDate(item.generatedAt)}
                          </span>
                        </div>
                        <p className="mt-1.5 line-clamp-2 font-medium text-navy-900">
                          {item.periodStart ?? 'All'} to {item.periodEnd ?? 'Latest'}
                        </p>
                      </button>
                    );
                  })}
                </CardContent>
              </Card>

              <div className="space-y-6 lg:col-span-8">
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                  <div className="flex items-start gap-2">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div>
                      <p className="font-semibold">Informational AI Disclaimer</p>
                      <p className="mt-0.5">{activeItem.disclaimer}</p>
                    </div>
                  </div>
                </div>

                {activeItem.unavailableReason ? (
                  <div className="flex items-start gap-2 rounded-xl border border-ocean-200 bg-ocean-50 p-4 text-sm text-navy-900">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-ocean-600" />
                    <div>
                      <p className="font-semibold">Provider Fallback Active ({activeItem.status})</p>
                      <p className="text-xs text-slate-700">{activeItem.unavailableReason}</p>
                    </div>
                  </div>
                ) : null}

                <BusinessIntelligenceWorkspace
                  businessId={business.id}
                  activeItem={activeItem}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
}

