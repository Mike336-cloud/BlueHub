import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 2 Foundation API (e2e)', () => {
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

    const swaggerConfig = new DocumentBuilder()
      .setTitle('BlueHub API')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const doc = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, doc);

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

  it('GET /api/v1/health confirms DB connectivity and Swagger JSON loads', async () => {
    const healthRes = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(healthRes.body.status).toBe('ok');
    expect(healthRes.body.database).toBe('connected');

    const docsRes = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
    expect(docsRes.body.info.title).toBe('BlueHub API');
    expect(docsRes.body.paths['/api/v1/auth/login']).toBeDefined();
  });

  it('GET /api/v1/sectors returns seeded prototype sectors with profileSchema', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/sectors').expect(200);
    expect(Array.isArray(res.body)).toBe(true);
    const slugs = (res.body as Array<{ slug: string }>).map((s) => s.slug);
    expect(slugs).toContain('fisheries-aquaculture-mariculture');
    expect(slugs).toContain('coastal-marine-tourism');
  });

  it('enforces auth, RBAC, registration validation, business CRUD, and cross-tenant isolation', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
    await request(app.getHttpServer()).get('/api/v1/businesses/mine').expect(401);

    const uniqueTag = Date.now();

    // Prevent public ADMIN self-registration
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `bad.admin.${uniqueTag}@bluehub.local`,
        password: 'Password123!',
        role: 'ADMIN',
        fullName: 'Unauthorized Admin',
      })
      .expect(400);

    // Register Business Owner
    const ownerRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `owner.${uniqueTag}@bluehub.local`,
        password: 'Password123!',
        role: 'BUSINESS_OWNER',
        fullName: 'Test Coastal Owner',
        county: 'Kilifi',
      })
      .expect(201);

    expect(ownerRes.body.user.passwordHash).toBeUndefined();
    expect(ownerRes.body.user.role).toBe('BUSINESS_OWNER');
    expect(ownerRes.body.accessToken).toBeTruthy();
    createdUserIds.push(ownerRes.body.user.id as string);

    const ownerCookies = ownerRes.headers['set-cookie'] as unknown as string[];
    expect(ownerCookies.some((c) => c.startsWith('bluehub_refresh='))).toBe(true);

    // Register Investor
    const investorRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `investor.${uniqueTag}@bluehub.local`,
        password: 'Password123!',
        role: 'INVESTOR',
        fullName: 'Test Impact Investor',
      })
      .expect(201);
    createdUserIds.push(investorRes.body.user.id as string);

    const ownerToken = ownerRes.body.accessToken as string;
    const investorToken = investorRes.body.accessToken as string;

    // Investor cannot create a business or admin sector
    await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${investorToken}`)
      .send({ name: 'Nope' })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/sectors')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        slug: 'illegal-sector',
        name: 'Illegal',
        description: 'Not allowed for owner role',
        icon: 'ship',
        profileSchema: { version: 1, fields: [] },
      })
      .expect(403);

    // Fetch sector & category IDs
    const sectorsRes = await request(app.getHttpServer()).get('/api/v1/sectors').expect(200);
    const fisheries = (
      sectorsRes.body as Array<{
        id: string;
        slug: string;
        categories: Array<{ id: string }>;
      }>
    ).find((s) => s.slug === 'fisheries-aquaculture-mariculture')!;

    // Owner creates business with valid sectorData
    const bizRes = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: `Kilifi Oyster Co ${uniqueTag}`,
        description:
          'Sustainable coastal aquaculture enterprise farming oysters and seaweed in Kilifi.',
        sectorId: fisheries.id,
        categoryId: fisheries.categories[0]!.id,
        county: 'Kilifi',
        town: 'Kilifi',
        productsServices: ['Farmed Oysters'],
        sectorData: {
          primaryProducts: 'Farmed Oysters',
          monthlyProcessingCapacityKg: 2500,
          hasColdChain: true,
          distributionChannel: 'Local Coastal Markets',
        },
      })
      .expect(201);

    const businessId = bizRes.body.id as string;
    createdBusinessIds.push(businessId);
    expect(bizRes.body.dataPermission.visibility).toBe('PRIVATE');

    // Update profile + investment profile
    const profileUpdateRes = await request(app.getHttpServer())
      .put(`/api/v1/businesses/${businessId}/profile`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        growthObjectives: 'Expand hatchery lines by 2027',
        seekingFunding: true,
        fundingAmountMin: 1200000,
        fundingAmountMax: 2400000,
        fundingPurpose: 'Solar chilling equipment',
        partnershipInterests: ['Equipment Leasing'],
      })
      .expect(200);

    expect(profileUpdateRes.body.investmentProfile.seekingFunding).toBe(true);

    // Completeness calculation returns valid score
    const completenessRes = await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/completeness`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(completenessRes.body.scorePercent).toBeGreaterThan(50);

    // Cross-tenant isolation: Investor cannot read owner's private business endpoint directly
    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}`)
      .set('Authorization', `Bearer ${investorToken}`)
      .expect(403);

    // Cross-tenant isolation: Owner cannot read seeded Pwani business
    const seededBiz = await prisma.business.findUnique({
      where: { slug: 'pwani-cold-chain-seafood-demo' },
      select: { id: true },
    });
    expect(seededBiz).toBeTruthy();

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${seededBiz!.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(403);

    // Refresh cookie rotation works
    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', ownerCookies)
      .expect(200);
    expect(refreshRes.body.accessToken).toBeTruthy();

    // Old refresh cookie cannot be reused after rotation
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', ownerCookies)
      .expect(401);
  });
});

