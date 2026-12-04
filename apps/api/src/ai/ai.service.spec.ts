import { AI_INFORMATIONAL_DISCLAIMER } from '@bluehub/shared';
import { AIReportStatus } from '@prisma/client';
import type { AiProvider } from './ai-provider.interface';
import { AiService } from './ai.service';
import type { ContextBuilderService, SingleBusinessAiContext } from './context-builder.service';

describe('AiService', () => {
  const sampleContext: SingleBusinessAiContext = {
    business: {
      id: 'biz-a',
      name: 'Kilifi Aqua Demo',
      description: 'Coastal aquaculture farm in Kilifi.',
      sectorName: 'Fisheries, Aquaculture and Mariculture',
      categoryName: 'Aquaculture Businesses',
      county: 'Kilifi',
      town: 'Kilifi',
      stage: 'EARLY',
      yearEstablished: 2022,
      productsServices: ['Tilapia'],
      targetCustomers: 'Local markets',
      operationalCapacity: '2 tonnes/month',
      employeeCount: 8,
      isDemoData: false,
      sectorAttributes: {},
      investmentProfile: null,
    },
    completeness: {
      scorePercent: 70,
      completedCount: 7,
      totalCount: 10,
      missingCoreFields: ['Website'],
      missingSectorFields: ['Cold Storage'],
      missingInvestmentFields: ['Growth Objectives'],
    },
    analytics: {
      businessId: 'biz-a',
      currency: 'KES',
      periodStart: '2026-09-01',
      periodEnd: '2026-10-31',
      recordCounts: { SALE: 2, EXPENSE: 1, OPERATIONAL: 0, INVENTORY: 0 },
      totalRecords: 3,
      hasSufficientFinancialData: true,
      hasMixedCurrencies: false,
      currenciesPresent: ['KES'],
      totalRevenue: 500000,
      totalExpenses: 200000,
      operatingSurplus: 300000,
      surplusMarginPercent: 60,
      monthlyTrends: [],
      revenueByCategory: [],
      expensesByCategory: [],
      operationalIndicators: {
        operationalRecordCount: 0,
        inventoryRecordCount: 0,
        latestOperationalValue: null,
        latestInventoryValue: null,
      },
      dataQuality: {
        profileCompletenessPercent: 70,
        monthsWithSales: 2,
        monthsWithExpenses: 1,
        missingDataNotices: ['No operational activity records found.'],
      },
    },
    identifiedDataGaps: [
      'Missing core profile field: Website',
      'No operational activity records found.',
    ],
  };

  function createServiceWithProvider(provider: AiProvider): {
    service: AiService;
    capturedUserPrompts: string[];
  } {
    const capturedUserPrompts: string[] = [];
    const wrappedProvider: AiProvider = {
      isConfigured: () => provider.isConfigured(),
      getProviderInfo: () => provider.getProviderInfo(),
      generateStructuredJson: async (req) => {
        capturedUserPrompts.push(req.userPrompt);
        return provider.generateStructuredJson(req);
      },
    };

    const mockContextBuilder = {
      buildSingleBusinessContext: jest.fn().mockResolvedValue(sampleContext),
    } as unknown as ContextBuilderService;

    const mockBusinessesService = {
      assertMemberAccess: jest.fn().mockResolvedValue(undefined),
    };

    const mockPrisma = {
      $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          aIReport: {
            create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
              id: 'rep-1',
              businessId: data['businessId'],
              status: data['status'],
              providerName: data['providerName'],
              modelName: data['modelName'],
              disclaimer: data['disclaimer'],
              generatedAt: new Date('2026-10-31T10:00:00Z'),
            })),
          },
        }),
      ),
    };

    const mockAuditService = {
      log: jest.fn().mockResolvedValue(undefined),
    };

    const service = new AiService(
      wrappedProvider,
      mockContextBuilder,
      mockBusinessesService as never,
      mockPrisma as never,
      mockAuditService as never,
    );

    return { service, capturedUserPrompts };
  }

  const user = {
    id: 'user-1',
    email: 'owner@bluehub.local',
    role: 'BUSINESS_OWNER' as const,
    onboardingCompleted: true,
  };

  it('returns UNAVAILABLE_FALLBACK with deterministic snapshot when unconfigured', async () => {
    const unconfiguredProvider: AiProvider = {
      isConfigured: () => false,
      getProviderInfo: () => ({ providerName: 'openai', modelName: 'gpt-4o-mini', configured: false }),
      generateStructuredJson: jest.fn(),
    };

    const { service } = createServiceWithProvider(unconfiguredProvider);
    const result = await service.generatePerformanceInsights('biz-a', user, {});

    expect(result.status).toBe(AIReportStatus.UNAVAILABLE_FALLBACK);
    expect(result.unavailableReason).toContain('No AI_API_KEY configured');
    expect(result.disclaimer).toBe(AI_INFORMATIONAL_DISCLAIMER);
    expect(result.metricsSnapshot.totalRevenue).toBe(500000);
    expect(result.metricsSnapshot.operatingSurplus).toBe(300000);
    expect(result.insights.missingDataAndUncertainty).toContain(
      'Missing core profile field: Website',
    );
  });

  it('falls back safely when provider fails and never alters authoritative figures', async () => {
    const failingProvider: AiProvider = {
      isConfigured: () => true,
      getProviderInfo: () => ({ providerName: 'openai', modelName: 'gpt-4o-mini', configured: true }),
      generateStructuredJson: jest.fn().mockRejectedValue(new Error('Upstream timeout')),
    };

    const { service, capturedUserPrompts } = createServiceWithProvider(failingProvider);
    const result = await service.generatePerformanceInsights('biz-a', user, {});

    expect(result.status).toBe(AIReportStatus.UNAVAILABLE_FALLBACK);
    expect(result.unavailableReason).toContain('Upstream timeout');
    expect(result.metricsSnapshot.totalRevenue).toBe(500000);
    expect(capturedUserPrompts[0]).toContain('Kilifi Aqua Demo');
    expect(capturedUserPrompts[0]).not.toContain('Pwani');
  });

  it('returns GENERATED when provider returns valid schema and preserves deterministic metrics', async () => {
    const validProvider: AiProvider = {
      isConfigured: () => true,
      getProviderInfo: () => ({ providerName: 'openai', modelName: 'gpt-4o-mini', configured: true }),
      generateStructuredJson: jest.fn().mockResolvedValue({
        executiveSummary: 'Kilifi Aqua Demo recorded KES 500,000 in sales.',
        recordedFactHighlights: ['Revenue: KES 500,000'],
        aiObservations: ['Positive operating surplus observed.'],
        unusualPatterns: ['No deficit months detected.'],
        missingDataAndUncertainty: ['Missing operational records.'],
        operationalFocusAreas: ['Log monthly harvest volumes.'],
      }),
    };

    const { service } = createServiceWithProvider(validProvider);
    const result = await service.generatePerformanceInsights('biz-a', user, {});

    expect(result.status).toBe(AIReportStatus.GENERATED);
    expect(result.unavailableReason).toBeNull();
    expect(result.metricsSnapshot.operatingSurplus).toBe(300000);
  });
});

