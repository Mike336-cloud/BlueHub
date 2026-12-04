import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { SanitizedUserView } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateUserProfileDto } from './dto/users.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async getMe(userId: string): Promise<SanitizedUserView> {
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
      },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    return user;
  }

  async updateMyProfile(userId: string, dto: UpdateUserProfileDto): Promise<SanitizedUserView> {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, profile: { select: { fullName: true } } },
    });

    if (!existing) {
      throw new NotFoundException('User not found.');
    }

    await this.prisma.userProfile.upsert({
      where: { userId },
      update: {
        ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone.trim() || null } : {}),
        ...(dto.county !== undefined ? { county: dto.county.trim() || null } : {}),
        ...(dto.town !== undefined ? { town: dto.town.trim() || null } : {}),
        ...(dto.bio !== undefined ? { bio: dto.bio.trim() || null } : {}),
      },
      create: {
        userId,
        fullName: dto.fullName?.trim() ?? existing.profile?.fullName ?? 'BlueHub User',
        phone: dto.phone?.trim() ?? null,
        county: dto.county?.trim() ?? null,
        town: dto.town?.trim() ?? null,
        bio: dto.bio?.trim() ?? null,
      },
    });

    return this.getMe(userId);
  }

  async completeOnboarding(userId: string): Promise<SanitizedUserView> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        onboardingCompleted: true,
        businessMembers: {
          where: { business: { archivedAt: null } },
          select: { id: true },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    if (user.role === UserRole.BUSINESS_OWNER && user.businessMembers.length === 0) {
      throw new BadRequestException(
        'Business owners must create a business profile before completing onboarding.',
      );
    }

    if (!user.onboardingCompleted) {
      await this.prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: userId },
          data: { onboardingCompleted: true },
        });
        await this.auditService.log(
          {
            actorUserId: userId,
            action: 'USER_ONBOARDING_COMPLETED',
            targetType: 'User',
            targetId: userId,
          },
          tx,
        );
      });
    }

    return this.getMe(userId);
  }
}

