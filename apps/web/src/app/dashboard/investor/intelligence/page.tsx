'use client';

import * as React from 'react';
import { BUSINESS_STAGES, KENYA_COASTAL_COUNTIES } from '@bluehub/shared';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  GitCompare,
  Handshake,
  MessageSquare,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { StructuredInsightCard } from '@/components/ai/structured-insight-card';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label, Select, Textarea } from '@/components/ui/form-controls';
import { EmptyState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest } from '@/lib/api-client';
import type {
  InvestorCompareResponse,
  InvestorConnectionsAiResponse,
  InvestorDueDiligenceResponse,
  InvestorMatchResponse,
} from '@/lib/queries/intelligence';
import { useDiscoveryBusinessesQuery } from '@/lib/queries/investor';
import { useSectorsQuery } from '@/lib/queries/sectors';
import { formatCurrency } from '@/lib/utils';

type InvestorTabId = 'match' | 'compare' | 'diligence' | 'connections';

export default function InvestorIntelligencePage(): React.ReactElement {
  const { notify } = useToast();
  const { data: sectors } = useSectorsQuery();
  const discoverQuery = useDiscoveryBusinessesQuery({ limit: 25 });
  const discoverableList = discoverQuery.data?.data ?? [];

  const [tab, setTab] = React.useState<InvestorTabId>('match');

  // Matching state
  const [matchSectorId, setMatchSectorId] = React.useState('');
  const [matchCounty, setMatchCounty] = React.useState('');
  const [matchStage, setMatchStage] = React.useState('');
  const [onlySeekingFunding, setOnlySeekingFunding] = React.useState(false);
  const [matchBusy, setMatchBusy] = React.useState(false);
  const [matchResult, setMatchResult] = React.useState<InvestorMatchResponse | null>(null);

  // Comparison state
  const [selectedCompareIds, setSelectedCompareIds] = React.useState<string[]>([]);
  const [compareBusy, setCompareBusy] = React.useState(false);
  const [compareResult, setCompareResult] = React.useState<InvestorCompareResponse | null>(null);

  // Due Diligence Q&A state
  const [ddBusinessId, setDdBusinessId] = React.useState('');
  const [ddQuestion, setDdQuestion] = React.useState('');
  const [ddBusy, setDdBusy] = React.useState(false);
  const [ddResult, setDdResult] = React.useState<InvestorDueDiligenceResponse | null>(null);

  // Connection recommendations state
  const [connBusy, setConnBusy] = React.useState(false);
  const [connResult, setConnResult] = React.useState<InvestorConnectionsAiResponse | null>(null);

  React.useEffect(() => {
    if (discoverableList.length > 0 && !ddBusinessId) {
      setDdBusinessId(discoverableList[0]!.id);
    }
    if (discoverableList.length >= 2 && selectedCompareIds.length === 0) {
      setSelectedCompareIds(discoverableList.slice(0, 2).map((b) => b.id));
    }
  }, [discoverableList, ddBusinessId, selectedCompareIds.length]);

  const handleRunMatch = async (e?: React.FormEvent): Promise<void> => {
    e?.preventDefault();
    setMatchBusy(true);
    try {
      const res = await apiRequest<InvestorMatchResponse>('/investor/intelligence/match', {
        method: 'POST',
        body: JSON.stringify({
          sectorId: matchSectorId || undefined,
          county: matchCounty || undefined,
          stage: matchStage || undefined,
          onlySeekingFunding: onlySeekingFunding || undefined,
        }),
      });
      setMatchResult(res);
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Matching failed',
        description: err instanceof ApiError ? err.message : 'Could not run investor matching.',
      });
    } finally {
      setMatchBusy(false);
    }
  };

  const toggleCompareId = (id: string): void => {
    setSelectedCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) {
        notify({ variant: 'info', title: 'Maximum 4 enterprises can be compared at once.' });
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleRunCompare = async (): Promise<void> => {
    if (selectedCompareIds.length < 2) {
      notify({ variant: 'info', title: 'Select at least 2 enterprises to compare.' });
      return;
    }
    setCompareBusy(true);
    try {
      const res = await apiRequest<InvestorCompareResponse>('/investor/intelligence/compare', {
        method: 'POST',
        body: JSON.stringify({ businessIds: selectedCompareIds }),
      });
      setCompareResult(res);
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Comparison failed',
        description: err instanceof ApiError ? err.message : 'Unable to compare businesses.',
      });
    } finally {
      setCompareBusy(false);
    }
  };

  const handleAskDueDiligence = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!ddBusinessId || ddQuestion.trim().length < 5) {
      notify({
        variant: 'info',
        title: 'Provide a business and a question (min 5 characters).',
      });
      return;
    }
    setDdBusy(true);
    try {
      const res = await apiRequest<InvestorDueDiligenceResponse>(
        '/investor/intelligence/due-diligence',
        {
          method: 'POST',
          body: JSON.stringify({ businessId: ddBusinessId, question: ddQuestion.trim() }),
        },
      );
      setDdResult(res);
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Due diligence query failed',
        description: err instanceof ApiError ? err.message : 'Unable to analyse permitted data.',
      });
    } finally {
      setDdBusy(false);
    }
  };

  const handleLoadConnections = async (): Promise<void> => {
    setConnBusy(true);
    try {
      const res = await apiRequest<InvestorConnectionsAiResponse>(
        '/investor/intelligence/connections',
        { method: 'POST', body: '{}' },
      );
      setConnResult(res);
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Failed to generate recommendations',
        description: err instanceof ApiError ? err.message : 'Could not recommend connections.',
      });
    } finally {
      setConnBusy(false);
    }
  };

  const tabs: Array<{
    id: InvestorTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'match', label: 'Opportunity Matching', icon: Compass },
    { id: 'compare', label: 'Business Comparison', icon: GitCompare },
    { id: 'diligence', label: 'Due Diligence Assistant', icon: MessageSquare },
    { id: 'connections', label: 'Connection Recommendations', icon: Handshake },
  ];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">
            Investor AI Intelligence
          </h1>
          <p className="mt-1 text-sm text-coastal-muted">
            Consent-driven opportunity matching, permitted comparisons, due-diligence Q&A, and
            partnership discovery across opted-in Blue Economy enterprises.
          </p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <ShieldAlert className="mr-1.5 inline h-4 w-4 text-amber-600" />
          Evaluates ONLY enterprises with explicit DISCOVERABLE visibility or active DataShareGrants.
          Never generates credit ratings, investment recommendations, or return guarantees.
        </div>

        <div className="flex flex-wrap gap-2 rounded-xl border border-coastal-border bg-white p-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-navy-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === 'match' ? (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Mandate & Opportunity Matching</CardTitle>
                <CardDescription>
                  Matches your saved Investor Preferences alongside optional filter overrides.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleRunMatch} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 sm:items-end">
                  <div>
                    <Label htmlFor="m-sec" className="text-xs">Sector Override</Label>
                    <Select id="m-sec" value={matchSectorId} onChange={(e) => setMatchSectorId(e.target.value)}>
                      <option value="">Use Saved Mandate / All</option>
                      {(sectors ?? []).map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="m-cnty" className="text-xs">County</Label>
                    <Select id="m-cnty" value={matchCounty} onChange={(e) => setMatchCounty(e.target.value)}>
                      <option value="">All Counties</option>
                      {KENYA_COASTAL_COUNTIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="m-stg" className="text-xs">Stage</Label>
                    <Select id="m-stg" value={matchStage} onChange={(e) => setMatchStage(e.target.value)}>
                      <option value="">All Stages</option>
                      {BUSINESS_STAGES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </Select>
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-coastal-border px-3 py-2 text-xs">
                    <input
                      type="checkbox"
                      checked={onlySeekingFunding}
                      onChange={(e) => setOnlySeekingFunding(e.target.checked)}
                    />
                    Seeking Funding Only
                  </label>
                  <Button type="submit" variant="teal" disabled={matchBusy}>
                    <Sparkles className="h-4 w-4" />
                    {matchBusy ? 'Matching...' : 'Run AI Matching'}
                  </Button>
                </form>
              </CardContent>
            </Card>

            {matchResult ? (
              <div className="space-y-6">
                <Card>
                  <CardContent className="space-y-2 pt-6 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant={matchResult.status === 'GENERATED' ? 'teal' : 'warning'}>
                        {matchResult.status}
                      </Badge>
                      {!matchResult.hasInvestorPreferences ? (
                        <Link href="/dashboard/investor/preferences" className="text-xs text-ocean-600 hover:underline">
                          Configure Investor Preferences for tighter matching →
                        </Link>
                      ) : null}
                    </div>
                    <p className="text-slate-800">{matchResult.overviewSummary}</p>
                  </CardContent>
                </Card>

                {matchResult.matches.length === 0 ? (
                  <EmptyState title="No discoverable matches" description="Adjust optional filters and retry matching." />
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {matchResult.matches.map((m) => (
                      <Card key={m.businessId}>
                        <CardHeader>
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <CardTitle className="text-base">{m.name}</CardTitle>
                            <Badge variant={m.fitLabel === 'Strong Alignment' ? 'teal' : m.fitLabel === 'Partial Alignment' ? 'ocean' : 'warning'}>
                              {m.fitLabel}
                            </Badge>
                          </div>
                          <CardDescription>
                            {m.sectorName} • {m.county} • {m.stage}
                            {m.isDemoData ? ' • Demo' : ''}
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3 text-xs">
                          <p className="text-sm text-slate-700">{m.explanation}</p>
                          {m.matchedCriteria.length > 0 ? (
                            <ul className="space-y-1 text-teal-800">
                              {m.matchedCriteria.map((c) => (
                                <li key={c}>✓ {c}</li>
                              ))}
                            </ul>
                          ) : null}
                          {m.unmatchedOrUnsharedCriteria.length > 0 ? (
                            <ul className="space-y-1 text-amber-800">
                              {m.unmatchedOrUnsharedCriteria.slice(0, 3).map((g) => (
                                <li key={g}>• {g}</li>
                              ))}
                            </ul>
                          ) : null}
                          <div className="pt-2">
                            <Link href={`/dashboard/investor/businesses/${m.businessId}`}>
                              <Button variant="outline" size="sm">
                                View Permitted Profile <ArrowRight className="h-3.5 w-3.5" />
                              </Button>
                            </Link>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}

                <div className="grid gap-4 md:grid-cols-2">
                  {matchResult.structuredInsights.map((s) => (
                    <StructuredInsightCard key={`${s.title}-${s.insightType}`} insight={s} />
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {tab === 'compare' ? (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Select 2–4 Discoverable Enterprises to Compare</CardTitle>
                <CardDescription>
                  Compares only data categories explicitly permitted per business.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {discoverQuery.isLoading ? (
                  <LoadingState label="Loading discoverable enterprises..." />
                ) : discoverableList.length < 2 ? (
                  <EmptyState
                    title="At least 2 discoverable enterprises needed"
                    description="Check back once more coastal enterprises enable discovery."
                  />
                ) : (
                  <>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {discoverableList.map((b) => {
                        const checked = selectedCompareIds.includes(b.id);
                        return (
                          <label
                            key={b.id}
                            className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-xs transition ${
                              checked
                                ? 'border-ocean-500 bg-ocean-50/60 text-navy-900'
                                : 'border-coastal-border hover:bg-slate-50'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCompareId(b.id)}
                            />
                            <div>
                              <p className="font-semibold">{b.name}</p>
                              <p className="text-coastal-muted">
                                {b.sector.name} • {b.county}
                              </p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                    <Button type="button" variant="primary" disabled={compareBusy} onClick={() => void handleRunCompare()}>
                      <GitCompare className="h-4 w-4" />
                      {compareBusy ? 'Comparing Permitted Data...' : `Compare Selected (${selectedCompareIds.length})`}
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>

            {compareResult ? (
              <div className="space-y-6">
                <Card>
                  <CardContent className="pt-6 text-sm text-slate-800">
                    <Badge variant={compareResult.status === 'GENERATED' ? 'teal' : 'warning'} className="mb-2">
                      {compareResult.status}
                    </Badge>
                    <p>{compareResult.overviewSummary}</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Side-by-Side Comparison Matrix</CardTitle>
                  </CardHeader>
                  <CardContent className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-coastal-border text-coastal-muted">
                        <tr>
                          <th className="py-2 pr-4">Enterprise</th>
                          <th className="py-2 pr-4">Sector & County</th>
                          <th className="py-2 pr-4">Permitted Revenue</th>
                          <th className="py-2 pr-4">Permitted Surplus</th>
                          <th className="py-2 pr-4">Funding Ask</th>
                          <th className="py-2">Missing / Unshared</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-coastal-border">
                        {compareResult.businesses.map((c) => (
                          <tr key={c.businessId}>
                            <td className="py-3 pr-4 font-semibold text-navy-900">
                              <Link href={`/dashboard/investor/businesses/${c.businessId}`} className="hover:underline">
                                {c.name}
                              </Link>
                              <div className="mt-1 text-[11px] font-normal text-coastal-muted">
                                Stage: {c.stage} • {c.verificationStatus}
                              </div>
                            </td>
                            <td className="py-3 pr-4">
                              {c.sectorName}
                              <div className="text-coastal-muted">{c.county}</div>
                            </td>
                            <td className="py-3 pr-4">
                              {c.financialSummary
                                ? formatCurrency(c.financialSummary.totalRevenue, c.financialSummary.currency)
                                : 'Not shared'}
                            </td>
                            <td className="py-3 pr-4 font-semibold text-teal-700">
                              {c.financialSummary
                                ? `${formatCurrency(c.financialSummary.operatingSurplus, c.financialSummary.currency)} (${c.financialSummary.surplusMarginPercent ?? '—'}%)`
                                : 'Not shared'}
                            </td>
                            <td className="py-3 pr-4">
                              {c.fundingNeeds?.seekingFunding
                                ? `${c.fundingNeeds.currency} ${c.fundingNeeds.fundingAmountMin?.toLocaleString() ?? '?'} – ${c.fundingNeeds.fundingAmountMax?.toLocaleString() ?? '?'}`
                                : 'Not shared / No'}
                            </td>
                            <td className="py-3 text-amber-800">
                              {c.missingOrUnsharedFields.slice(0, 2).join('; ') || 'All summaries shared'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>

                <div className="grid gap-4 md:grid-cols-2">
                  {compareResult.structuredInsights.map((s) => (
                    <StructuredInsightCard key={`${s.title}-${s.insightType}`} insight={s} />
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {tab === 'diligence' ? (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Due Diligence Q&A Assistant</CardTitle>
                <CardDescription>
                  Ask questions strictly about permitted data for a discoverable enterprise;
                  distinguishes backend-calculated metrics from owner-declared claims.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAskDueDiligence} className="space-y-4">
                  <div>
                    <Label htmlFor="dd-biz" className="text-xs">Target Enterprise</Label>
                    <Select id="dd-biz" value={ddBusinessId} onChange={(e) => setDdBusinessId(e.target.value)}>
                      {discoverableList.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.county})
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="dd-q" className="text-xs">Due Diligence Question</Label>
                    <Textarea
                      id="dd-q"
                      value={ddQuestion}
                      onChange={(e) => setDdQuestion(e.target.value)}
                      placeholder="What financial metrics are shared, what remains unverified, and what verification questions should I ask first?"
                    />
                  </div>
                  <Button type="submit" variant="primary" disabled={ddBusy || !ddBusinessId}>
                    <MessageSquare className="h-4 w-4" />
                    {ddBusy ? 'Reviewing Permitted Data...' : 'Run Due Diligence Query'}
                  </Button>
                </form>

                {ddResult ? (
                  <div className="mt-6 space-y-4 border-t border-coastal-border pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant={ddResult.status === 'GENERATED' ? 'teal' : 'warning'}>
                        {ddResult.status}
                      </Badge>
                      <span className="text-xs text-coastal-muted">
                        Permitted scopes: {ddResult.permittedScopes.join(', ')}
                      </span>
                    </div>
                    <p className="rounded-lg bg-slate-50 p-4 text-sm text-navy-900">
                      {ddResult.answer}
                    </p>
                    <div className="grid gap-4 text-xs md:grid-cols-3">
                      <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-3">
                        <p className="font-semibold text-teal-900">Verified / Backend Calculated</p>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-teal-950">
                          {ddResult.verifiedPlatformFacts.map((f) => (
                            <li key={f}>{f}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-lg border border-ocean-200 bg-ocean-50/50 p-3">
                        <p className="font-semibold text-navy-900">Owner-Declared Claims</p>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-700">
                          {ddResult.businessDeclaredClaims.map((c) => (
                            <li key={c}>{c}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
                        <p className="font-semibold text-amber-900">Missing / Unshared Evidence</p>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-amber-900">
                          {ddResult.missingOrUnsharedEvidence.map((m) => (
                            <li key={m}>{m}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    <div className="rounded-lg border border-coastal-border p-3 text-xs">
                      <p className="font-semibold text-navy-900">Recommended Verification Questions</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-700">
                        {ddResult.recommendedVerificationQuestions.map((vq) => (
                          <li key={vq}>{vq}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>
        ) : null}

        {tab === 'connections' ? (
          <div className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">Connection & Partnership Recommendations</CardTitle>
                  <CardDescription>
                    Identifies unconnected discoverable enterprises matching partnership interests.
                  </CardDescription>
                </div>
                <Button type="button" variant="teal" disabled={connBusy} onClick={() => void handleLoadConnections()}>
                  <Handshake className="h-4 w-4" />
                  {connBusy ? 'Analysing...' : 'Generate Recommendations'}
                </Button>
              </CardHeader>
              <CardContent>
                {!connResult ? (
                  <p className="text-sm text-coastal-muted">
                    Click Generate Recommendations to discover unconnected coastal enterprises aligned
                    with your mandate.
                  </p>
                ) : (
                  <div className="space-y-4">
                    <p className="text-sm text-slate-800">{connResult.overviewSummary}</p>
                    {connResult.recommendations.length === 0 ? (
                      <EmptyState
                        title="No new unconnected recommendations"
                        description="You already have active or pending connection requests with all eligible enterprises."
                      />
                    ) : (
                      <div className="grid gap-4 md:grid-cols-2">
                        {connResult.recommendations.map((rec) => (
                          <Card key={rec.businessId}>
                            <CardHeader>
                              <CardTitle className="text-base">{rec.name}</CardTitle>
                              <CardDescription>
                                {rec.sectorName} • {rec.county} • {rec.stage}
                              </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-3 text-xs">
                              <ul className="space-y-1 text-teal-800">
                                {rec.alignmentReasons.map((r) => (
                                  <li key={r}>
                                    <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" />
                                    {r}
                                  </li>
                                ))}
                              </ul>
                              <p className="rounded bg-slate-50 p-2 text-slate-600">
                                <strong>Suggested intro:</strong> {rec.suggestedIntroPrompt}
                              </p>
                              <Link href={`/dashboard/investor/businesses/${rec.businessId}`}>
                                <Button variant="primary" size="sm">
                                  Review & Send Connection Request <ArrowRight className="h-3.5 w-3.5" />
                                </Button>
                              </Link>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        ) : null}
      </div>
    </DashboardShell>
  );
}

