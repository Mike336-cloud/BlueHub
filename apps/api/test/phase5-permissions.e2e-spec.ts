import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 5 Data Permissions & Owner Connections (e2e)', () => {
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

  it('persists visibility changes, issues/revokes share grants, and responds to connection requests', async () => {
    const tag = Date.now();

    const ownerRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `p5.owner.${tag}@bluehub.local`,
        password: 'Password123!',
        role: 'BUSINESS_OWNER',
        fullName: 'Phase 5 Owner',
      })
      .expect(201);
    createdUserIds.push(ownerRes.body.user.id as string);
    const ownerToken = ownerRes.body.accessToken as string;

    const investorRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `p5.investor.${tag}@bluehub.local`,
        password: 'Password123!',
        role: 'INVESTOR',
        fullName: 'Phase 5 Investor',
      })
      .expect(201);
    const investorUserId = investorRes.body.user.id as string;
    createdUserIds.push(investorUserId);
    const investorToken = investorRes.body.accessToken as string;

    const investorProfile = await prisma.investorProfile.create({
      data: {
        userId: investorUserId,
        organizationName: `Coral Capital ${tag}`,
        investorType: 'Impact Fund',
        county: 'Mombasa',
      },
    });

    const sectorsRes = await request(app.getHttpServer()).get('/api/v1/sectors').expect(200);
    const fisheries = (
      sectorsRes.body as Array<{ id: string; slug: string; categories: Array<{ id: string }> }>
    ).find((s) => s.slug === 'fisheries-aquaculture-mariculture')!;

    const bizRes = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: `Malindi Seafood Hub ${tag}`,
        description: 'Cold-chain seafood processing and regional distribution hub in Kilifi County.',
        sectorId: fisheries.id,
        categoryId: fisheries.categories[0]!.id,
        county: 'Kilifi',
        productsServices: ['Chilled Fillets'],
      })
      .expect(201);
    const businessId = bizRes.body.id as string;
    createdBusinessIds.push(businessId);

    // Permissions default to PRIVATE
    const permInitial = await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/permissions`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(permInitial.body.permission.visibility).toBe('PRIVATE');

    // Update visibility to DISCOVERABLE + financial summary enabled
    const permUpdated = await request(app.getHttpServer())
      .patch(`/api/v1/businesses/${businessId}/permissions`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        visibility: 'DISCOVERABLE',
        shareFinancialSummary: true,
      })
      .expect(200);
    expect(permUpdated.body.permission.visibility).toBe('DISCOVERABLE');
    expect(permUpdated.body.permission.shareFinancialSummary).toBe(true);
    expect(permUpdated.body.history.length).toBeGreaterThanOrEqual(1);

    // Seed a PENDING connection request from investorProfile
    const connReq = await prisma.connectionRequest.create({
      data: {
        businessId,
        investorProfileId: investorProfile.id,
        status: 'PENDING',
        message: 'Interested in cold-chain expansion.',
      },
    });

    // Investor cannot call business owner's permissions or connections endpoints
    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/permissions`)
      .set('Authorization', `Bearer ${investorToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/connections`)
      .set('Authorization', `Bearer ${investorToken}`)
      .expect(403);

    // Business owner accepts connection request and grants scopes
    const respondRes = await request(app.getHttpServer())
      .patch(`/api/v1/businesses/${businessId}/connections/${connReq.id}/respond`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        status: 'ACCEPTED',
        responseNote: 'Happy to share financial summary.',
        grantScopes: ['FINANCIAL_SUMMARY', 'FUNDING_NEEDS'],
      })
      .expect(200);
    expect(respondRes.body.status).toBe('ACCEPTED');

    // Verify grant is active and can be revoked
    const afterGrant = await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/permissions`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(afterGrant.body.grants).toHaveLength(1);
    expect(afterGrant.body.grants[0].status).toBe('ACTIVE');

    const grantId = afterGrant.body.grants[0].id as string;
    const afterRevoke = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/permissions/grants/${grantId}/revoke`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(201);
    expect(afterRevoke.body.grants[0].status).toBe('REVOKED');
  });
});

