import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 6 Investor Discovery, Consent Projection & Connections (e2e)', () => {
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

  it('enforces PRIVATE exclusion, granular projection, DataShareGrant revocation, saved businesses, and connection lifecycle', async () => {
    const tag = Date.now();

    const ownerRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `p6.owner.${tag}@bluehub.local`,
        password: 'Password123!',
        role: 'BUSINESS_OWNER',
        fullName: 'Phase 6 Owner',
      })
      .expect(201);
    createdUserIds.push(ownerRes.body.user.id as string);
    const ownerToken = ownerRes.body.accessToken as string;

    const investorRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `p6.investor.${tag}@bluehub.local`,
        password: 'Password123!',
        role: 'INVESTOR',
        fullName: 'Phase 6 Investor',
      })
      .expect(201);
    createdUserIds.push(investorRes.body.user.id as string);
    const investorToken = investorRes.body.accessToken as string;

    const sectorsRes = await request(app.getHttpServer()).get('/api/v1/sectors').expect(200);
    const fisheries = (
      sectorsRes.body as Array<{ id: string; slug: string; categories: Array<{ id: string }> }>
    ).find((s) => s.slug === 'fisheries-aquaculture-mariculture')!;

    // 1. Investor configures profile & preferences
    const invProfileRes = await request(app.getHttpServer())
      .put('/api/v1/investors/me')
      .set('Authorization', `Bearer ${investorToken}`)
      .send({
        organizationName: `Oceanic Impact ${tag}`,
        investorType: 'Impact Fund',
        county: 'Mombasa',
        preferredSectorIds: [fisheries.id],
        preferredCounties: ['Mombasa', 'Kilifi'],
        preferredStages: ['EARLY', 'GROWTH'],
        minTicketKes: 1000000,
        maxTicketKes: 8000000,
        partnershipTypes: ['Equipment Leasing'],
      })
      .expect(200);
    expect(invProfileRes.body.preferredSectors).toHaveLength(1);

    // 2. Seeded PRIVATE business must NEVER appear in discovery or detail
    const privateSeeded = await prisma.business.findUnique({
      where: { slug: 'lamu-heritage-eco-lodge-demo' },
      select: { id: true },
    });
    expect(privateSeeded).toBeTruthy();

    const discoveryAll = await request(app.getHttpServer())
      .get('/api/v1/discovery/businesses')
      .set('Authorization', `Bearer ${investorToken}`)
      .expect(200);
    const discoveredIds = (discoveryAll.body.data as Array<{ id: string }>).map((b) => b.id);
    expect(discoveredIds).not.toContain(privateSeeded!.id);

    await request(app.getHttpServer())
      .get(`/api/v1/discovery/businesses/${privateSeeded!.id}`)
      .set('Authorization', `Bearer ${investorToken}`)
      .expect(403);

    // 3. Owner creates new business (starts PRIVATE) + adds financial records
    const bizRes = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: `Tana Seafood Co ${tag}`,
        description: 'Coastal seafood aggregation and solar ice enterprise in Tana River.',
        sectorId: fisheries.id,
        categoryId: fisheries.categories[0]!.id,
        county: 'Tana River',
        contactEmail: 'secret@tanaseafood.ke',
        productsServices: ['Chilled Fish'],
      })
      .expect(201);
    const businessId = bizRes.body.id as string;
    createdBusinessIds.push(businessId);

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/records`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        recordType: 'SALE',
        amount: 450000,
        recordDate: '2026-10-10',
        description: 'October sales',
      })
      .expect(201);

    // Cannot connect to PRIVATE business
    await request(app.getHttpServer())
      .post('/api/v1/connections')
      .set('Authorization', `Bearer ${investorToken}`)
      .send({
        businessId,
        message: 'Attempting to connect to a private enterprise.',
      })
      .expect(403);

    // 4. Owner opts into DISCOVERABLE with financialSummary=false, contactDetails=false
    await request(app.getHttpServer())
      .patch(`/api/v1/businesses/${businessId}/permissions`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        visibility: 'DISCOVERABLE',
        shareFinancialSummary: false,
        shareContactDetails: false,
        shareFundingNeeds: true,
      })
      .expect(200);

    // Investor inspects detail: financialSummary and contactDetails MUST be null
    const detailBeforeGrant = await request(app.getHttpServer())
      .get(`/api/v1/discovery/businesses/${businessId}`)
      .set('Authorization', `Bearer ${investorToken}`)
      .expect(200);
    expect(detailBeforeGrant.body.financialSummary).toBeNull();
    expect(detailBeforeGrant.body.contactDetails).toBeNull();

    // Investor filters discovery by county
    const filteredRes = await request(app.getHttpServer())
      .get('/api/v1/discovery/businesses?county=Tana+River')
      .set('Authorization', `Bearer ${investorToken}`)
      .expect(200);
    expect((filteredRes.body.data as Array<{ id: string }>).map((b) => b.id)).toContain(businessId);

    // Investor saves and lists saved businesses
    await request(app.getHttpServer())
      .post(`/api/v1/discovery/saved/${businessId}`)
      .set('Authorization', `Bearer ${investorToken}`)
      .send({ notes: 'Strong regional candidate' })
      .expect(201);

    const savedList = await request(app.getHttpServer())
      .get('/api/v1/discovery/saved')
      .set('Authorization', `Bearer ${investorToken}`)
      .expect(200);
    expect((savedList.body as Array<{ id: string }>).map((b) => b.id)).toContain(businessId);

    // 5. Investor submits connection request -> duplicate blocked -> withdraws -> re-submits -> owner accepts with grant
    const conn1 = await request(app.getHttpServer())
      .post('/api/v1/connections')
      .set('Authorization', `Bearer ${investorToken}`)
      .send({
        businessId,
        message: 'Interested in solar ice cold-chain partnership.',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/connections')
      .set('Authorization', `Bearer ${investorToken}`)
      .send({
        businessId,
        message: 'Duplicate pending request should conflict.',
      })
      .expect(409);

    await request(app.getHttpServer())
      .patch(`/api/v1/connections/${conn1.body.id as string}/withdraw`)
      .set('Authorization', `Bearer ${investorToken}`)
      .expect(200);

    const conn2 = await request(app.getHttpServer())
      .post('/api/v1/connections')
      .set('Authorization', `Bearer ${investorToken}`)
      .send({
        businessId,
        message: 'Re-submitting connection proposal after updating terms.',
      })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/businesses/${businessId}/connections/${conn2.body.id as string}/respond`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        status: 'ACCEPTED',
        responseNote: 'Sharing financial summary only.',
        grantScopes: ['FINANCIAL_SUMMARY'],
      })
      .expect(200);

    // Investor now sees financialSummary, while contactDetails remains withheld
    const detailAfterGrant = await request(app.getHttpServer())
      .get(`/api/v1/discovery/businesses/${businessId}`)
      .set('Authorization', `Bearer ${investorToken}`)
      .expect(200);
    expect(detailAfterGrant.body.financialSummary.totalRevenue).toBe(450000);
    expect(detailAfterGrant.body.contactDetails).toBeNull();

    // Investor received notification
    const notifRes = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${investorToken}`)
      .expect(200);
    expect(notifRes.body.unreadCount).toBeGreaterThanOrEqual(1);

    // Owner revokes grant -> financialSummary immediately becomes null again
    const permOverview = await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/permissions`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    const grantId = permOverview.body.grants[0].id as string;

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/permissions/grants/${grantId}/revoke`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(201);

    const detailAfterRevoke = await request(app.getHttpServer())
      .get(`/api/v1/discovery/businesses/${businessId}`)
      .set('Authorization', `Bearer ${investorToken}`)
      .expect(200);
    expect(detailAfterRevoke.body.financialSummary).toBeNull();
  });
});

