import {
  computeBusinessIntelligence,
  computeWhatIfScenario,
} from './business-intelligence.calculator';
import type { SingleBusinessAiContext } from './context-builder.service';

function makeContext(overrides?: Partial<SingleBusinessAiContext>): SingleBusinessAiContext {
  return {
    business: {
      id: 'biz-1',
      name: 'Kilifi Mariculture Demo',
      description: 'Seaweed and oyster enterprise',
      sectorName: 'Fisheries, Aquaculture and Mariculture',
      categoryName: 'Mariculture Businesses',
      county: 'Kilifi',
      town: 'Kilifi',
      stage: 'EARLY',
      yearEstablished: 2022,
      productsServices: ['Dried Seaweed'],
      targetCustomers: 'Exporters',
      operationalCapacity: '5 tonnes/month',
      employeeCount: 12,
      isDemoData: true,
      sectorAttributes: {},
      investmentProfile: null,
    },
    completeness: {
      scorePercent: 75,
      completedCount: 15,
      totalCount: 20,
      missingCoreFields: ['Website'],
      missingSectorFields: [],
      missingInvestmentFields: ['Funding Needs'],
    },
    analytics: {
      businessId: 'biz-1',
      currency: 'KES',
      periodStart: '2026-07-01',
      periodEnd: '2026-10-31',
      recordCounts: { SALE: 4, EXPENSE: 4, OPERATIONAL: 0, INVENTORY: 0 },
      totalRecords: 8,
      hasSufficientFinancialData: true,
      hasMixedCurrencies: false,
      currenciesPresent: ['KES'],
      totalRevenue: 2000000,
      totalExpenses: 1200000,
      operatingSurplus: 800000,
      surplusMarginPercent: 40,
      monthlyTrends: [
        { month: '2026-07', revenue: 400000, expenses: 250000, operatingSurplus: 150000, saleCount: 1, expenseCount: 1 },
        { month: '2026-08', revenue: 450000, expenses: 280000, operatingSurplus: 170000, saleCount: 1, expenseCount: 1 },
        { month: '2026-09', revenue: 500000, expenses: 300000, operatingSurplus: 200000, saleCount: 1, expenseCount: 1 },
        { month: '2026-10', revenue: 650000, expenses: 370000, operatingSurplus: 280000, saleCount: 1, expenseCount: 1 },
      ],
      revenueByCategory: [{ category: 'Seaweed Sales', total: 2000000, count: 4 }],
      expensesByCategory: [
        { category: 'Labour', total: 720000, count: 4 },
        { category: 'Transport', total: 480000, count: 4 },
      ],
      operationalIndicators: {
        operationalRecordCount: 0,
        inventoryRecordCount: 0,
        latestOperationalValue: null,
        latestInventoryValue: null,
      },
      dataQuality: {
        profileCompletenessPercent: 75,
        monthsWithSales: 4,
        monthsWithExpenses: 4,
        missingDataNotices: ['No operational records'],
      },
    },
    identifiedDataGaps: ['Missing core field: Website'],
    ...(overrides ?? {}),
  };
}

describe('business-intelligence.calculator', () => {
  it('computes month deltas, top cost driver shares, and forecast when >=3 months exist', () => {
    const ctx = makeContext();
    const intel = computeBusinessIntelligence(ctx);

    expect(intel.latestMonth).toBe('2026-10');
    expect(intel.previousMonth).toBe('2026-09');
    expect(intel.revenueChangePercent).toBe(30);
    expect(intel.topExpenseCategories[0]).toEqual({
      category: 'Labour',
      total: 720000,
      sharePercent: 60,
      count: 4,
    });
    expect(intel.forecast.available).toBe(true);
    expect(intel.forecast.nextMonthProjectedRevenue).toBeGreaterThan(600000);
    expect(intel.readiness.hasMinimumFinancialTrackRecord).toBe(true);
    expect(intel.readiness.hasOperationalRecords).toBe(false);
  });

  it('withholds forecast cleanly when fewer than 3 sales months exist', () => {
    const base = makeContext();
    const shortCtx = makeContext({
      analytics: {
        ...base.analytics,
        monthlyTrends: base.analytics.monthlyTrends.slice(0, 2),
        dataQuality: { ...base.analytics.dataQuality, monthsWithSales: 2 },
      },
    });
    const intel = computeBusinessIntelligence(shortCtx);
    expect(intel.forecast.available).toBe(false);
    expect(intel.forecast.nextMonthProjectedRevenue).toBeNull();
    expect(intel.forecast.insufficientReason).toContain('At least 3 monthly periods');
  });

  it('computes deterministic what-if scenario accurately', () => {
    const ctx = makeContext();
    const scenario = computeWhatIfScenario(ctx, {
      revenueChangePercent: 20,
      expenseChangePercent: -10,
      horizonMonths: 3,
    });

    expect(scenario.available).toBe(true);
    // Latest 3 months rev avg = (450k + 500k + 650k)/3 = 533,333.33
    expect(scenario.baselineMonthlyRevenue).toBe(533333.33);
    expect(scenario.scenarioMonthlySurplus).toBeGreaterThan(scenario.baselineMonthlySurplus!);
    expect(scenario.projectedHorizonSurplus).toBe(
      Math.round(scenario.scenarioMonthlySurplus! * 3 * 100) / 100,
    );
  });
});

