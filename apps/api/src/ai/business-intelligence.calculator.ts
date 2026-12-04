import type {
  DeterministicBusinessIntelligence,
  DeterministicCategoryShare,
  DeterministicForecastSummary,
  DeterministicReadinessBreakdown,
} from '@bluehub/shared';
import type { SingleBusinessAiContext } from './context-builder.service';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function pctChange(prev: number, curr: number): number | null {
  if (prev <= 0) return null;
  return round2(((curr - prev) / prev) * 100);
}

/**
 * Computes simple least-squares linear projection y(n) from ordered monthly values.
 * Clamps below zero for revenue/expense series.
 */
function linearProjectNext(values: number[]): { next: number; bandPercent: number } {
  const n = values.length;
  const meanX = (n - 1) / 2;
  const meanY = values.reduce((acc, v) => acc + v, 0) / n;

  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const dx = i - meanX;
    num += dx * (values[i]! - meanY);
    den += dx * dx;
  }

  const slope = den > 0 ? num / den : 0;
  const intercept = meanY - slope * meanX;
  const nextRaw = Math.max(0, round2(intercept + slope * n));

  const residuals = values.map((v, i) => Math.abs(v - (intercept + slope * i)));
  const avgResidual = residuals.reduce((a, b) => a + b, 0) / n;
  const rawBand = meanY > 0 ? Math.max(10, Math.min(35, round2((avgResidual / meanY) * 100))) : 15;

  return { next: nextRaw, bandPercent: rawBand };
}

function toCategoryShares(
  items: Array<{ category: string; total: number; count: number }>,
  denominator: number | null,
): DeterministicCategoryShare[] {
  return items.slice(0, 6).map((item) => ({
    category: item.category,
    total: round2(item.total),
    count: item.count,
    sharePercent:
      denominator && denominator > 0 ? round2((item.total / denominator) * 100) : 0,
  }));
}

export function computeBusinessIntelligence(
  ctx: SingleBusinessAiContext,
): DeterministicBusinessIntelligence {
  const { analytics, completeness, business } = ctx;
  const trends = analytics.monthlyTrends;
  const latest = trends.length >= 1 ? trends[trends.length - 1]! : null;
  const previous = trends.length >= 2 ? trends[trends.length - 2]! : null;

  const canComputeFinancials = !analytics.hasMixedCurrencies;
  const revenueChangePercent =
    canComputeFinancials && latest && previous
      ? pctChange(previous.revenue, latest.revenue)
      : null;
  const expenseChangePercent =
    canComputeFinancials && latest && previous
      ? pctChange(previous.expenses, latest.expenses)
      : null;

  const latestMargin =
    canComputeFinancials && latest && latest.revenue > 0 && latest.operatingSurplus !== null
      ? round2((latest.operatingSurplus / latest.revenue) * 100)
      : null;
  const prevMargin =
    canComputeFinancials && previous && previous.revenue > 0 && previous.operatingSurplus !== null
      ? round2((previous.operatingSurplus / previous.revenue) * 100)
      : null;
  const marginChangePoints =
    latestMargin !== null && prevMargin !== null ? round2(latestMargin - prevMargin) : null;

  const topRevenueCategories = canComputeFinancials
    ? toCategoryShares(analytics.revenueByCategory, analytics.totalRevenue)
    : [];
  const topExpenseCategories = canComputeFinancials
    ? toCategoryShares(analytics.expensesByCategory, analytics.totalExpenses)
    : [];

  const unusualActivityAlerts: string[] = [];
  if (analytics.hasMixedCurrencies) {
    unusualActivityAlerts.push(
      `Mixed currencies (${analytics.currenciesPresent.join(', ')}) present; normalized trend comparisons are withheld.`,
    );
  } else {
    const deficitMonths = trends.filter(
      (m) => m.operatingSurplus !== null && m.operatingSurplus < 0,
    );
    if (deficitMonths.length > 0) {
      unusualActivityAlerts.push(
        `Expenses exceeded revenue in ${deficitMonths.length} month(s): ${deficitMonths.map((m) => m.month).join(', ')}.`,
      );
    }
    if (revenueChangePercent !== null && Math.abs(revenueChangePercent) >= 30) {
      unusualActivityAlerts.push(
        `Notable month-over-month revenue shift of ${revenueChangePercent > 0 ? '+' : ''}${revenueChangePercent}% from ${previous!.month} to ${latest!.month}.`,
      );
    }
    if (expenseChangePercent !== null && expenseChangePercent >= 25) {
      unusualActivityAlerts.push(
        `Operating expense spike of +${expenseChangePercent}% from ${previous!.month} to ${latest!.month}.`,
      );
    }
  }

  let forecast: DeterministicForecastSummary;
  if (analytics.hasMixedCurrencies) {
    forecast = {
      available: false,
      insufficientReason:
        'Cannot compute single-currency trend forecast while records use multiple currencies.',
      method: 'Linear trend extrapolation',
      basedOnMonths: 0,
      currency: analytics.currency,
      nextMonthProjectedRevenue: null,
      nextMonthProjectedExpenses: null,
      nextMonthProjectedSurplus: null,
      revenueLowEstimate: null,
      revenueHighEstimate: null,
      assumptions: [],
      limitations: ['Mixed-currency ledger prevents baseline aggregation.'],
    };
  } else if (trends.length < 3 || analytics.dataQuality.monthsWithSales < 3) {
    forecast = {
      available: false,
      insufficientReason: `At least 3 monthly periods with recorded revenue are required for a trend forecast (currently ${analytics.dataQuality.monthsWithSales} sales month(s)).`,
      method: 'Linear trend extrapolation',
      basedOnMonths: trends.length,
      currency: analytics.currency,
      nextMonthProjectedRevenue: null,
      nextMonthProjectedExpenses: null,
      nextMonthProjectedSurplus: null,
      revenueLowEstimate: null,
      revenueHighEstimate: null,
      assumptions: [],
      limitations: [
        'Short operating history makes statistical extrapolation unreliable.',
        'Record at least 3 continuous monthly sales and expense cycles to unlock projections.',
      ],
    };
  } else {
    const revSeries = trends.map((t) => t.revenue);
    const expSeries = trends.map((t) => t.expenses);
    const revProj = linearProjectNext(revSeries);
    const expProj = linearProjectNext(expSeries);
    const surplusProj = round2(revProj.next - expProj.next);
    const lowRev = round2(revProj.next * (1 - revProj.bandPercent / 100));
    const highRev = round2(revProj.next * (1 + revProj.bandPercent / 100));

    forecast = {
      available: true,
      insufficientReason: null,
      method: 'Deterministic linear least-squares trend across recorded monthly periods',
      basedOnMonths: trends.length,
      currency: analytics.currency,
      nextMonthProjectedRevenue: revProj.next,
      nextMonthProjectedExpenses: expProj.next,
      nextMonthProjectedSurplus: surplusProj,
      revenueLowEstimate: lowRev,
      revenueHighEstimate: highRev,
      assumptions: [
        `Assumes near-term trajectory continues the ${trends.length}-month trend observed from ${trends[0]!.month} to ${trends[trends.length - 1]!.month}.`,
        'Assumes consistent pricing, currency (KES), and operating cost structure.',
      ],
      limitations: [
        `Historical variance band is ±${revProj.bandPercent}% around trend.`,
        'Does not model coastal weather seasonality, fuel shocks, or unrecorded cash obligations.',
      ],
    };
  }

  const missingFinancialItems: string[] = [];
  if (analytics.recordCounts.SALE === 0) missingFinancialItems.push('No sales records logged.');
  if (analytics.recordCounts.EXPENSE === 0) missingFinancialItems.push('No expense records logged.');
  if (analytics.dataQuality.monthsWithSales < 3) {
    missingFinancialItems.push(
      `Fewer than 3 months of sales history (${analytics.dataQuality.monthsWithSales} recorded).`,
    );
  }
  if (analytics.recordCounts.INVENTORY === 0) {
    missingFinancialItems.push('No stock/inventory valuation entries logged.');
  }

  const missingProfileItems = [
    ...completeness.missingCoreFields.map((f) => `Core field: ${f}`),
    ...completeness.missingSectorFields.map((f) => `Sector field: ${f}`),
    ...completeness.missingInvestmentFields.map((f) => `Investment field: ${f}`),
  ];

  const missingOperationalItems: string[] = [];
  if (analytics.recordCounts.OPERATIONAL === 0) {
    missingOperationalItems.push('No periodic operational output/throughput records logged.');
  }
  if (!business.operationalCapacity) {
    missingOperationalItems.push('Declared operational capacity is empty.');
  }
  if (business.employeeCount === null) {
    missingOperationalItems.push('Headcount / employee count not specified.');
  }

  const documentPreparationChecklist = [
    'M-Pesa business till or bank statements reconciling recorded monthly revenue entries.',
    topExpenseCategories[0]
      ? `Supplier invoices and receipts backing "${topExpenseCategories[0].category}" expenses.`
      : 'Categorized supplier receipts and operating cost vouchers.',
    'Valid Kenyan county business permit and sector-specific regulatory or safety compliance certificates.',
  ];
  if (business.investmentProfile?.seekingFunding) {
    documentPreparationChecklist.push(
      `Itemized capital allocation budget for stated purpose: ${business.investmentProfile.fundingPurpose ?? 'growth expansion'}.`,
    );
  }

  const readiness: DeterministicReadinessBreakdown = {
    completenessPercent: completeness.scorePercent,
    hasMinimumFinancialTrackRecord:
      !analytics.hasMixedCurrencies &&
      analytics.dataQuality.monthsWithSales >= 3 &&
      analytics.dataQuality.monthsWithExpenses >= 3,
    hasOperationalRecords: analytics.recordCounts.OPERATIONAL > 0,
    missingFinancialItems,
    missingProfileItems,
    missingOperationalItems,
    documentPreparationChecklist,
  };

  return {
    latestMonth: latest?.month ?? null,
    previousMonth: previous?.month ?? null,
    revenueChangePercent,
    expenseChangePercent,
    latestSurplusMarginPercent: latestMargin,
    marginChangePoints,
    topRevenueCategories,
    topExpenseCategories,
    unusualActivityAlerts,
    forecast,
    readiness,
  };
}

export interface ComputedWhatIfScenario {
  available: boolean;
  insufficientReason: string | null;
  currency: string;
  baselineMonthlyRevenue: number | null;
  baselineMonthlyExpenses: number | null;
  baselineMonthlySurplus: number | null;
  scenarioMonthlyRevenue: number | null;
  scenarioMonthlyExpenses: number | null;
  scenarioMonthlySurplus: number | null;
  projectedHorizonSurplus: number | null;
  deltaMonthlySurplus: number | null;
  horizonMonths: number;
  assumptions: string[];
  limitations: string[];
}

export function computeWhatIfScenario(
  ctx: SingleBusinessAiContext,
  params: { revenueChangePercent: number; expenseChangePercent: number; horizonMonths: number },
): ComputedWhatIfScenario {
  const { analytics } = ctx;
  const trends = analytics.monthlyTrends;

  if (analytics.hasMixedCurrencies || trends.length === 0 || !analytics.hasSufficientFinancialData) {
    return {
      available: false,
      insufficientReason: analytics.hasMixedCurrencies
        ? 'Single-currency financial records are required before running scenario simulations.'
        : 'At least one month of recorded sales and expenses is required to establish a scenario baseline.',
      currency: analytics.currency,
      baselineMonthlyRevenue: null,
      baselineMonthlyExpenses: null,
      baselineMonthlySurplus: null,
      scenarioMonthlyRevenue: null,
      scenarioMonthlyExpenses: null,
      scenarioMonthlySurplus: null,
      projectedHorizonSurplus: null,
      deltaMonthlySurplus: null,
      horizonMonths: params.horizonMonths,
      assumptions: [],
      limitations: ['Scenario calculation requires recorded monthly revenue and expense baseline.'],
    };
  }

  const sample = trends.slice(-3);
  const baselineMonthlyRevenue = round2(
    sample.reduce((sum, m) => sum + m.revenue, 0) / sample.length,
  );
  const baselineMonthlyExpenses = round2(
    sample.reduce((sum, m) => sum + m.expenses, 0) / sample.length,
  );
  const baselineMonthlySurplus = round2(baselineMonthlyRevenue - baselineMonthlyExpenses);

  const scenarioMonthlyRevenue = round2(
    Math.max(0, baselineMonthlyRevenue * (1 + params.revenueChangePercent / 100)),
  );
  const scenarioMonthlyExpenses = round2(
    Math.max(0, baselineMonthlyExpenses * (1 + params.expenseChangePercent / 100)),
  );
  const scenarioMonthlySurplus = round2(scenarioMonthlyRevenue - scenarioMonthlyExpenses);
  const deltaMonthlySurplus = round2(scenarioMonthlySurplus - baselineMonthlySurplus);
  const projectedHorizonSurplus = round2(scenarioMonthlySurplus * params.horizonMonths);

  return {
    available: true,
    insufficientReason: null,
    currency: analytics.currency,
    baselineMonthlyRevenue,
    baselineMonthlyExpenses,
    baselineMonthlySurplus,
    scenarioMonthlyRevenue,
    scenarioMonthlyExpenses,
    scenarioMonthlySurplus,
    projectedHorizonSurplus,
    deltaMonthlySurplus,
    horizonMonths: params.horizonMonths,
    assumptions: [
      `Baseline uses average monthly revenue and expenses across the latest ${sample.length} recorded month(s) (${sample.map((s) => s.month).join(', ')}).`,
      `Applies flat ${params.revenueChangePercent >= 0 ? '+' : ''}${params.revenueChangePercent}% revenue shift and ${params.expenseChangePercent >= 0 ? '+' : ''}${params.expenseChangePercent}% expense shift over ${params.horizonMonths} month(s).`,
    ],
    limitations: [
      'Linear sensitivity model; does not capture fixed vs variable cost step-changes or taxes.',
      'Results are exploratory planning simulations, not guaranteed financial projections.',
    ],
  };
}

