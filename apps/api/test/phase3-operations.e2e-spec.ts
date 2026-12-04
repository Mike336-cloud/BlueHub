import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 3 Business Operations, CSV Imports & Analytics (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const createdUserIds: string[] = [];
  const createdBusinessIds: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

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

  it('supports record CRUD, CSV import with rejected rows, deterministic analytics, and cross-business isolation', async () => {
    const tag = Date.now();

    // 1. Register Owner A, Owner B, and Investor
    const ownerARes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `p3.ownerA.${tag}@bluehub.local`,
        password: 'Password123!',
        role: 'BUSINESS_OWNER',
        fullName: 'Owner A',
      })
      .expect(201);
    createdUserIds.push(ownerARes.body.user.id as string);
    const tokenA = ownerARes.body.accessToken as string;

    const ownerBRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `p3.ownerB.${tag}@bluehub.local`,
        password: 'Password123!',
        role: 'BUSINESS_OWNER',
        fullName: 'Owner B',
      })
      .expect(201);
    createdUserIds.push(ownerBRes.body.user.id as string);
    const tokenB = ownerBRes.body.accessToken as string;

    const investorRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `p3.investor.${tag}@bluehub.local`,
        password: 'Password123!',
        role: 'INVESTOR',
        fullName: 'Investor C',
      })
      .expect(201);
    createdUserIds.push(investorRes.body.user.id as string);
    const tokenInvestor = investorRes.body.accessToken as string;

    // 2. Create Business A in Tourism sector
    const sectorsRes = await request(app.getHttpServer()).get('/api/v1/sectors').expect(200);
    const tourism = (
      sectorsRes.body as Array<{
        id: string;
        slug: string;
        categories: Array<{ id: string }>;
      }>
    ).find((s) => s.slug === 'coastal-marine-tourism')!;

    const bizRes = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: `Lamu Dhow Tours ${tag}`,
        description: 'Sustainable coastal dhow excursions and reef snorkeling experiences in Lamu.',
        sectorId: tourism.id,
        categoryId: tourism.categories[0]!.id,
        county: 'Lamu',
        productsServices: ['Dhow Excursions'],
      })
      .expect(201);
    const businessId = bizRes.body.id as string;
    createdBusinessIds.push(businessId);

    // 3. Create manual SALE and EXPENSE records
    const saleRes = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/records`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        recordType: 'SALE',
        amount: 250000,
        currency: 'KES',
        recordDate: '2026-09-12',
        category: 'Charter Bookings',
        description: 'September group dhow bookings',
      })
      .expect(201);

    const tempExpenseRes = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/records`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        recordType: 'EXPENSE',
        amount: 50000,
        recordDate: '2026-09-15',
        category: 'Docking',
        description: 'Temporary entry to archive',
      })
      .expect(201);

    // Update manual sale
    await request(app.getHttpServer())
      .patch(`/api/v1/businesses/${businessId}/records/${saleRes.body.id as string}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ amount: 300000 })
      .expect(200);

    // Soft-archive temporary expense
    await request(app.getHttpServer())
      .delete(`/api/v1/businesses/${businessId}/records/${tempExpenseRes.body.id as string}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    // 4. Upload CSV with 2 valid rows and 2 invalid rows
    const csvPayload = [
      'date,recordType,amount,currency,category,description',
      '2026-09-22,EXPENSE,100000,KES,Crew & Fuel,September crew wages and fuel',
      '2026-10-05,SALE,400000,KES,Charter Bookings,October reef tours',
      '2026-02-31,SALE,12000,KES,Invalid,Impossible date row',
      '2026-10-06,UNKNOWN,-50,KES,Invalid,Invalid type and negative',
    ].join('\n');

    const importRes = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/imports`)
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('file', Buffer.from(csvPayload, 'utf8'), {
        filename: 'records.csv',
        contentType: 'text/csv',
      })
      .expect(201);

    expect(importRes.body.status).toBe('COMPLETED_WITH_ERRORS');
    expect(importRes.body.totalRows).toBe(4);
    expect(importRes.body.acceptedRows).toBe(2);
    expect(importRes.body.rejectedRows).toBe(2);
    expect(importRes.body.rowErrors).toHaveLength(2);

    // Non-CSV extension/MIME is rejected
    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/imports`)
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('file', Buffer.from('not csv', 'utf8'), {
        filename: 'malware.exe',
        contentType: 'application/octet-stream',
      })
      .expect(400);

    // 5. Verify records list excludes archived record and includes imported ones (total 3)
    const listRes = await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/records`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(listRes.body.meta.total).toBe(3);

    // 6. Verify deterministic analytics (300k + 400k = 700k revenue; 100k expenses; 600k surplus)
    const analyticsRes = await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/analytics`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    expect(analyticsRes.body.totalRevenue).toBe(700000);
    expect(analyticsRes.body.totalExpenses).toBe(100000);
    expect(analyticsRes.body.operatingSurplus).toBe(600000);
    expect(analyticsRes.body.monthlyTrends).toHaveLength(2);

    // Readiness context endpoint works
    const readinessRes = await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/analytics/readiness-context`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(readinessRes.body.analytics.totalRevenue).toBe(700000);
    expect(Array.isArray(readinessRes.body.identifiedDataGaps)).toBe(true);

    // 7. Cross-business and investor isolation checks
    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/records`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/analytics`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/analytics`)
      .set('Authorization', `Bearer ${tokenInvestor}`)
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/records`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        recordType: 'SALE',
        amount: 999,
        recordDate: '2026-10-01',
        description: 'Unauthorized injection attempt',
      })
      .expect(403);
  });
});

