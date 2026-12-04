import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserRole, UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';

export interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

export interface SanitizedUserView {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  onboardingCompleted: boolean;
  createdAt: Date;
  profile: {
    fullName: string;
    phone: string | null;
    county: string | null;
    town: string | null;
    bio: string | null;
  } | null;
}

export interface AuthSessionResult {
  user: SanitizedUserView;
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
  ) {}

  private hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  private getRefreshExpiryDate(): Date {
    const days = this.configService.get<number>('JWT_REFRESH_EXPIRES_DAYS') ?? 7;
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  }

  private signAccessToken(user: { id: string; email: string; role: UserRole }): string {
    const expiresIn = this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') ?? '15m';
    return this.jwtService.sign(
      { sub: user.id, email: user.email, role: user.role },
      {
        secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: expiresIn as `${number}${'s' | 'm' | 'h' | 'd'}`,
      },
    );
  }

  async register(dto: RegisterDto, meta: RequestMeta): Promise<AuthSessionResult> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const rawRefreshToken = randomBytes(48).toString('hex');
    const tokenHash = this.hashToken(rawRefreshToken);
    const familyId = randomUUID();

    const createdUser = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          role: dto.role,
          status: UserStatus.ACTIVE,
          onboardingCompleted: false,
          profile: {
            create: {
              fullName: dto.fullName.trim(),
              phone: dto.phone?.trim() ?? null,
              county: dto.county?.trim() ?? null,
              town: dto.town?.trim() ?? null,
            },
          },
        },
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          onboardingCompleted: true,
          createdAt: true,
          profile: {
            select: {
              fullName: true,
              phone: true,
              county: true,
              town: true,
              bio: true,
            },
          },
        },
      });

      await tx.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash,
          familyId,
          expiresAt: this.getRefreshExpiryDate(),
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });

      await this.auditService.log(
        {
          actorUserId: user.id,
          action: 'USER_REGISTERED',
          targetType: 'User',
          targetId: user.id,
          metadata: { role: user.role },
          ipAddress: meta.ipAddress,
        },
        tx,
      );

      return user;
    });

    const accessToken = this.signAccessToken(createdUser);
    return { user: createdUser, accessToken, refreshToken: rawRefreshToken };
  }

  async login(dto: LoginDto, meta: RequestMeta): Promise<AuthSessionResult> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        role: true,
        status: true,
        onboardingCompleted: true,
        createdAt: true,
        profile: {
          select: {
            fullName: true,
            phone: true,
            county: true,
            town: true,
            bio: true,
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const passwordValid = await argon2.verify(user.passwordHash, dto.password);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (user.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException('Account is suspended or pending verification.');
    }

    const rawRefreshToken = randomBytes(48).toString('hex');
    const tokenHash = this.hashToken(rawRefreshToken);
    const familyId = randomUUID();

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });

      await tx.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash,
          familyId,
          expiresAt: this.getRefreshExpiryDate(),
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });

      await this.auditService.log(
        {
          actorUserId: user.id,
          action: 'AUTH_LOGIN',
          targetType: 'User',
          targetId: user.id,
          ipAddress: meta.ipAddress,
        },
        tx,
      );
    });

    const accessToken = this.signAccessToken(user);
    const sanitized: SanitizedUserView = {
      id: user.id,
      email: user.email,
      role: user.role,
      status: user.status,
      onboardingCompleted: user.onboardingCompleted,
      createdAt: user.createdAt,
      profile: user.profile,
    };

    return { user: sanitized, accessToken, refreshToken: rawRefreshToken };
  }

  async refresh(rawRefreshToken: string | undefined, meta: RequestMeta): Promise<AuthSessionResult> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token is missing.');
    }

    const tokenHash = this.hashToken(rawRefreshToken);
    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            status: true,
            onboardingCompleted: true,
            createdAt: true,
            profile: {
              select: {
                fullName: true,
                phone: true,
                county: true,
                town: true,
                bio: true,
              },
            },
          },
        },
      },
    });

    if (!existing) {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    if (existing.revokedAt) {
      await this.prisma.$transaction(async (tx) => {
        await tx.refreshToken.updateMany({
          where: { familyId: existing.familyId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        await this.auditService.log(
          {
            actorUserId: existing.userId,
            action: 'AUTH_REFRESH_REUSE_DETECTED',
            targetType: 'RefreshToken',
            targetId: existing.id,
            ipAddress: meta.ipAddress,
          },
          tx,
        );
      });
      throw new UnauthorizedException('Refresh token has been revoked.');
    }

    if (existing.expiresAt <= new Date()) {
      throw new UnauthorizedException('Refresh token has expired.');
    }

    if (existing.user.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException('Account is not active.');
    }

    const nextRawToken = randomBytes(48).toString('hex');
    const nextTokenHash = this.hashToken(nextRawToken);

    await this.prisma.$transaction(async (tx) => {
      await tx.refreshToken.update({
        where: { id: existing.id },
        data: { revokedAt: new Date() },
      });

      await tx.refreshToken.create({
        data: {
          userId: existing.userId,
          tokenHash: nextTokenHash,
          familyId: existing.familyId,
          expiresAt: this.getRefreshExpiryDate(),
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });
    });

    const accessToken = this.signAccessToken(existing.user);
    return {
      user: existing.user,
      accessToken,
      refreshToken: nextRawToken,
    };
  }

  async logout(
    rawRefreshToken: string | undefined,
    actorUserId: string | undefined,
    meta: RequestMeta,
  ): Promise<void> {
    if (rawRefreshToken) {
      const tokenHash = this.hashToken(rawRefreshToken);
      const token = await this.prisma.refreshToken.findUnique({
        where: { tokenHash },
        select: { id: true, userId: true, revokedAt: true },
      });
      if (token && !token.revokedAt) {
        await this.prisma.refreshToken.update({
          where: { id: token.id },
          data: { revokedAt: new Date() },
        });
      }
      if (token || actorUserId) {
        await this.auditService.log({
          actorUserId: actorUserId ?? token?.userId,
          action: 'AUTH_LOGOUT',
          targetType: 'User',
          targetId: actorUserId ?? token?.userId ?? 'unknown',
          ipAddress: meta.ipAddress,
        });
      }
    }
  }

  async getSessionSummary(userId: string): Promise<{
    user: SanitizedUserView;
    businesses: Array<{ id: string; name: string; slug: string; memberRole: string }>;
    hasInvestorProfile: boolean;
  }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        onboardingCompleted: true,
        createdAt: true,
        profile: {
          select: {
            fullName: true,
            phone: true,
            county: true,
            town: true,
            bio: true,
          },
        },
        businessMembers: {
          where: { business: { archivedAt: null } },
          select: {
            memberRole: true,
            business: {
              select: { id: true, name: true, slug: true },
            },
          },
        },
        investorProfile: {
          select: { id: true },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found.');
    }

    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        status: user.status,
        onboardingCompleted: user.onboardingCompleted,
        createdAt: user.createdAt,
        profile: user.profile,
      },
      businesses: user.businessMembers.map((m) => ({
        id: m.business.id,
        name: m.business.name,
        slug: m.business.slug,
        memberRole: m.memberRole,
      })),
      hasInvestorProfile: Boolean(user.investorProfile),
    };
  }
}

