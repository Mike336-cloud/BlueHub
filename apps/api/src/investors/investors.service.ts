import { BadRequestException, Injectable } from '@nestjs/common';
import { BusinessStage, Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthenticatedUser } from '../common/decorators/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertInvestorProfileDto } from './dto/investors.dto';

export interface InvestorProfileView {
  id: string;
  userId: string;
  organizationName: string;
  investorType: string;
  bio: string | null;
  county: string | null;
  websiteUrl: string | null;
  isDemoData: boolean;
  preferredSectors: Array<{ id: string; slug: string; name: string }>;
  preference: {
    preferredCounties: string[];
    preferredStages: BusinessStage[];
    minTicketKes: number | null;
    maxTicketKes: number | null;
    partnershipTypes: string[];
    investmentThesis: string | null;
  } | null;
}

@Injectable()
export class InvestorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async getMyProfile(userId: string): Promise<InvestorProfileView | null> {
    const profile = await this.prisma.investorProfile.findUnique({
      where: { userId },
      include: {
        preference: true,
        sectorPreferences: {
          include: {
            sector: {
              select: { id: true, slug: true, name: true },
            },
          },
        },
      },
    });

    if (!profile) {
      return null;
    }

    return {
      id: profile.id,
      userId: profile.userId,
      organizationName: profile.organizationName,
      investorType: profile.investorType,
      bio: profile.bio,
      county: profile.county,
      websiteUrl: profile.websiteUrl,
      isDemoData: profile.isDemoData,
      preferredSectors: profile.sectorPreferences.map((sp) => sp.sector),
      preference: profile.preference
        ? {
            preferredCounties: profile.preference.preferredCounties,
            preferredStages: profile.preference.preferredStages,
            minTicketKes: profile.preference.minTicketKes
              ? Number(profile.preference.minTicketKes.toFixed(2))
              : null,
            maxTicketKes: profile.preference.maxTicketKes
              ? Number(profile.preference.maxTicketKes.toFixed(2))
              : null,
            partnershipTypes: profile.preference.partnershipTypes,
            investmentThesis: profile.preference.investmentThesis,
          }
        : null,
    };
  }

  async upsertMyProfile(
    user: AuthenticatedUser,
    dto: UpsertInvestorProfileDto,
  ): Promise<InvestorProfileView> {
    if (
      dto.minTicketKes !== undefined &&
      dto.maxTicketKes !== undefined &&
      dto.minTicketKes > dto.maxTicketKes
    ) {
      throw new BadRequestException('minTicketKes cannot exceed maxTicketKes.');
    }

    const sectorIds = Array.from(new Set(dto.preferredSectorIds ?? []));
    if (sectorIds.length > 0) {
      const count = await this.prisma.sector.count({
        where: { id: { in: sectorIds } },
      });
      if (count !== sectorIds.length) {
        throw new BadRequestException('One or more preferredSectorIds do not exist.');
      }
    }

    await this.prisma.$transaction(async (tx) => {
      const profile = await tx.investorProfile.upsert({
        where: { userId: user.id },
        update: {
          organizationName: dto.organizationName.trim(),
          investorType: dto.investorType.trim(),
          bio: dto.bio?.trim() ?? null,
          county: dto.county?.trim() ?? null,
          websiteUrl: dto.websiteUrl?.trim() ?? null,
        },
        create: {
          userId: user.id,
          organizationName: dto.organizationName.trim(),
          investorType: dto.investorType.trim(),
          bio: dto.bio?.trim() ?? null,
          county: dto.county?.trim() ?? null,
          websiteUrl: dto.websiteUrl?.trim() ?? null,
          isDemoData: false,
        },
      });

      await tx.investmentPreference.upsert({
        where: { investorProfileId: profile.id },
        update: {
          preferredCounties: (dto.preferredCounties ?? []).map((c) => c.trim()).filter(Boolean),
          preferredStages: dto.preferredStages ?? [],
          minTicketKes:
            dto.minTicketKes !== undefined
              ? new Prisma.Decimal(dto.minTicketKes.toFixed(2))
              : null,
          maxTicketKes:
            dto.maxTicketKes !== undefined
              ? new Prisma.Decimal(dto.maxTicketKes.toFixed(2))
              : null,
          partnershipTypes: (dto.partnershipTypes ?? []).map((p) => p.trim()).filter(Boolean),
          investmentThesis: dto.investmentThesis?.trim() ?? null,
        },
        create: {
          investorProfileId: profile.id,
          preferredCounties: (dto.preferredCounties ?? []).map((c) => c.trim()).filter(Boolean),
          preferredStages: dto.preferredStages ?? [],
          minTicketKes:
            dto.minTicketKes !== undefined
              ? new Prisma.Decimal(dto.minTicketKes.toFixed(2))
              : null,
          maxTicketKes:
            dto.maxTicketKes !== undefined
              ? new Prisma.Decimal(dto.maxTicketKes.toFixed(2))
              : null,
          partnershipTypes: (dto.partnershipTypes ?? []).map((p) => p.trim()).filter(Boolean),
          investmentThesis: dto.investmentThesis?.trim() ?? null,
        },
      });

      await tx.investorSectorPreference.deleteMany({
        where: { investorProfileId: profile.id },
      });

      if (sectorIds.length > 0) {
        await tx.investorSectorPreference.createMany({
          data: sectorIds.map((sectorId) => ({
            investorProfileId: profile.id,
            sectorId,
          })),
        });
      }

      await tx.user.update({
        where: { id: user.id },
        data: { onboardingCompleted: true },
      });

      await this.auditService.log(
        {
          actorUserId: user.id,
          action: 'INVESTOR_PROFILE_UPDATED',
          targetType: 'InvestorProfile',
          targetId: profile.id,
          metadata: { preferredSectorCount: sectorIds.length },
        },
        tx,
      );
    });

    return (await this.getMyProfile(user.id))!;
  }
}

