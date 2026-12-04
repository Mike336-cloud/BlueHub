'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Download, FileCheck2, Printer, ShieldAlert } from 'lucide-react';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/form-controls';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { API_BASE_URL, ApiError, apiRequest } from '@/lib/api-client';
import {
  type ReadinessReportItem,
  useBusinessReportsQuery,
  useMyBusinessesQuery,
} from '@/lib/queries/business';
import { formatCurrency, formatShortDate } from '@/lib/utils';

export default function BusinessReportsPage(): React.ReactElement {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { data: businesses, isLoading: bizLoading } = useMyBusinessesQuery();
  const business = businesses?.[0];
  const reportsQuery = useBusinessReportsQuery(business?.id);

  const [startDate, setStartDate] = React.useState('');
  const [endDate, setEndDate] = React.useState('');
  const [generating, setGenerating] = React.useState(false);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const activeReport: ReadinessReportItem | null = React.useMemo(() => {
    const list = reportsQuery.data ?? [];
    if (list.length === 0) return null;
    if (selectedId) {
      return list.find((r) => r.id === selectedId) ?? list[0]!;
    }
    return list[0]!;
  }, [reportsQuery.data, selectedId]);

  const handleGenerate = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!business) return;
    setGenerating(true);
    try {
      const created = await apiRequest<ReadinessReportItem>(
        `/businesses/${business.id}/reports/readiness`,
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
        queryKey: ['businesses', business.id, 'reports'],
      });
      notify({
        variant: 'success',
        title: 'Investment-readiness report generated',
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Report generation failed',
        description: err instanceof ApiError ? err.message : 'Unable to generate report.',
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadPdf = async (reportId: string): Promise<void> => {
    if (!business) return;
    const res = await fetch(
      `${API_BASE_URL}/businesses/${business.id}/reports/${reportId}/export`,
      { credentials: 'include' },
    );
    if (!res.ok) {
      notify({ variant: 'error', title: 'PDF download failed' });
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bluehub-readiness-${reportId}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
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
              Investment-Readiness Reports
            </h1>
            <p className="mt-1 text-sm text-coastal-muted">
              Structured 11-section informational reports combining deterministic financials with
              profile and data-gap analysis.
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileCheck2 className="h-4 w-4 text-teal-600" />
                Generate New Report
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleGenerate} className="flex flex-wrap items-end gap-3">
                <div>
                  <Label htmlFor="rep-start" className="text-xs">
                    Period Start
                  </Label>
                  <Input
                    id="rep-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="rep-end" className="text-xs">
                    Period End
                  </Label>
                  <Input
                    id="rep-end"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
                <Button type="submit" variant="teal" disabled={generating}>
                  <FileCheck2 className="h-4 w-4" />
                  {generating ? 'Compiling Report...' : 'Generate Readiness Report'}
                </Button>
              </form>
            </CardContent>
          </Card>

          {reportsQuery.isLoading ? (
            <LoadingState label="Loading reports..." />
          ) : reportsQuery.isError ? (
            <ErrorState
              message={
                reportsQuery.error instanceof Error
                  ? reportsQuery.error.message
                  : 'Unable to load reports'
              }
              onRetry={() => void reportsQuery.refetch()}
            />
          ) : !activeReport ? (
            <EmptyState
              title="No readiness reports generated yet"
              description="Generate a report above to preview all 11 sections and export as PDF."
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-4">
              <Card className="h-fit lg:col-span-1">
                <CardHeader>
                  <CardTitle className="text-sm">Saved Reports</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {(reportsQuery.data ?? []).map((rep) => (
                    <button
                      key={rep.id}
                      type="button"
                      onClick={() => setSelectedId(rep.id)}
                      className={`w-full rounded-lg border p-3 text-left text-xs transition-colors ${
                        activeReport.id === rep.id
                          ? 'border-ocean-600 bg-ocean-50'
                          : 'border-coastal-border bg-white hover:bg-slate-50'
                      }`}
                    >
                      <p className="font-semibold text-navy-900">
                        {formatShortDate(rep.generatedAt)}
                      </p>
                      <p className="mt-0.5 text-coastal-muted">{rep.status}</p>
                    </button>
                  ))}
                </CardContent>
              </Card>

              <div className="space-y-4 lg:col-span-3">
                <Card>
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <CardTitle>
                            {activeReport.report.sections.businessOverview.name}
                          </CardTitle>
                          {activeReport.report.isDemoData ? (
                            <Badge variant="warning">Synthetic Demo</Badge>
                          ) : null}
                          <Badge variant={activeReport.status === 'GENERATED' ? 'teal' : 'warning'}>
                            {activeReport.status}
                          </Badge>
                        </div>
                        <CardDescription>
                          Generated {formatShortDate(activeReport.report.generatedAt)} • Period:{' '}
                          {activeReport.report.periodStart ?? 'All'} to{' '}
                          {activeReport.report.periodEnd ?? 'Latest'}
                        </CardDescription>
                      </div>

                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => window.print()}
                        >
                          <Printer className="h-4 w-4" /> Print
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={() => void handleDownloadPdf(activeReport.id)}
                        >
                          <Download className="h-4 w-4" /> Download PDF
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6 text-sm text-slate-700">
                    <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                      <div className="flex items-start gap-2">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                        <span>{activeReport.report.disclaimer}</span>
                      </div>
                    </div>

                    <section>
                      <h3 className="font-semibold text-navy-900">1. Business Overview</h3>
                      <p className="mt-1">
                        {activeReport.report.sections.businessOverview.overviewNarrative}
                      </p>
                      <p className="mt-1 text-xs text-coastal-muted">
                        Profile completeness:{' '}
                        {activeReport.report.sections.businessOverview.profileCompletenessPercent}%
                      </p>
                    </section>

                    <section>
                      <h3 className="font-semibold text-navy-900">
                        2. Sector & Business Category
                      </h3>
                      <p className="mt-1">
                        {activeReport.report.sections.sectorAndCategory.sectorName} —{' '}
                        {activeReport.report.sections.sectorAndCategory.categoryName}
                      </p>
                      <p className="mt-1 text-slate-600">
                        {activeReport.report.sections.sectorAndCategory.sectorContextCommentary}
                      </p>
                    </section>

                    <section>
                      <h3 className="font-semibold text-navy-900">3. Products & Services</h3>
                      <p className="mt-1">
                        {activeReport.report.sections.productsAndServices.productsServices.join(
                          ', ',
                        ) || 'None specified'}
                      </p>
                      <p className="text-xs text-coastal-muted">
                        Target Customers:{' '}
                        {activeReport.report.sections.productsAndServices.targetCustomers ??
                          'Not specified'}
                      </p>
                    </section>

                    <section>
                      <h3 className="font-semibold text-navy-900">
                        4. Available Performance Indicators (Deterministic)
                      </h3>
                      <div className="mt-2 grid gap-3 sm:grid-cols-3">
                        <div className="rounded-lg border border-coastal-border p-3">
                          <p className="text-xs text-coastal-muted">Revenue</p>
                          <p className="font-bold text-navy-900">
                            {formatCurrency(
                              activeReport.report.sections.performanceIndicators.totalRevenue,
                              activeReport.report.sections.performanceIndicators.currency,
                            )}
                          </p>
                        </div>
                        <div className="rounded-lg border border-coastal-border p-3">
                          <p className="text-xs text-coastal-muted">Expenses</p>
                          <p className="font-bold text-navy-900">
                            {formatCurrency(
                              activeReport.report.sections.performanceIndicators.totalExpenses,
                              activeReport.report.sections.performanceIndicators.currency,
                            )}
                          </p>
                        </div>
                        <div className="rounded-lg border border-coastal-border p-3">
                          <p className="text-xs text-coastal-muted">Operating Surplus</p>
                          <p className="font-bold text-teal-600">
                            {formatCurrency(
                              activeReport.report.sections.performanceIndicators.operatingSurplus,
                              activeReport.report.sections.performanceIndicators.currency,
                            )}
                          </p>
                        </div>
                      </div>
                    </section>

                    <section>
                      <h3 className="font-semibold text-navy-900">
                        5. Revenue & Expense Trends ({activeReport.report.sections.revenueAndExpenseTrends.length} months)
                      </h3>
                      {activeReport.report.sections.revenueAndExpenseTrends.length === 0 ? (
                        <p className="mt-1 text-coastal-muted">No monthly trend records found.</p>
                      ) : (
                        <div className="mt-2 overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="border-b border-coastal-border text-coastal-muted">
                              <tr>
                                <th className="py-1.5 pr-3">Month</th>
                                <th className="py-1.5 pr-3">Revenue</th>
                                <th className="py-1.5 pr-3">Expenses</th>
                                <th className="py-1.5">Surplus</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-coastal-border">
                              {activeReport.report.sections.revenueAndExpenseTrends.map((m) => (
                                <tr key={m.month}>
                                  <td className="py-1.5 pr-3 font-medium">{m.month}</td>
                                  <td className="py-1.5 pr-3">
                                    {formatCurrency(
                                      m.revenue,
                                      activeReport.report.sections.performanceIndicators.currency,
                                    )}
                                  </td>
                                  <td className="py-1.5 pr-3">
                                    {formatCurrency(
                                      m.expenses,
                                      activeReport.report.sections.performanceIndicators.currency,
                                    )}
                                  </td>
                                  <td className="py-1.5">
                                    {formatCurrency(
                                      m.operatingSurplus,
                                      activeReport.report.sections.performanceIndicators.currency,
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </section>

                    <section>
                      <h3 className="font-semibold text-navy-900">6. Operational Information</h3>
                      <p className="mt-1">
                        Capacity:{' '}
                        {activeReport.report.sections.operationalInformation.operationalCapacity ??
                          'Not specified'}{' '}
                        • Employees:{' '}
                        {activeReport.report.sections.operationalInformation.employeeCount ??
                          'Not specified'}
                      </p>
                    </section>

                    <section>
                      <h3 className="font-semibold text-navy-900">7. Growth Objectives</h3>
                      <p className="mt-1">
                        {activeReport.report.sections.growthObjectives ?? 'Not yet specified.'}
                      </p>
                    </section>

                    <section>
                      <h3 className="font-semibold text-navy-900">
                        8. Funding or Partnership Requirements
                      </h3>
                      <p className="mt-1">
                        Seeking Funding:{' '}
                        {activeReport.report.sections.fundingOrPartnershipRequirements
                          .seekingFunding
                          ? 'Yes'
                          : 'No'}
                        {activeReport.report.sections.fundingOrPartnershipRequirements
                          .seekingFunding
                          ? ` (${formatCurrency(activeReport.report.sections.fundingOrPartnershipRequirements.fundingAmountMin, activeReport.report.sections.fundingOrPartnershipRequirements.currency)} – ${formatCurrency(activeReport.report.sections.fundingOrPartnershipRequirements.fundingAmountMax, activeReport.report.sections.fundingOrPartnershipRequirements.currency)})`
                          : ''}
                      </p>
                    </section>

                    <section>
                      <h3 className="font-semibold text-navy-900">
                        9. Strengths Supported by Available Information
                      </h3>
                      <ul className="mt-1 list-disc space-y-1 pl-5">
                        {activeReport.report.sections.strengthsSupportedByData.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </section>

                    <section>
                      <h3 className="font-semibold text-navy-900">
                        10. Identified Information Gaps
                      </h3>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-amber-900">
                        {activeReport.report.sections.identifiedInformationGaps.map((g) => (
                          <li key={g}>{g}</li>
                        ))}
                      </ul>
                    </section>

                    <section>
                      <h3 className="font-semibold text-navy-900">
                        11. Areas Requiring Further Assessment
                      </h3>
                      <ul className="mt-1 list-disc space-y-1 pl-5">
                        {activeReport.report.sections.areasRequiringFurtherAssessment.map((a) => (
                          <li key={a}>{a}</li>
                        ))}
                      </ul>
                    </section>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
}

