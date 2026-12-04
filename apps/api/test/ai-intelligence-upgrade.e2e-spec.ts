import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AI_PROVIDER_TOKEN, type AiProvider } from '../src/ai/ai-provider.interface';
import { ExternalMarketFeedsService } from '../src/ai/external-market-feeds.service';
import { AppModule } from '../src/app.module';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

describe('AI Intelligence Upgrade (Multi-Role E2E & Isolation)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const createdUserIds: string[] = [];
  const createdBusinessIds: string[] = [];
  let failMalformedNextCall = false;

  const mockProvider: AiProvider = {
    isConfigured: () => true,
    getProviderInfo: () => ({
      providerName: 'mock-test',
      modelName: 'mock-model',
      configured: true,
    }),
    generateStructuredJson: async (req) => {
      if (failMalformedNextCall) {
        failMalformedNextCall = false;
        throw new Error('AI provider response failed strict schema validation.');
      }
      // Always exercise real Zod schema fallback in deterministic test when payload varies,
      // or parse known shapes cleanly via deterministic fallback path.
      const parsed = req.schema.safeParse({ invalid: true });
      if (parsed.success) return parsed.data;
      throw new Error('Simulated provider format mismatch for deterministic fallback verification.');
    },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AI_PROVIDER_TOKEN)
      .useValue(mockProvider)
      .overrideProvider(ExternalMarketFeedsService)
      .useValue({
        fetchMarketContext: async () => ({
          integrated: true,
          status: 'LIVE',
          fetchedAt: '2026-12-04T10:00:00Z',
          coastalMarineConditions: [
            {
              hub: 'Mombasa Coastal Hub',
              waveHeightMeters: 1.2,
              wavePeriodSeconds: 8,
              seaSurfaceTempC: 27.5,
              observedAt: '2026-12-04T12:00',
              source: 'Open-Meteo Marine API',
            },
          ],
          kenyaSectorIndicators: [
            {
              indicatorCode: 'ER.FSH.AQUA.MT',
              label: 'Kenya Aquaculture Production',
              unit: 'metric tons',
              latestYear: '2022',
              latestValue: 21540,
              previousYear: '2021',
              previousValue: 19800,
              source: 'World Bank Open Data API v2',
              sourceUrl: 'https://data.worldbank.org/indicator/ER.FSH.AQUA.MT?locations=KE',
            },
          ],
          plannedSources: [],
          note: 'Mocked live feed in E2E test.',
        }),
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new GlobalHttpExceptionFilter());

    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    if (createdBusinessIds.length > 0) {
      await prisma.business.deleteMany({ where: { id: { in: createdBusinessIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await app.close();
  });

  it('enforces multi-role authorization, privacy isolation, incomplete forecast notice, and fallback resilience', async () => {
    const tag = Date.now();

    // 1. Register two independent Business Owners + one Investor
    const ownerARes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `ai.ownera.${tag}@bluehub.local`,
        password: 'Password123!',
        role: 'BUSINESS_OWNER',
        fullName: 'AI Owner A',
      })
      .expect(201);
    createdUserIds.push(ownerARes.body.user.id as string);
    const ownerAToken = ownerARes.body.accessToken as string;

    const ownerBRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `ai.ownerb.${tag}@bluehub.local`,
        password: 'Password123!',
        role: 'BUSINESS_OWNER',
        fullName: 'AI Owner B',
      })
      .expect(201);
    createdUserIds.push(ownerBRes.body.user.id as string);
    const ownerBToken = ownerBRes.body.accessToken as string;

    const investorRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `ai.investor.${tag}@bluehub.local`,
        password: 'Password123!',
        role: 'INVESTOR',
        fullName: 'AI Investor',
      })
      .expect(201);
    createdUserIds.push(investorRes.body.user.id as string);
    const investorToken = investorRes.body.accessToken as string;

    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin.demo@bluehub.local', password: 'BlueHubDemo!2026' })
      .expect(200);
    const adminToken = adminLogin.body.accessToken as string;

    const sectorsRes = await request(app.getHttpServer()).get('/api/v1/sectors').expect(200);
    const fisheries = (
      sectorsRes.body as Array<{ id: string; slug: string; categories: Array<{ id: string }> }>
    ).find((s) => s.slug === 'fisheries-aquaculture-mariculture')!;

    // Owner A: PRIVATE business with only 1 month of records (insufficient for 3-month forecast)
    const bizARes = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        name: `Secret Reef Farm ${tag}`,
        description: 'Private mariculture test farm with short operating history in Mombasa.',
        sectorId: fisheries.id,
        categoryId: fisheries.categories[0]!.id,
        county: 'Mombasa',
        productsServices: ['Seaweed'],
      })
      .expect(201);
    const bizAId = bizARes.body.id as string;
    createdBusinessIds.push(bizAId);

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${bizAId}/records`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        recordType: 'SALE',
        amount: 200000,
        recordDate: '2026-10-05',
        category: 'Harvest Sales',
        description: 'October harvest',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${bizAId}/records`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        recordType: 'EXPENSE',
        amount: 90000,
        recordDate: '2026-10-10',
        category: 'Cold Storage',
        description: 'Solar ice',
      })
      .expect(201);

    // 2. Owner A Business AI Insights handles malformed schema via fallback & withholds short-history forecast
    failMalformedNextCall = true;
    const ownerInsights = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${bizAId}/ai/insights`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({})
      .expect(201);

    expect(ownerInsights.body.status).toBe('UNAVAILABLE_FALLBACK');
    expect(ownerInsights.body.metricsSnapshot.totalRevenue).toBe(200000);
    expect(ownerInsights.body.deterministicIntelligence.forecast.available).toBe(false);
    expect(ownerInsights.body.deterministicIntelligence.forecast.insufficientReason).toContain(
      'At least 3 monthly periods',
    );
    expect(ownerInsights.body.insights.structuredInsights.length).toBeGreaterThan(0);
    expect(ownerInsights.body.insights.prioritizedRecommendations.length).toBeGreaterThan(0);

    // Owner A Scenarios & Ask AI work
    const scenarioRes = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${bizAId}/ai/scenarios`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ revenueChangePercent: 20, expenseChangePercent: -10, horizonMonths: 3 })
      .expect(201);
    expect(scenarioRes.body.available).toBe(true);
    expect(scenarioRes.body.scenarioMonthlySurplus).toBeGreaterThan(
      scenarioRes.body.baselineMonthlySurplus,
    );

    const askRes = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${bizAId}/ai/ask`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ question: 'Which expense category is my largest cost driver?' })
      .expect(201);
    expect(askRes.body.answer).toContain('Cold Storage');

    // Cross-tenant isolation: Owner B cannot access Owner A's AI, scenarios, or Q&A
    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${bizAId}/ai/ask`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .send({ question: 'Tell me revenue' })
      .expect(403);
    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${bizAId}/ai/scenarios`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .send({ revenueChangePercent: 10, expenseChangePercent: 0, horizonMonths: 2 })
      .expect(403);

    // 3. Investor Intelligence: Opportunity Matching never leaks PRIVATE Biz A
    const matchRes = await request(app.getHttpServer())
      .post('/api/v1/investor/intelligence/match')
      .set('Authorization', `Bearer ${investorToken}`)
      .send({})
      .expect(201);
    const matchedIds = (matchRes.body.matches as Array<{ businessId: string }>).map(
      (m) => m.businessId,
    );
    expect(matchedIds).not.toContain(bizAId);
    expect(matchRes.body.matches.length).toBeGreaterThanOrEqual(2);

    const discoverableId1 = matchedIds[0]!;
    const discoverableId2 = matchedIds[1]!;

    // Investor Comparison fails with 403 if including PRIVATE bizAId
    await request(app.getHttpServer())
      .post('/api/v1/investor/intelligence/compare')
      .set('Authorization', `Bearer ${investorToken}`)
      .send({ businessIds: [discoverableId1, bizAId] })
      .expect(403);

    // Investor Comparison succeeds on permitted discoverable businesses
    const cmpRes = await request(app.getHttpServer())
      .post('/api/v1/investor/intelligence/compare')
      .set('Authorization', `Bearer ${investorToken}`)
      .send({ businessIds: [discoverableId1, discoverableId2] })
      .expect(201);
    expect(cmpRes.body.businesses).toHaveLength(2);

    // Investor Due Diligence blocked on PRIVATE bizAId (403) and succeeds on permitted business
    await request(app.getHttpServer())
      .post('/api/v1/investor/intelligence/due-diligence')
      .set('Authorization', `Bearer ${investorToken}`)
      .send({ businessId: bizAId, question: 'What is revenue?' })
      .expect(403);

    const ddRes = await request(app.getHttpServer())
      .post('/api/v1/investor/intelligence/due-diligence')
      .set('Authorization', `Bearer ${investorToken}`)
      .send({ businessId: discoverableId1, question: 'What missing evidence should I verify?' })
      .expect(201);
    expect(ddRes.body.verifiedPlatformFacts.length).toBeGreaterThan(0);
    expect(ddRes.body.recommendedVerificationQuestions.length).toBeGreaterThan(0);

    const connRecs = await request(app.getHttpServer())
      .post('/api/v1/investor/intelligence/connections')
      .set('Authorization', `Bearer ${investorToken}`)
      .send({})
      .expect(201);
    expect(Array.isArray(connRecs.body.recommendations)).toBe(true);

    // Role isolation: Business Owner cannot access Investor Intelligence endpoints
    await request(app.getHttpServer())
      .post('/api/v1/investor/intelligence/match')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({})
      .expect(403);

    // 4. Blue Economy Market Intelligence (accessible to owners/investors/admins, hides private figures)
    const mktRes = await request(app.getHttpServer())
      .get('/api/v1/intelligence/market')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .expect(200);
    expect(mktRes.body.externalMarketData.integrated).toBe(true);
    expect(mktRes.body.externalMarketData.status).toBe('LIVE');
    expect(mktRes.body.externalMarketData.coastalMarineConditions[0].hub).toBe('Mombasa Coastal Hub');
    expect(JSON.stringify(mktRes.body)).not.toContain(`Secret Reef Farm ${tag}`);

    // 5. Admin Intelligence: restricted strictly to ADMIN (403 for owner & investor)
    await request(app.getHttpServer())
      .get('/api/v1/admin/intelligence')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/admin/intelligence')
      .set('Authorization', `Bearer ${investorToken}`)
      .expect(403);

    const adminRes = await request(app.getHttpServer())
      .get('/api/v1/admin/intelligence')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(adminRes.body.metrics.businessesTotal).toBeGreaterThan(0);
    expect(adminRes.body.privacyGuarantee).toContain('excludes private business financial ledgers');
  });
});

