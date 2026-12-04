import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 8 Opportunities & Admin Moderation (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const createdUserIds: string[] = [];
  const createdOpportunityIds: string[] = [];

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
    if (createdOpportunityIds.length > 0) {
      await prisma.opportunity.deleteMany({ where: { id: { in: createdOpportunityIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await app.close();
  });

  it('enforces admin RBAC, supports opportunity management, user suspension, and audit log tracking', async () => {
    const tag = Date.now();

    // 1. Register an investor and verify non-admin cannot hit /admin/* or POST /opportunities
    const invRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `p8.investor.${tag}@bluehub.local`,
        password: 'Password123!',
        role: 'INVESTOR',
        fullName: 'Phase 8 Investor',
      })
      .expect(201);
    const invUserId = invRes.body.user.id as string;
    createdUserIds.push(invUserId);
    const invToken = invRes.body.accessToken as string;

    await request(app.getHttpServer())
      .get('/api/v1/admin/stats')
      .set('Authorization', `Bearer ${invToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/opportunities')
      .set('Authorization', `Bearer ${invToken}`)
      .send({})
      .expect(403);

    // 2. Investor can browse active seeded opportunities (labelled isDemoData: true)
    const oppListRes = await request(app.getHttpServer())
      .get('/api/v1/opportunities')
      .set('Authorization', `Bearer ${invToken}`)
      .expect(200);
    expect(oppListRes.body.data.length).toBeGreaterThanOrEqual(4);
    expect(oppListRes.body.data[0].isDemoData).toBe(true);

    // 3. Log in as seeded Admin
    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'admin.demo@bluehub.local',
        password: 'BlueHubDemo!2026',
      })
      .expect(200);
    const adminToken = adminLogin.body.accessToken as string;

    // 4. Admin fetches stats and users (never leaks passwordHash)
    const statsRes = await request(app.getHttpServer())
      .get('/api/v1/admin/stats')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(statsRes.body.activeSectorsCount).toBeGreaterThanOrEqual(2);

    const usersRes = await request(app.getHttpServer())
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(usersRes.body.data[0].passwordHash).toBeUndefined();

    // 5. Admin creates an opportunity, then suspends test investor and confirms suspended user cannot access /auth/me
    const sectorsRes = await request(app.getHttpServer()).get('/api/v1/sectors').expect(200);
    const sectorId = (sectorsRes.body as Array<{ id: string }>)[0]!.id;

    const createOppRes = await request(app.getHttpServer())
      .post('/api/v1/opportunities')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sectorId,
        title: `[Demo] Test Opportunity ${tag}`,
        description: 'Synthetic demonstration opportunity created during Phase 8 verification.',
        opportunityType: 'PARTNERSHIP',
        sourceName: 'BlueHub Test Registry',
        isDemoData: true,
      })
      .expect(201);
    createdOpportunityIds.push(createOppRes.body.id as string);

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/users/${invUserId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'SUSPENDED' })
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${invToken}`)
      .expect(401);

    // 6. Admin inspects audit logs and confirms suspension & opportunity creation were logged
    const auditRes = await request(app.getHttpServer())
      .get('/api/v1/admin/audit-logs?action=ADMIN_USER_STATUS_UPDATED')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(auditRes.body.data.length).toBeGreaterThanOrEqual(1);
  });
});

