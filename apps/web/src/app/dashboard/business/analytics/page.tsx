'use client';

import * as React from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/form-controls';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useBusinessAnalyticsQuery, useMyBusinessesQuery } from '@/lib/queries/business';
import { formatCurrency } from '@/lib/utils';

export default function BusinessAnalyticsPage(): React.ReactElement {
  const { data: businesses, isLoading: bizLoading } = useMyBusinessesQuery();
  const business = businesses?.[0];

  const [startDate, setStartDate] = React.useState('');
  const [endDate, setEndDate] = React.useState('');

  const analyticsQuery = useBusinessAnalyticsQuery(business?.id, {
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  const analytics = analyticsQuery.data;

  return (
    <DashboardShell>
      {bizLoading ? (
        <LoadingState label="Loading enterprise..." />
      ) : !business ? (
        <EmptyState title="No business found" description="Create a business profile first." />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-navy-900">
                  Business Intelligence & Analytics
                </h1>
                {business.isDemoData ? (
                  <Badge variant="warning">Synthetic Demo Data</Badge>
                ) : null}
              </div>
              <p className="mt-1 text-sm text-coastal-muted">
                Deterministic calculations computed directly from your verified backend ledger.
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <div>
                <Label htmlFor="an-start" className="text-xs">
                  Start Date
                </Label>
                <Input
                  id="an-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="an-end" className="text-xs">
                  End Date
                </Label>
                <Input
                  id="an-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
              {(startDate || endDate) && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setStartDate('');
                    setEndDate('');
                  }}
                >
                  Reset
                </Button>
              )}
            </div>
          </div>

          {analyticsQuery.isLoading ? (
            <LoadingState label="Calculating deterministic indicators..." />
          ) : analyticsQuery.isError ? (
            <ErrorState
              message={
                analyticsQuery.error instanceof Error
                  ? analyticsQuery.error.message
                  : 'Unable to calculate analytics'
              }
              onRetry={() => void analyticsQuery.refetch()}
            />
          ) : !analytics ? null : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Card>
                  <CardContent className="pt-6">
                    <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
                      Total Revenue
                    </p>
                    <p className="mt-1 text-2xl font-bold text-navy-900">
                      {formatCurrency(analytics.totalRevenue, analytics.currency)}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {analytics.recordCounts.SALE} sales entries
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="pt-6">
                    <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
                      Total Expenses
                    </p>
                    <p className="mt-1 text-2xl font-bold text-navy-900">
                      {formatCurrency(analytics.totalExpenses, analytics.currency)}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {analytics.recordCounts.EXPENSE} expense entries
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="pt-6">
                    <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
                      Operating Surplus
                    </p>
                    <p className="mt-1 text-2xl font-bold text-teal-600">
                      {formatCurrency(analytics.operatingSurplus, analytics.currency)}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {analytics.surplusMarginPercent !== null
                        ? `${analytics.surplusMarginPercent}% operating margin`
                        : 'Withheld until both sales & expenses exist'}
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="pt-6">
                    <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
                      Operational & Inventory Logs
                    </p>
                    <p className="mt-1 text-2xl font-bold text-ocean-600">
                      {analytics.operationalIndicators.operationalRecordCount +
                        analytics.operationalIndicators.inventoryRecordCount}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {analytics.operationalIndicators.operationalRecordCount} operational •{' '}
                      {analytics.operationalIndicators.inventoryRecordCount} inventory
                    </p>
                  </CardContent>
                </Card>
              </div>

              {analytics.dataQuality.missingDataNotices.length > 0 ? (
                <Card className="border-amber-200 bg-amber-50/50">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base text-amber-900">
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                      Data Completeness & Missing Indicators
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-1 text-sm text-amber-900">
                    {analytics.dataQuality.missingDataNotices.map((n) => (
                      <p key={n}>• {n}</p>
                    ))}
                  </CardContent>
                </Card>
              ) : null}

              {analytics.monthlyTrends.length === 0 ? (
                <EmptyState
                  title="No monthly financial trends yet"
                  description="Add sales or expense records (or clear date filters) to visualize monthly revenue and expense performance."
                />
              ) : (
                <div className="grid gap-6 lg:grid-cols-2">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">
                        Monthly Revenue vs. Expenses ({analytics.currency})
                      </CardTitle>
                      <CardDescription>
                        Period: {analytics.periodStart ?? '—'} to {analytics.periodEnd ?? '—'}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="h-80">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={analytics.monthlyTrends}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="month" fontSize={12} />
                          <YAxis fontSize={12} />
                          <Tooltip />
                          <Legend />
                          <Bar dataKey="revenue" name="Revenue" fill="#0284c7" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="expenses" name="Expenses" fill="#0b2545" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">
                        Monthly Operating Surplus ({analytics.currency})
                      </CardTitle>
                      <CardDescription>
                        Plotted only for months containing both sales and expense entries.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="h-80">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={analytics.monthlyTrends}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="month" fontSize={12} />
                          <YAxis fontSize={12} />
                          <Tooltip />
                          <Legend />
                          <Line
                            type="monotone"
                            dataKey="operatingSurplus"
                            name="Operating Surplus"
                            stroke="#0d9488"
                            strokeWidth={2.5}
                            connectNulls={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </div>
              )}

              <div className="grid gap-6 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Revenue by Category</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {analytics.revenueByCategory.length === 0 ? (
                      <p className="text-sm text-coastal-muted">No sales category data.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {analytics.revenueByCategory.map((item) => (
                          <div
                            key={item.category}
                            className="flex items-center justify-between text-sm"
                          >
                            <span className="text-slate-700">
                              {item.category} ({item.count})
                            </span>
                            <span className="font-semibold text-navy-900">
                              {formatCurrency(item.total, analytics.currency)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Expenses by Category</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {analytics.expensesByCategory.length === 0 ? (
                      <p className="text-sm text-coastal-muted">No expense category data.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {analytics.expensesByCategory.map((item) => (
                          <div
                            key={item.category}
                            className="flex items-center justify-between text-sm"
                          >
                            <span className="text-slate-700">
                              {item.category} ({item.count})
                            </span>
                            <span className="font-semibold text-navy-900">
                              {formatCurrency(item.total, analytics.currency)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </div>
      )}
    </DashboardShell>
  );
}

