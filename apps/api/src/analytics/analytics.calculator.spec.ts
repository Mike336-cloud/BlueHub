import { computeBusinessAnalytics } from './analytics.calculator';

describe('computeBusinessAnalytics', () => {
  it('computes deterministic totals, surplus, margin, and monthly trends without float drift', () => {
    const summary = computeBusinessAnalytics({
      businessId: 'biz-1',
      periodStart: '2026-09-01',
      periodEnd: '2026-10-31',
      profileCompletenessPercent: 85,
      records: [
        {
          recordType: 'SALE',
          amount: 100.1,
          currency: 'KES',
          recordDate: new Date('2026-09-10T00:00:00Z'),
          category: 'Seafood',
        },
        {
          recordType: 'SALE',
          amount: 200.2,
          currency: 'KES',
          recordDate: new Date('2026-09-15T00:00:00Z'),
          category: 'Seafood',
        },
        {
          recordType: 'EXPENSE',
          amount: 150.15,
          currency: 'KES',
          recordDate: new Date('2026-09-20T00:00:00Z'),
          category: 'Ice',
        },
        {
          recordType: 'SALE',
          amount: 500,
          currency: 'KES',
          recordDate: new Date('2026-10-05T00:00:00Z'),
          category: 'Excursions',
        },
        {
          recordType: 'OPERATIONAL',
          amount: 1200,
          currency: 'KES',
          recordDate: new Date('2026-10-08T00:00:00Z'),
          category: 'Kg Processed',
        },
      ],
    });

    expect(summary.hasSufficientFinancialData).toBe(true);
    expect(summary.totalRevenue).toBe(800.3);
    expect(summary.totalExpenses).toBe(150.15);
    expect(summary.operatingSurplus).toBe(650.15);
    expect(summary.surplusMarginPercent).toBe(81.24);
    expect(summary.monthlyTrends).toEqual([
      {
        month: '2026-09',
        revenue: 300.3,
        expenses: 150.15,
        operatingSurplus: 150.15,
        saleCount: 2,
        expenseCount: 1,
      },
      {
        month: '2026-10',
        revenue: 500,
        expenses: 0,
        operatingSurplus: null, // Expenses missing in October -> not calculated
        saleCount: 1,
        expenseCount: 0,
      },
    ]);
    expect(summary.operationalIndicators.latestOperationalValue).toBe(1200);
  });

  it('withholds operating surplus when expenses are missing', () => {
    const summary = computeBusinessAnalytics({
      businessId: 'biz-2',
      periodStart: null,
      periodEnd: null,
      profileCompletenessPercent: 60,
      records: [
        {
          recordType: 'SALE',
          amount: 10000,
          currency: 'KES',
          recordDate: new Date('2026-10-01T00:00:00Z'),
          category: null,
        },
      ],
    });

    expect(summary.hasSufficientFinancialData).toBe(false);
    expect(summary.totalRevenue).toBe(10000);
    expect(summary.totalExpenses).toBeNull();
    expect(summary.operatingSurplus).toBeNull();
    expect(summary.surplusMarginPercent).toBeNull();
    expect(summary.dataQuality.missingDataNotices).toContain(
      'No expense records found for the selected period.',
    );
  });

  it('withholds aggregated totals when multiple currencies are mixed', () => {
    const summary = computeBusinessAnalytics({
      businessId: 'biz-3',
      periodStart: null,
      periodEnd: null,
      profileCompletenessPercent: 90,
      records: [
        {
          recordType: 'SALE',
          amount: 10000,
          currency: 'KES',
          recordDate: new Date('2026-10-01T00:00:00Z'),
          category: 'Tours',
        },
        {
          recordType: 'EXPENSE',
          amount: 50,
          currency: 'USD',
          recordDate: new Date('2026-10-02T00:00:00Z'),
          category: 'Gear',
        },
      ],
    });

    expect(summary.hasMixedCurrencies).toBe(true);
    expect(summary.totalRevenue).toBeNull();
    expect(summary.totalExpenses).toBeNull();
    expect(summary.operatingSurplus).toBeNull();
  });
});

