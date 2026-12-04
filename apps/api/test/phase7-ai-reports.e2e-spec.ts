import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AI_PROVIDER_TOKEN } from '../src/ai/ai-provider.interface';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 7 AI Insights & Investment-Readiness Reports (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const createdUserIds: string[] = [];
  const createdBusinessIds: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AI_PROVIDER_TOKEN)
      .useValue({
        isConfigured: () => false,
        getProviderInfo: () => ({ providerName: 'openai', modelName: 'gpt-4o-mini', configured: false }),
        generateStructuredJson: async () => {
          throw new Error('Not configured');
        },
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

  it('generates fallback AI insights, 11-section readiness report, PDF export, and enforces isolation', async () => {
    const tag = Date.now();

    const ownerRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `p7.owner.${tag}@bluehub.local`,
        password: 'Password123!',
        role: 'BUSINESS_OWNER',
        fullName: 'Phase 7 Owner',
      })
      .expect(201);
    createdUserIds.push(ownerRes.body.user.id as string);
    const ownerToken = ownerRes.body.accessToken as string;

    const investorRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `p7.investor.${tag}@bluehub.local`,
        password: 'Password123!',
        role: 'INVESTOR',
        fullName: 'Phase 7 Investor',
      })
      .expect(201);
    createdUserIds.push(investorRes.body.user.id as string);
    const investorToken = investorRes.body.accessToken as string;

    const sectorsRes = await request(app.getHttpServer()).get('/api/v1/sectors').expect(200);
    const tourism = (
      sectorsRes.body as Array<{ id: string; slug: string; categories: Array<{ id: string }> }>
    ).find((s) => s.slug === 'coastal-marine-tourism')!;

    const bizRes = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: `Watamu Reef Eco-Tours ${tag}`,
        description: 'Marine conservation excursions and guided reef tours in Kilifi County.',
        sectorId: tourism.id,
        categoryId: tourism.categories[0]!.id,
        county: 'Kilifi',
        productsServices: ['Reef Snorkeling'],
      })
      .expect(201);
    const businessId = bizRes.body.id as string;
    createdBusinessIds.push(businessId);

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/records`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        recordType: 'SALE',
        amount: 320000,
        recordDate: '2026-10-05',
        description: 'October excursions',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/records`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        recordType: 'EXPENSE',
        amount: 120000,
        recordDate: '2026-10-12',
        description: 'Marine fuel and crew',
      })
      .expect(201);

    // 1. AI insights fallback works cleanly without AI_API_KEY
    const insightRes = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/ai/insights`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({})
      .expect(201);

    expect(insightRes.body.status).toBe('UNAVAILABLE_FALLBACK');
    expect(insightRes.body.metricsSnapshot.totalRevenue).toBe(320000);
    expect(insightRes.body.metricsSnapshot.operatingSurplus).toBe(200000);
    expect(insightRes.body.disclaimer).toContain('NOT a verified financial audit');

    // 2. Generate 11-section Investment-Readiness Report
    const reportRes = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/reports/readiness`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({})
      .expect(201);

    const reportId = reportRes.body.id as string;
    const sections = reportRes.body.report.sections;
    expect(sections.businessOverview.name).toContain('Watamu Reef Eco-Tours');
    expect(sections.sectorAndCategory.sectorName).toBe('Coastal and Marine Tourism');
    expect(sections.performanceIndicators.totalRevenue).toBe(320000);
    expect(sections.performanceIndicators.operatingSurplus).toBe(200000);
    expect(sections.identifiedInformationGaps.length).toBeGreaterThan(0);
    expect(sections.areasRequiringFurtherAssessment.length).toBeGreaterThan(0);

    // 3. Export PDF binary starts with %PDF-
    const pdfRes = await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/reports/${reportId}/export`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .buffer(true)
      .expect(200);

    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect((pdfRes.body as Buffer).subarray(0, 5).toString('utf8')).toBe('%PDF-');

    // 4. Isolation: Investor cannot access AI insights or readiness reports directly
    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/ai/insights`)
      .set('Authorization', `Bearer ${investorToken}`)
      .send({})
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/reports/${reportId}/export`)
      .set('Authorization', `Bearer ${investorToken}`)
      .expect(403);
  });
});

