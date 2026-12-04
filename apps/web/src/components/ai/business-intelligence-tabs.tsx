'use client';

import * as React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Lightbulb,
  MessageSquare,
  ShieldAlert,
  Sliders,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import Link from 'next/link';
import { StructuredInsightCard } from '@/components/ai/structured-insight-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Select, Textarea } from '@/components/ui/form-controls';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest } from '@/lib/api-client';
import type { AiInsightItem } from '@/lib/queries/business';
import type { BusinessAskAiResult, ScenarioResult } from '@/lib/queries/intelligence';
import { formatCurrency } from '@/lib/utils';

type BusinessTabId = 'performance' | 'recommendations' | 'forecasts' | 'readiness' | 'ask';

const ASK_EXAMPLES = [
  'Why did my expenses change and which cost category should I review?',
  'What trends appear in my recent monthly sales and operating margin?',
  'What information should I prepare before approaching coastal investors?',
  'What operational or financial gaps should I investigate next?',
];

function priorityVariant(p: 'HIGH' | 'MEDIUM' | 'LOW'): 'danger' | 'warning' | 'ocean' {
  if (p === 'HIGH') return 'danger';
  if (p === 'MEDIUM') return 'warning';
  return 'ocean';
}

export function BusinessIntelligenceWorkspace({
  businessId,
  activeItem,
}: {
  businessId: string;
  activeItem: AiInsightItem;
}): React.ReactElement {
  const { notify } = useToast();
  const [tab, setTab] = React.useState<BusinessTabId>('performance');

  // What-If Scenario state
  const [revPct, setRevPct] = React.useState('15');
  const [expPct, setExpPct] = React.useState('-5');
  const [horizonMonths, setHorizonMonths] = React.useState('3');
  const [scenarioBusy, setScenarioBusy] = React.useState(false);
  const [scenarioResult, setScenarioResult] = React.useState<ScenarioResult | null>(null);

  // Ask BlueHub AI state
  const [question, setQuestion] = React.useState('');
  const [askingBusy, setAskingBusy] = React.useState(false);
  const [qaResult, setQaResult] = React.useState<BusinessAskAiResult | null>(null);

  const intel = activeItem.deterministicIntelligence;
  const currency = activeItem.metricsSnapshot.currency;

  const handleRunScenario = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setScenarioBusy(true);
    try {
      const res = await apiRequest<ScenarioResult>(`/businesses/${businessId}/ai/scenarios`, {
        method: 'POST',
        body: JSON.stringify({
          revenueChangePercent: Number(revPct),
          expenseChangePercent: Number(expPct),
          horizonMonths: Number(horizonMonths),
        }),
      });
      setScenarioResult(res);
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Scenario failed',
        description: err instanceof ApiError ? err.message : 'Could not compute scenario.',
      });
    } finally {
      setScenarioBusy(false);
    }
  };

  const handleAskQuestion = async (promptText?: string): Promise<void> => {
    const q = (promptText ?? question).trim();
    if (q.length < 5) {
      notify({
        variant: 'info',
        title: 'Question too short',
        description: 'Enter at least 5 characters to ask BlueHub AI.',
      });
      return;
    }
    if (promptText) setQuestion(promptText);
    setAskingBusy(true);
    try {
      const res = await apiRequest<BusinessAskAiResult>(`/businesses/${businessId}/ai/ask`, {
        method: 'POST',
        body: JSON.stringify({
          question: q,
          startDate: activeItem.periodStart ?? undefined,
          endDate: activeItem.periodEnd ?? undefined,
        }),
      });
      setQaResult(res);
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Assistant unavailable',
        description: err instanceof ApiError ? err.message : 'Unable to answer question right now.',
      });
    } finally {
      setAskingBusy(false);
    }
  };

  const tabs: Array<{
    id: BusinessTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'performance', label: 'Performance Analysis', icon: BarChart3 },
    { id: 'recommendations', label: 'Recommended Actions', icon: Lightbulb },
    { id: 'forecasts', label: 'Forecasts & Scenarios', icon: TrendingUp },
    { id: 'readiness', label: 'Investment Readiness', icon: ClipboardCheck },
    { id: 'ask', label: 'Ask BlueHub AI', icon: MessageSquare },
  ];

  return (
    <div className="space-y-6">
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

      {tab === 'performance' ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Deterministic Financial Snapshot & Month-over-Month Shifts
              </CardTitle>
              <CardDescription>
                Period: {activeItem.periodStart ?? 'All'} to {activeItem.periodEnd ?? 'Latest'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm leading-relaxed text-slate-800">
                {activeItem.insights.executiveSummary}
              </p>

              <div className="grid gap-3 border-t border-coastal-border pt-4 sm:grid-cols-4">
                <div>
                  <p className="text-xs uppercase text-coastal-muted">Total Revenue</p>
                  <p className="font-bold text-navy-900">
                    {formatCurrency(activeItem.metricsSnapshot.totalRevenue, currency)}
                  </p>
                  {intel.revenueChangePercent !== null ? (
                    <p className="text-xs text-slate-600">
                      MoM: {intel.revenueChangePercent >= 0 ? '+' : ''}
                      {intel.revenueChangePercent}%
                    </p>
                  ) : null}
                </div>
                <div>
                  <p className="text-xs uppercase text-coastal-muted">Total Expenses</p>
                  <p className="font-bold text-navy-900">
                    {formatCurrency(activeItem.metricsSnapshot.totalExpenses, currency)}
                  </p>
                  {intel.expenseChangePercent !== null ? (
                    <p className="text-xs text-slate-600">
                      MoM: {intel.expenseChangePercent >= 0 ? '+' : ''}
                      {intel.expenseChangePercent}%
                    </p>
                  ) : null}
                </div>
                <div>
                  <p className="text-xs uppercase text-coastal-muted">Operating Surplus</p>
                  <p className="font-bold text-teal-600">
                    {formatCurrency(activeItem.metricsSnapshot.operatingSurplus, currency)}
                  </p>
                  {activeItem.metricsSnapshot.surplusMarginPercent !== null ? (
                    <p className="text-xs text-slate-600">
                      Margin: {activeItem.metricsSnapshot.surplusMarginPercent}%
                    </p>
                  ) : null}
                </div>
                <div>
                  <p className="text-xs uppercase text-coastal-muted">Latest Margin Shift</p>
                  <p className="font-bold text-navy-900">
                    {intel.marginChangePoints !== null
                      ? `${intel.marginChangePoints >= 0 ? '+' : ''}${intel.marginChangePoints} pts`
                      : 'Insufficient MoM'}
                  </p>
                  <p className="text-xs text-coastal-muted">
                    {intel.latestMonth ? `Latest: ${intel.latestMonth}` : 'No monthly series'}
                  </p>
                </div>
              </div>

              {intel.topExpenseCategories.length > 0 ? (
                <div className="border-t border-coastal-border pt-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-navy-900">
                    Major Expense Categories (Share of Costs)
                  </p>
                  <div className="space-y-2">
                    {intel.topExpenseCategories.slice(0, 4).map((cat) => (
                      <div key={cat.category} className="space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="font-medium text-slate-800">{cat.category}</span>
                          <span className="text-coastal-muted">
                            {formatCurrency(cat.total, currency)} ({cat.sharePercent}%)
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-ocean-600"
                            style={{ width: `${Math.min(100, cat.sharePercent)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {(activeItem.insights.structuredInsights ?? []).length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {(activeItem.insights.structuredInsights ?? []).map((card) => (
                <StructuredInsightCard key={`${card.title}-${card.insightType}`} insight={card} />
              ))}
            </div>
          ) : null}

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Recorded Facts (Backend Verified)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-slate-700">
                {activeItem.insights.recordedFactHighlights.map((f) => (
                  <p key={f}>• {f}</p>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">AI Observations & Data Gaps</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-slate-700">
                {activeItem.insights.aiObservations.map((o) => (
                  <p key={o}>• {o}</p>
                ))}
                {activeItem.insights.missingDataAndUncertainty.map((m) => (
                  <p key={m} className="text-amber-800">
                    ! {m}
                  </p>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {tab === 'recommendations' ? (
        <div className="space-y-4">
          {(activeItem.insights.prioritizedRecommendations ?? []).length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-sm text-coastal-muted">
                No prioritized recommendations recorded in this older snapshot. Click Generate AI
                Insights above to build prioritized actions from current records.
              </CardContent>
            </Card>
          ) : (
            (activeItem.insights.prioritizedRecommendations ?? []).map((rec) => (
              <Card key={rec.title}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-base">{rec.title}</CardTitle>
                    <Badge variant={priorityVariant(rec.priority)}>
                      {rec.priority} PRIORITY
                    </Badge>
                  </div>
                  <CardDescription>{rec.observedIssueOrOpportunity}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-xs font-semibold uppercase text-coastal-muted">
                        Why It Matters
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-700">
                        {rec.whyItMatters}
                      </p>
                    </div>
                    <div className="rounded-lg bg-teal-50/70 p-3">
                      <p className="text-xs font-semibold uppercase text-teal-900">
                        Suggested Next Step
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-teal-950">
                        {rec.suggestedAction}
                      </p>
                    </div>
                  </div>
                  {rec.supportingData.length > 0 ? (
                    <div className="text-xs text-slate-700">
                      <span className="font-semibold text-navy-900">Supporting Data: </span>
                      {rec.supportingData.join(' • ')}
                    </div>
                  ) : null}
                  <p className="text-xs text-amber-800">
                    <strong>Assumptions & Missing Info:</strong> {rec.assumptionsAndGaps}
                  </p>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      ) : null}

      {tab === 'forecasts' ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">Deterministic Trend Forecast</CardTitle>
                <Badge variant={intel.forecast.available ? 'teal' : 'warning'}>
                  {intel.forecast.available ? `${intel.forecast.basedOnMonths}-Month Trend` : 'Insufficient History'}
                </Badge>
              </div>
              <CardDescription>{intel.forecast.method}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              {!intel.forecast.available ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                  <p className="font-semibold">Forecast Withheld — More History Needed</p>
                  <p className="mt-1">{intel.forecast.insufficientReason}</p>
                </div>
              ) : (
                <>
                  <div className="grid gap-3 sm:grid-cols-4">
                    <div className="rounded-lg border border-coastal-border p-3">
                      <p className="text-xs text-coastal-muted">Next Month Est. Revenue</p>
                      <p className="font-bold text-navy-900">
                        {formatCurrency(intel.forecast.nextMonthProjectedRevenue, currency)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-coastal-border p-3">
                      <p className="text-xs text-coastal-muted">Next Month Est. Expenses</p>
                      <p className="font-bold text-navy-900">
                        {formatCurrency(intel.forecast.nextMonthProjectedExpenses, currency)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-coastal-border p-3">
                      <p className="text-xs text-coastal-muted">Est. Operating Surplus</p>
                      <p className="font-bold text-teal-600">
                        {formatCurrency(intel.forecast.nextMonthProjectedSurplus, currency)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-coastal-border p-3">
                      <p className="text-xs text-coastal-muted">Uncertainty Band</p>
                      <p className="font-semibold text-navy-900">
                        {formatCurrency(intel.forecast.revenueLowEstimate, currency)} –{' '}
                        {formatCurrency(intel.forecast.revenueHighEstimate, currency)}
                      </p>
                    </div>
                  </div>
                  {activeItem.insights.forecastInterpretation ? (
                    <p className="text-sm text-slate-700">
                      {activeItem.insights.forecastInterpretation}
                    </p>
                  ) : null}
                </>
              )}

              <div className="grid gap-4 border-t border-coastal-border pt-3 text-xs md:grid-cols-2">
                <div>
                  <p className="font-semibold text-navy-900">Forecast Assumptions</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-600">
                    {intel.forecast.assumptions.length > 0 ? (
                      intel.forecast.assumptions.map((a) => <li key={a}>{a}</li>)
                    ) : (
                      <li>No projection assumptions generated until 3+ sales months exist.</li>
                    )}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-navy-900">Uncertainty & Limitations</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-amber-800">
                    {intel.forecast.limitations.map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sliders className="h-4 w-4 text-ocean-600" />
                What-If Scenario Explorer
              </CardTitle>
              <CardDescription>
                Simulate revenue and operating cost shifts against your recent monthly baseline.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleRunScenario} className="grid gap-3 sm:grid-cols-4 sm:items-end">
                <div>
                  <Label htmlFor="sc-rev" className="text-xs">
                    Revenue Change (%)
                  </Label>
                  <Input
                    id="sc-rev"
                    type="number"
                    min={-50}
                    max={100}
                    value={revPct}
                    onChange={(e) => setRevPct(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="sc-exp" className="text-xs">
                    Expense Change (%)
                  </Label>
                  <Input
                    id="sc-exp"
                    type="number"
                    min={-50}
                    max={100}
                    value={expPct}
                    onChange={(e) => setExpPct(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="sc-horizon" className="text-xs">
                    Horizon (Months)
                  </Label>
                  <Select
                    id="sc-horizon"
                    value={horizonMonths}
                    onChange={(e) => setHorizonMonths(e.target.value)}
                  >
                    {[1, 2, 3, 4, 5, 6].map((m) => (
                      <option key={m} value={m}>
                        {m} month{m > 1 ? 's' : ''}
                      </option>
                    ))}
                  </Select>
                </div>
                <Button type="submit" variant="primary" disabled={scenarioBusy}>
                  {scenarioBusy ? 'Simulating...' : 'Run Scenario'}
                </Button>
              </form>

              {scenarioResult ? (
                <div className="space-y-4 border-t border-coastal-border pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant={scenarioResult.status === 'GENERATED' ? 'teal' : 'warning'}>
                      {scenarioResult.status}
                    </Badge>
                    <span className="text-xs text-coastal-muted">
                      Horizon: {scenarioResult.horizonMonths} month(s)
                    </span>
                  </div>
                  {scenarioResult.available ? (
                    <div className="grid gap-3 sm:grid-cols-3 text-sm">
                      <div className="rounded-lg bg-slate-50 p-3">
                        <p className="text-xs text-coastal-muted">Baseline Monthly Surplus</p>
                        <p className="font-bold text-navy-900">
                          {formatCurrency(
                            scenarioResult.baselineMonthlySurplus,
                            scenarioResult.currency,
                          )}
                        </p>
                      </div>
                      <div className="rounded-lg bg-ocean-50 p-3">
                        <p className="text-xs text-coastal-muted">Scenario Monthly Surplus</p>
                        <p className="font-bold text-ocean-700">
                          {formatCurrency(
                            scenarioResult.scenarioMonthlySurplus,
                            scenarioResult.currency,
                          )}
                        </p>
                      </div>
                      <div className="rounded-lg bg-teal-50 p-3">
                        <p className="text-xs text-coastal-muted">
                          {scenarioResult.horizonMonths}-Mo Projected Surplus
                        </p>
                        <p className="font-bold text-teal-700">
                          {formatCurrency(
                            scenarioResult.projectedHorizonSurplus,
                            scenarioResult.currency,
                          )}
                        </p>
                      </div>
                    </div>
                  ) : null}
                  <p className="text-sm text-slate-700">{scenarioResult.aiCommentary}</p>
                  <StructuredInsightCard insight={scenarioResult.structuredInsight} />
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {tab === 'readiness' ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">Investment-Readiness Diagnostic</CardTitle>
                <Badge variant={intel.readiness.completenessPercent >= 80 ? 'teal' : 'warning'}>
                  Completeness: {intel.readiness.completenessPercent}%
                </Badge>
              </div>
              <CardDescription>
                Identifies missing records, profile attributes, and documentation gaps before investor
                outreach.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="rounded-lg border border-red-200 bg-red-50/70 p-3 text-xs text-red-900">
                <ShieldAlert className="mr-1.5 inline h-4 w-4 text-red-600" />
                This completeness diagnostic is NOT a credit rating, loan approval, or guarantee of
                investor funding.
              </div>

              {activeItem.insights.readinessGuidance ? (
                <p className="text-slate-700">{activeItem.insights.readinessGuidance}</p>
              ) : null}

              <div className="grid gap-4 md:grid-cols-3 text-xs">
                <div className="rounded-lg border border-coastal-border p-3">
                  <p className="font-semibold text-navy-900">Missing Financial Records</p>
                  <ul className="mt-2 space-y-1 text-slate-700">
                    {intel.readiness.missingFinancialItems.length > 0 ? (
                      intel.readiness.missingFinancialItems.map((i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                          <span>{i}</span>
                        </li>
                      ))
                    ) : (
                      <li className="flex items-center gap-1.5 text-teal-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Minimum track record present
                      </li>
                    )}
                  </ul>
                </div>

                <div className="rounded-lg border border-coastal-border p-3">
                  <p className="font-semibold text-navy-900">Missing Profile Fields</p>
                  <ul className="mt-2 space-y-1 text-slate-700">
                    {intel.readiness.missingProfileItems.length > 0 ? (
                      intel.readiness.missingProfileItems.map((i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                          <span>{i}</span>
                        </li>
                      ))
                    ) : (
                      <li className="flex items-center gap-1.5 text-teal-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Core & sector fields populated
                      </li>
                    )}
                  </ul>
                </div>

                <div className="rounded-lg border border-coastal-border p-3">
                  <p className="font-semibold text-navy-900">Operational Information Gaps</p>
                  <ul className="mt-2 space-y-1 text-slate-700">
                    {intel.readiness.missingOperationalItems.length > 0 ? (
                      intel.readiness.missingOperationalItems.map((i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                          <span>{i}</span>
                        </li>
                      ))
                    ) : (
                      <li className="flex items-center gap-1.5 text-teal-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Operational baseline logged
                      </li>
                    )}
                  </ul>
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-navy-900">
                  Investor Discussion Document Checklist
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                  {intel.readiness.documentPreparationChecklist.map((doc) => (
                    <li key={doc}>{doc}</li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap gap-2">
                <Link href="/dashboard/business/profile">
                  <Button variant="outline" size="sm">
                    Complete Business Profile <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
                <Link href="/dashboard/business/reports">
                  <Button variant="teal" size="sm">
                    Open Readiness Reports & PDF <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {tab === 'ask' ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-ocean-600" />
                Ask BlueHub AI About Your Enterprise
              </CardTitle>
              <CardDescription>
                Grounded strictly in your authorized single-business records and deterministic
                indicators.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {ASK_EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    disabled={askingBusy}
                    onClick={() => void handleAskQuestion(ex)}
                    className="rounded-full border border-coastal-border bg-slate-50 px-3 py-1 text-xs text-slate-700 hover:border-ocean-400 hover:bg-ocean-50"
                  >
                    {ex}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleAskQuestion();
                }}
                className="space-y-3"
              >
                <Label htmlFor="ask-q" className="text-xs">
                  Your Question
                </Label>
                <Textarea
                  id="ask-q"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Ask why expenses changed, what to prepare for investors, or which metrics to review next..."
                />
                <Button type="submit" variant="primary" disabled={askingBusy}>
                  <MessageSquare className="h-4 w-4" />
                  {askingBusy ? 'Analysing Authorized Data...' : 'Ask BlueHub AI'}
                </Button>
              </form>

              {qaResult ? (
                <div className="space-y-4 border-t border-coastal-border pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant={qaResult.status === 'GENERATED' ? 'teal' : 'warning'}>
                        {qaResult.status}
                      </Badge>
                      <Badge variant="ocean">Confidence: {qaResult.confidence}</Badge>
                    </div>
                    {qaResult.unavailableReason ? (
                      <span className="text-xs text-amber-800">{qaResult.unavailableReason}</span>
                    ) : null}
                  </div>
                  <p className="rounded-lg bg-slate-50 p-4 text-sm leading-relaxed text-navy-900">
                    {qaResult.answer}
                  </p>
                  <div className="grid gap-4 text-xs md:grid-cols-2">
                    <div>
                      <p className="font-semibold text-navy-900">Evidence Used</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-700">
                        {qaResult.evidenceUsed.map((e) => (
                          <li key={e}>{e}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold text-amber-900">Data Gaps & Limits</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-amber-800">
                        {qaResult.dataGapsAndLimits.length > 0 ? (
                          qaResult.dataGapsAndLimits.map((g) => <li key={g}>{g}</li>)
                        ) : (
                          <li>No major gaps identified for this query.</li>
                        )}
                      </ul>
                    </div>
                  </div>
                  {qaResult.suggestedNextQuestions.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {qaResult.suggestedNextQuestions.map((sq) => (
                        <button
                          key={sq}
                          type="button"
                          onClick={() => void handleAskQuestion(sq)}
                          className="rounded-lg border border-ocean-200 bg-ocean-50/50 px-2.5 py-1 text-xs text-ocean-700 hover:bg-ocean-100"
                        >
                          Follow up: {sq}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}

