import type { RecordType } from './enums';

export const CSV_MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
export const CSV_MAX_ROWS = 2000;

export interface MonthlyPerformancePoint {
  month: string; // YYYY-MM
  revenue: number;
  expenses: number;
  operatingSurplus: number | null;
  saleCount: number;
  expenseCount: number;
}

export interface CategoryBreakdownItem {
  category: string;
  total: number;
  count: number;
}

export interface BusinessAnalyticsSummary {
  businessId: string;
  currency: string;
  periodStart: string | null;
  periodEnd: string | null;
  recordCounts: Record<RecordType, number>;
  totalRecords: number;
  hasSufficientFinancialData: boolean;
  hasMixedCurrencies: boolean;
  currenciesPresent: string[];
  totalRevenue: number | null;
  totalExpenses: number | null;
  operatingSurplus: number | null;
  surplusMarginPercent: number | null;
  monthlyTrends: MonthlyPerformancePoint[];
  revenueByCategory: CategoryBreakdownItem[];
  expensesByCategory: CategoryBreakdownItem[];
  operationalIndicators: {
    operationalRecordCount: number;
    inventoryRecordCount: number;
    latestOperationalValue: number | null;
    latestInventoryValue: number | null;
  };
  dataQuality: {
    profileCompletenessPercent: number;
    monthsWithSales: number;
    monthsWithExpenses: number;
    missingDataNotices: string[];
  };
}

