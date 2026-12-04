'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  LockKeyhole,
  Send,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label, Textarea } from '@/components/ui/form-controls';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest } from '@/lib/api-client';
import { useDiscoveryDetailQuery } from '@/lib/queries/investor';
import { formatCurrency } from '@/lib/utils';

export default function InvestorBusinessDetailPage(): React.ReactElement {
  const params = useParams<{ id: string }>();
  const businessId = params.id;
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const detailQuery = useDiscoveryDetailQuery(businessId);
  const [message, setMessage] = React.useState('');
  const [submittingConn, setSubmittingConn] = React.useState(false);

  const biz = detailQuery.data;

  const handleToggleSave = async (): Promise<void> => {
    if (!biz) return;
    try {
      await apiRequest(`/discovery/saved/${biz.id}`, {
        method: biz.isSaved ? 'DELETE' : 'POST',
        body: biz.isSaved ? undefined : JSON.stringify({}),
      });
      await queryClient.invalidateQueries({ queryKey: ['discovery'] });
      notify({
        variant: 'success',
        title: biz.isSaved ? 'Removed from saved' : 'Enterprise saved',
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Save failed',
        description: err instanceof ApiError ? err.message : 'Unable to update saved state.',
      });
    }
  };

  const handleConnect = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!biz || message.trim().length < 10) return;
    setSubmittingConn(true);
    try {
      await apiRequest('/connections', {
        method: 'POST',
        body: JSON.stringify({
          businessId: biz.id,
          message: message.trim(),
        }),
      });
      setMessage('');
      await queryClient.invalidateQueries({ queryKey: ['discovery'] });
      await queryClient.invalidateQueries({ queryKey: ['connections'] });
      notify({
        variant: 'success',
        title: 'Connection request sent',
        description: 'The enterprise owner will review your request and sharing preferences.',
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Connection request failed',
        description: err instanceof ApiError ? err.message : 'Unable to submit request.',
      });
    } finally {
      setSubmittingConn(false);
    }
  };

  return (
    <DashboardShell>
      {detailQuery.isLoading ? (
        <LoadingState label="Loading permitted enterprise profile..." />
      ) : detailQuery.isError ? (
        <ErrorState
          title="Enterprise unavailable"
          message={
            detailQuery.error instanceof Error
              ? detailQuery.error.message
              : 'You do not have permission to view this enterprise.'
          }
          onRetry={() => void detailQuery.refetch()}
        />
      ) : !biz ? null : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link
              href="/dashboard/investor/discover"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-ocean-600 hover:underline"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Discovery
            </Link>
            <Button type="button" variant="outline" size="sm" onClick={() => void handleToggleSave()}>
              {biz.isSaved ? (
                <>
                  <BookmarkCheck className="h-4 w-4 text-teal-600" /> Saved
                </>
              ) : (
                <>
                  <Bookmark className="h-4 w-4" /> Save Enterprise
                </>
              )}
            </Button>
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="ocean">{biz.sector.name}</Badge>
                <Badge variant="neutral">{biz.category.name}</Badge>
                <Badge variant="teal">{biz.stage}</Badge>
                {biz.isDemoData ? <Badge variant="warning">Synthetic Demo Enterprise</Badge> : null}
              </div>
              <CardTitle className="mt-2 text-2xl">{biz.name}</CardTitle>
              <CardDescription>
                {biz.county}
                {biz.town ? `, ${biz.town}` : ''}
                {biz.yearEstablished ? ` • Established ${biz.yearEstablished}` : ''}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm leading-relaxed text-slate-700">{biz.description}</p>
              <div className="flex flex-wrap gap-2">
                {biz.productsServices.map((p) => (
                  <Badge key={p} variant="neutral">
                    {p}
                  </Badge>
                ))}
              </div>
              <div className="border-t border-coastal-border pt-3 text-xs text-coastal-muted">
                <strong>Authorized scopes:</strong>{' '}
                {biz.permittedScopes.length > 0 ? biz.permittedScopes.join(', ') : 'Public profile summary only'}
              </div>
            </CardContent>
          </Card>

          {/* Financial Summary (Permission-Gated) */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Authorized Financial Performance Summary</CardTitle>
              <CardDescription>
                Aggregated deterministic figures shown only if permitted by the enterprise.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!biz.financialSummary ? (
                <div className="flex items-start gap-3 rounded-lg border border-coastal-border bg-slate-50 p-4 text-sm text-slate-700">
                  <LockKeyhole className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
                  <div>
                    <p className="font-medium text-navy-900">
                      Financial summary is not currently shared
                    </p>
                    <p className="mt-1 text-xs text-coastal-muted">
                      Submit a connection request below to ask the business owner for an explicit
                      FINANCIAL_SUMMARY share grant.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="rounded-lg border border-coastal-border p-4">
                      <p className="text-xs uppercase text-coastal-muted">Total Revenue</p>
                      <p className="mt-1 text-xl font-bold text-navy-900">
                        {formatCurrency(
                          biz.financialSummary.totalRevenue,
                          biz.financialSummary.currency,
                        )}
                      </p>
                    </div>
                    <div className="rounded-lg border border-coastal-border p-4">
                      <p className="text-xs uppercase text-coastal-muted">Total Expenses</p>
                      <p className="mt-1 text-xl font-bold text-navy-900">
                        {formatCurrency(
                          biz.financialSummary.totalExpenses,
                          biz.financialSummary.currency,
                        )}
                      </p>
                    </div>
                    <div className="rounded-lg border border-coastal-border p-4">
                      <p className="text-xs uppercase text-coastal-muted">Operating Surplus</p>
                      <p className="mt-1 text-xl font-bold text-teal-600">
                        {formatCurrency(
                          biz.financialSummary.operatingSurplus,
                          biz.financialSummary.currency,
                        )}
                      </p>
                    </div>
                  </div>

                  {biz.financialSummary.monthlyTrends.length > 0 ? (
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={biz.financialSummary.monthlyTrends}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="month" fontSize={12} />
                          <YAxis fontSize={12} />
                          <Tooltip />
                          <Legend />
                          <Bar dataKey="revenue" name="Revenue" fill="#0284c7" />
                          <Bar dataKey="expenses" name="Expenses" fill="#0b2545" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : null}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Funding & Partnership Needs</CardTitle>
              </CardHeader>
              <CardContent>
                {!biz.fundingNeeds ? (
                  <p className="text-sm text-coastal-muted">
                    Funding details are currently withheld by the business.
                  </p>
                ) : (
                  <div className="space-y-2 text-sm text-slate-700">
                    <p>
                      <strong>Seeking Funding:</strong>{' '}
                      {biz.fundingNeeds.seekingFunding ? 'Yes' : 'Not currently'}
                    </p>
                    {biz.fundingNeeds.seekingFunding ? (
                      <p>
                        <strong>Target Range:</strong>{' '}
                        {formatCurrency(biz.fundingNeeds.fundingAmountMin, biz.fundingNeeds.currency)} –{' '}
                        {formatCurrency(biz.fundingNeeds.fundingAmountMax, biz.fundingNeeds.currency)}
                      </p>
                    ) : null}
                    {biz.fundingNeeds.fundingPurpose ? (
                      <p>
                        <strong>Purpose:</strong> {biz.fundingNeeds.fundingPurpose}
                      </p>
                    ) : null}
                    {biz.fundingNeeds.growthObjectives ? (
                      <p>
                        <strong>Growth Objectives:</strong> {biz.fundingNeeds.growthObjectives}
                      </p>
                    ) : null}
                    {biz.fundingNeeds.partnershipInterests.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {biz.fundingNeeds.partnershipInterests.map((pi) => (
                          <Badge key={pi} variant="teal">
                            {pi}
                          </Badge>
                        ))}
                      </div>
                    ) : null}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Operational & Contact Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-700">
                {biz.operationalMetrics ? (
                  <div className="space-y-1.5">
                    <p>
                      <strong>Capacity:</strong>{' '}
                      {biz.operationalMetrics.operationalCapacity ?? 'Not specified'}
                    </p>
                    <p>
                      <strong>Employees:</strong>{' '}
                      {biz.operationalMetrics.employeeCount ?? 'Not specified'}
                    </p>
                    {biz.operationalMetrics.sectorAttributes &&
                    Object.keys(biz.operationalMetrics.sectorAttributes).length > 0 ? (
                      <div className="mt-2 space-y-1 rounded-lg bg-slate-50 p-2.5 text-xs">
                        <p className="font-semibold text-navy-900">Sector Operational Details</p>
                        {Object.entries(biz.operationalMetrics.sectorAttributes).map(
                          ([key, val]) => {
                            const label = key
                              .replace(/([A-Z])/g, ' $1')
                              .replace(/^./, (c) => c.toUpperCase());
                            const displayVal =
                              typeof val === 'boolean'
                                ? val
                                  ? 'Yes'
                                  : 'No'
                                : val === null || val === undefined || val === ''
                                  ? 'Not specified'
                                  : String(val);
                            return (
                              <p key={key} className="text-slate-700">
                                <strong>{label}:</strong> {displayVal}
                              </p>
                            );
                          },
                        )}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-coastal-muted">
                    Operational metrics are not currently shared.
                  </p>
                )}

                <div className="border-t border-coastal-border pt-3">
                  {biz.contactDetails ? (
                    <div className="space-y-1">
                      <p>
                        <strong>Email:</strong> {biz.contactDetails.contactEmail ?? '—'}
                      </p>
                      <p>
                        <strong>Phone:</strong> {biz.contactDetails.contactPhone ?? '—'}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-coastal-muted">
                      Direct contact details are private until shared by the owner.
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {biz.readinessReportSummary ? (
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">Shared Investment-Readiness Summary</CardTitle>
                    <CardDescription>
                      Authorized via active DataShareGrant (READINESS_REPORT) •{' '}
                      {biz.readinessReportSummary.status}
                    </CardDescription>
                  </div>
                  <Badge variant="ocean">READINESS_REPORT</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 text-sm text-slate-700">
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  {biz.readinessReportSummary.disclaimer}
                </p>
                <p>{biz.readinessReportSummary.overviewNarrative}</p>
                <div className="grid gap-4 md:grid-cols-3">
                  <div>
                    <p className="font-semibold text-navy-900">Strengths Supported by Data</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                      {biz.readinessReportSummary.strengthsSupportedByData.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-navy-900">Identified Information Gaps</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                      {biz.readinessReportSummary.identifiedInformationGaps.map((g) => (
                        <li key={g}>{g}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-navy-900">Further Assessment Areas</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                      {biz.readinessReportSummary.areasRequiringFurtherAssessment.map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Express Interest / Connection Request</CardTitle>
              <CardDescription>
                {biz.connectionStatus
                  ? `Current connection status: ${biz.connectionStatus}`
                  : 'Send an introductory message to request a connection or additional data sharing.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {biz.connectionStatus === 'PENDING' || biz.connectionStatus === 'ACCEPTED' ? (
                <div className="flex items-center justify-between rounded-lg bg-ocean-50 p-4 text-sm text-navy-900">
                  <span>
                    You have an active <strong>{biz.connectionStatus}</strong> connection with this
                    enterprise.
                  </span>
                  <Link href="/dashboard/investor/connections">
                    <Button variant="outline" size="sm">
                      Manage Connections
                    </Button>
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleConnect} className="space-y-3">
                  <div>
                    <Label htmlFor="conn-msg">Introduction & Purpose (min 10 characters)</Label>
                    <Textarea
                      id="conn-msg"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Introduce your organization, investment mandate, and what information would help your evaluation..."
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="teal"
                    disabled={submittingConn || message.trim().length < 10}
                  >
                    <Send className="h-4 w-4" />
                    {submittingConn ? 'Sending Request...' : 'Send Connection Request'}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}

