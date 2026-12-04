import type {
  BusinessAnalyticsSummary,
  CategoryBreakdownItem,
  MonthlyPerformancePoint,
  RecordType,
} from '@bluehub/shared';

export interface AnalyticsRecordInput {
  recordType: RecordType;
  amount: number;
  currency: string;
  recordDate: Date;
  category: string | null;
}

export interface ComputeAnalyticsParams {
  businessId: string;
  periodStart: string | null;
  periodEnd: string | null;
  profileCompletenessPercent: number;
  records: AnalyticsRecordInput[];
}

function toCents(amount: number): number {
  return Math.round(amount * 100);
}

function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

export function computeBusinessAnalytics(
  params: ComputeAnalyticsParams,
): BusinessAnalyticsSummary {
  const recordCounts: Record<RecordType, number> = {
    SALE: 0,
    EXPENSE: 0,
    OPERATIONAL: 0,
    INVENTORY: 0,
  };

  const currenciesSet = new Set<string>();
  const missingDataNotices: string[] = [];

  let salesCents = 0;
  let expensesCents = 0;

  let latestOperationalDate: number | null = null;
  let latestOperationalValue: number | null = null;
  let latestInventoryDate: number | null = null;
  let latestInventoryValue: number | null = null;

  const monthlyMap = new Map<
    string,
    {
      revenueCents: number;
      expensesCents: number;
      saleCount: number;
      expenseCount: number;
    }
  >();

  const salesByCategoryMap = new Map<string, { totalCents: number; count: number }>();
  const expensesByCategoryMap = new Map<string, { totalCents: number; count: number }>();

  for (const rec of params.records) {
    recordCounts[rec.recordType] += 1;
    currenciesSet.add(rec.currency.toUpperCase());

    const amountCents = toCents(rec.amount);
    const monthKey = rec.recordDate.toISOString().slice(0, 7); // YYYY-MM
    const categoryKey = rec.category?.trim() || 'Uncategorized';

    if (rec.recordType === 'SALE' || rec.recordType === 'EXPENSE') {
      const monthEntry = monthlyMap.get(monthKey) ?? {
        revenueCents: 0,
        expensesCents: 0,
        saleCount: 0,
        expenseCount: 0,
      };

      if (rec.recordType === 'SALE') {
        salesCents += amountCents;
        monthEntry.revenueCents += amountCents;
        monthEntry.saleCount += 1;

        const catEntry = salesByCategoryMap.get(categoryKey) ?? { totalCents: 0, count: 0 };
        catEntry.totalCents += amountCents;
        catEntry.count += 1;
        salesByCategoryMap.set(categoryKey, catEntry);
      } else {
        expensesCents += amountCents;
        monthEntry.expensesCents += amountCents;
        monthEntry.expenseCount += 1;

        const catEntry = expensesByCategoryMap.get(categoryKey) ?? { totalCents: 0, count: 0 };
        catEntry.totalCents += amountCents;
        catEntry.count += 1;
        expensesByCategoryMap.set(categoryKey, catEntry);
      }

      monthlyMap.set(monthKey, monthEntry);
    } else if (rec.recordType === 'OPERATIONAL') {
      const ts = rec.recordDate.getTime();
      if (latestOperationalDate === null || ts >= latestOperationalDate) {
        latestOperationalDate = ts;
        latestOperationalValue = fromCents(amountCents);
      }
    } else if (rec.recordType === 'INVENTORY') {
      const ts = rec.recordDate.getTime();
      if (latestInventoryDate === null || ts >= latestInventoryDate) {
        latestInventoryDate = ts;
        latestInventoryValue = fromCents(amountCents);
      }
    }
  }

  const currenciesPresent = Array.from(currenciesSet).sort();
  const hasMixedCurrencies = currenciesPresent.length > 1;
  const primaryCurrency = currenciesPresent[0] ?? 'KES';

  if (hasMixedCurrencies) {
    missingDataNotices.push(
      `Multiple currencies detected (${currenciesPresent.join(', ')}). Aggregated totals are withheld until normalized or filtered.`,
    );
  }
  if (recordCounts.SALE === 0) {
    missingDataNotices.push('No sales records found for the selected period.');
  }
  if (recordCounts.EXPENSE === 0) {
    missingDataNotices.push('No expense records found for the selected period.');
  }
  if (recordCounts.OPERATIONAL === 0) {
    missingDataNotices.push('No operational activity records found.');
  }
  if (params.profileCompletenessPercent < 80) {
    missingDataNotices.push(
      `Business profile completeness is ${params.profileCompletenessPercent}% — complete remaining fields to strengthen readiness.`,
    );
  }

  const canComputeSales = !hasMixedCurrencies && recordCounts.SALE > 0;
  const canComputeExpenses = !hasMixedCurrencies && recordCounts.EXPENSE > 0;
  const hasSufficientFinancialData = canComputeSales && canComputeExpenses;

  const totalRevenue = canComputeSales ? fromCents(salesCents) : null;
  const totalExpenses = canComputeExpenses ? fromCents(expensesCents) : null;

  let operatingSurplus: number | null = null;
  let surplusMarginPercent: number | null = null;

  if (hasSufficientFinancialData && totalRevenue !== null && totalExpenses !== null) {
    const surplusCents = salesCents - expensesCents;
    operatingSurplus = fromCents(surplusCents);
    if (salesCents > 0) {
      surplusMarginPercent = Math.round((surplusCents / salesCents) * 10000) / 100;
    }
  }

  const monthlyTrends: MonthlyPerformancePoint[] = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, m]) => {
      const canMonthSurplus = !hasMixedCurrencies && m.saleCount > 0 && m.expenseCount > 0;
      return {
        month,
        revenue: hasMixedCurrencies ? 0 : fromCents(m.revenueCents),
        expenses: hasMixedCurrencies ? 0 : fromCents(m.expensesCents),
        operatingSurplus: canMonthSurplus ? fromCents(m.revenueCents - m.expensesCents) : null,
        saleCount: m.saleCount,
        expenseCount: m.expenseCount,
      };
    });

  const toBreakdown = (
    source: Map<string, { totalCents: number; count: number }>,
  ): CategoryBreakdownItem[] => {
    if (hasMixedCurrencies) {
      return [];
    }
    return Array.from(source.entries())
      .map(([category, v]) => ({
        category,
        total: fromCents(v.totalCents),
        count: v.count,
      }))
      .sort((a, b) => b.total - a.total);
  };

  const monthsWithSales = Array.from(monthlyMap.values()).filter((m) => m.saleCount > 0).length;
  const monthsWithExpenses = Array.from(monthlyMap.values()).filter(
    (m) => m.expenseCount > 0,
  ).length;

  return {
    businessId: params.businessId,
    currency: primaryCurrency,
    periodStart: params.periodStart,
    periodEnd: params.periodEnd,
    recordCounts,
    totalRecords: params.records.length,
    hasSufficientFinancialData,
    hasMixedCurrencies,
    currenciesPresent,
    totalRevenue,
    totalExpenses,
    operatingSurplus,
    surplusMarginPercent,
    monthlyTrends,
    revenueByCategory: toBreakdown(salesByCategoryMap),
    expensesByCategory: toBreakdown(expensesByCategoryMap),
    operationalIndicators: {
      operationalRecordCount: recordCounts.OPERATIONAL,
      inventoryRecordCount: recordCounts.INVENTORY,
      latestOperationalValue,
      latestInventoryValue,
    },
    dataQuality: {
      profileCompletenessPercent: params.profileCompletenessPercent,
      monthsWithSales,
      monthsWithExpenses,
      missingDataNotices,
    },
  };
}

