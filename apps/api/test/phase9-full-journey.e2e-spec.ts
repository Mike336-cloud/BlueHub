import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AI_PROVIDER_TOKEN } from '../src/ai/ai-provider.interface';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 9 Full 15-Step Business-to-Investor Journey & Security Isolation (e2e)', () => {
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

  it('completes the full 15-step business-to-investor workflow and blocks unauthorized/cross-tenant access', async () => {
    const tag = Date.now();

    // Step 1: Business owner registers
    const ownerRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `p9.owner.${tag}@bluehub.local`,
        password: 'Password123!',
        role: 'BUSINESS_OWNER',
        fullName: 'Phase 9 Coastal Founder',
        county: 'Mombasa',
      })
      .expect(201);
    createdUserIds.push(ownerRes.body.user.id as string);
    const ownerToken = ownerRes.body.accessToken as string;

    // Also register a second isolated business owner for IDOR checks
    const otherOwnerRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `p9.other.${tag}@bluehub.local`,
        password: 'Password123!',
        role: 'BUSINESS_OWNER',
        fullName: 'Other Owner',
      })
      .expect(201);
    createdUserIds.push(otherOwnerRes.body.user.id as string);
    const otherOwnerToken = otherOwnerRes.body.accessToken as string;

    // Step 2-3: Business owner selects Fisheries sector and completes business + sector profile
    const sectorsRes = await request(app.getHttpServer()).get('/api/v1/sectors').expect(200);
    const fisheries = (
      sectorsRes.body as Array<{ id: string; slug: string; categories: Array<{ id: string }> }>
    ).find((s) => s.slug === 'fisheries-aquaculture-mariculture')!;

    const bizRes = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: `Mombasa Blue Cold-Chain ${tag}`,
        description:
          'Coastal seafood processing and solar-assisted cold storage enterprise serving Mombasa.',
        sectorId: fisheries.id,
        categoryId: fisheries.categories[0]!.id,
        county: 'Mombasa',
        town: 'Likoni',
        yearEstablished: 2021,
        stage: 'GROWTH',
        productsServices: ['Chilled Snapper Fillets', 'Solar Ice'],
        operationalCapacity: '10 tonnes/month',
        employeeCount: 14,
        contactEmail: 'ops@bluecoldchain.ke',
        sectorData: {
          primaryProducts: 'Chilled Snapper Fillets',
          monthlyProcessingCapacityKg: 10000,
          hasColdChain: true,
          distributionChannel: 'National Retail & Hospitality',
        },
      })
      .expect(201);
    const businessId = bizRes.body.id as string;
    createdBusinessIds.push(businessId);

    await request(app.getHttpServer())
      .put(`/api/v1/businesses/${businessId}/profile`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        growthObjectives: 'Expand cold-chain capacity by 50% across coastal hotels.',
        seekingFunding: true,
        fundingAmountMin: 2500000,
        fundingAmountMax: 5000000,
        fundingPurpose: 'Solar blast freezer upgrade',
        partnershipInterests: ['Equipment Leasing', 'Working Capital'],
      })
      .expect(200);

    // Step 4: Owner adds manual business records
    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/records`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        recordType: 'SALE',
        amount: 600000,
        recordDate: '2026-09-10',
        category: 'Hospitality',
        description: 'September hotel seafood deliveries',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/records`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        recordType: 'EXPENSE',
        amount: 250000,
        recordDate: '2026-09-18',
        category: 'Cold-Chain Power',
        description: 'September ice & solar maintenance',
      })
      .expect(201);

    // Step 5: Owner imports CSV file (2 valid + 1 invalid row)
    const csvPayload = [
      'date,recordType,amount,currency,category,description',
      '2026-10-08,SALE,750000,KES,Hospitality,October hotel seafood deliveries',
      '2026-10-15,EXPENSE,300000,KES,Logistics,October refrigerated transport',
      '2026-13-01,SALE,1000,KES,Invalid,Bad month number',
    ].join('\n');

    const importRes = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/imports`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .attach('file', Buffer.from(csvPayload, 'utf8'), {
        filename: 'october.csv',
        contentType: 'text/csv',
      })
      .expect(201);
    expect(importRes.body.status).toBe('COMPLETED_WITH_ERRORS');
    expect(importRes.body.acceptedRows).toBe(2);
    expect(importRes.body.rejectedRows).toBe(1);

    // Step 6: Deterministic analytics (600k + 750k = 1,350,000 rev; 250k + 300k = 550,000 exp; 800,000 surplus)
    const analyticsRes = await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/analytics`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(analyticsRes.body.totalRevenue).toBe(1350000);
    expect(analyticsRes.body.totalExpenses).toBe(550000);
    expect(analyticsRes.body.operatingSurplus).toBe(800000);

    // Step 7: Owner requests AI-assisted summary
    const aiRes = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/ai/insights`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({})
      .expect(201);
    expect(aiRes.body.metricsSnapshot.operatingSurplus).toBe(800000);
    expect(aiRes.body.disclaimer).toContain('NOT a verified financial audit');

    // Step 8: Owner generates 11-section investment-readiness report & exports PDF
    const repRes = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/reports/readiness`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({})
      .expect(201);
    expect(repRes.body.report.sections.performanceIndicators.operatingSurplus).toBe(800000);

    const pdfRes = await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/reports/${repRes.body.id as string}/export`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .buffer(true)
      .expect(200);
    expect((pdfRes.body as Buffer).subarray(0, 5).toString('utf8')).toBe('%PDF-');

    // Step 9: Owner enables DISCOVERABLE visibility (withholding financial summary & contact details initially)
    await request(app.getHttpServer())
      .patch(`/api/v1/businesses/${businessId}/permissions`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        visibility: 'DISCOVERABLE',
        shareFinancialSummary: false,
        shareOperationalMetrics: true,
        shareFundingNeeds: true,
        shareContactDetails: false,
      })
      .expect(200);

    // Step 10-11: Investor registers & sets Fisheries sector preferences
    const investorRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `p9.investor.${tag}@bluehub.local`,
        password: 'Password123!',
        role: 'INVESTOR',
        fullName: 'Phase 9 Impact Investor',
      })
      .expect(201);
    createdUserIds.push(investorRes.body.user.id as string);
    const investorToken = investorRes.body.accessToken as string;

    await request(app.getHttpServer())
      .put('/api/v1/investors/me')
      .set('Authorization', `Bearer ${investorToken}`)
      .send({
        organizationName: `Coast Impact Fund ${tag}`,
        investorType: 'Impact Fund',
        county: 'Mombasa',
        preferredSectorIds: [fisheries.id],
        preferredCounties: ['Mombasa'],
      })
      .expect(200);

    // Step 12-13: Investor discovers the business and sees ONLY permitted fields (financialSummary is null)
    const discoverRes = await request(app.getHttpServer())
      .get(`/api/v1/discovery/businesses?sectorId=${fisheries.id}&county=Mombasa`)
      .set('Authorization', `Bearer ${investorToken}`)
      .expect(200);
    expect((discoverRes.body.data as Array<{ id: string }>).map((b) => b.id)).toContain(businessId);

    const detailBefore = await request(app.getHttpServer())
      .get(`/api/v1/discovery/businesses/${businessId}`)
      .set('Authorization', `Bearer ${investorToken}`)
      .expect(200);
    expect(detailBefore.body.operationalMetrics).toBeTruthy();
    expect(detailBefore.body.fundingNeeds.seekingFunding).toBe(true);
    expect(detailBefore.body.financialSummary).toBeNull();
    expect(detailBefore.body.contactDetails).toBeNull();

    // Step 14: Investor submits connection request
    const connRes = await request(app.getHttpServer())
      .post('/api/v1/connections')
      .set('Authorization', `Bearer ${investorToken}`)
      .send({
        businessId,
        message: 'Interested in financing your solar blast freezer expansion.',
      })
      .expect(201);
    const requestId = connRes.body.id as string;

    // Step 15: Business owner lists incoming request, accepts & grants FINANCIAL_SUMMARY
    const ownerConnList = await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/connections`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(ownerConnList.body).toHaveLength(1);

    await request(app.getHttpServer())
      .patch(`/api/v1/businesses/${businessId}/connections/${requestId}/respond`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        status: 'ACCEPTED',
        responseNote: 'Approved — granting financial summary.',
        grantScopes: ['FINANCIAL_SUMMARY'],
      })
      .expect(200);

    const detailAfter = await request(app.getHttpServer())
      .get(`/api/v1/discovery/businesses/${businessId}`)
      .set('Authorization', `Bearer ${investorToken}`)
      .expect(200);
    expect(detailAfter.body.financialSummary.totalRevenue).toBe(1350000);
    expect(detailAfter.body.financialSummary.operatingSurplus).toBe(800000);
    expect(detailAfter.body.contactDetails).toBeNull();

    // Security Isolation Checks: unauthenticated 401, cross-business owner 403, investor direct record read 403
    await request(app.getHttpServer()).get(`/api/v1/businesses/${businessId}`).expect(401);
    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/records`)
      .set('Authorization', `Bearer ${otherOwnerToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/records`)
      .set('Authorization', `Bearer ${investorToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/admin/stats')
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(403);
  });
});

