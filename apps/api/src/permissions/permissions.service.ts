import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { BusinessMemberRole, Prisma, ShareGrantStatus, VisibilityLevel } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { BusinessesService } from '../businesses/businesses.service';
import { AuthenticatedUser } from '../common/decorators/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';
import { CreateShareGrantDto, UpdateDataPermissionDto } from './dto/permissions.dto';

export interface PermissionsOverviewView {
  permission: {
    id: string;
    businessId: string;
    visibility: VisibilityLevel;
    shareFinancialSummary: boolean;
    shareOperationalMetrics: boolean;
    shareFundingNeeds: boolean;
    shareContactDetails: boolean;
    updatedAt: Date;
  };
  grants: Array<{
    id: string;
    investorProfileId: string;
    organizationName: string;
    investorType: string;
    scopes: string[];
    status: ShareGrantStatus;
    notes: string | null;
    grantedAt: Date;
    revokedAt: Date | null;
  }>;
  history: Array<{
    id: string;
    action: string;
    targetType: string;
    targetId: string;
    metadata: Prisma.JsonValue | null;
    createdAt: Date;
  }>;
}

@Injectable()
export class PermissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly businessesService: BusinessesService,
    private readonly auditService: AuditService,
  ) {}

  async getOverview(
    businessId: string,
    user: AuthenticatedUser,
  ): Promise<PermissionsOverviewView> {
    await this.businessesService.assertMemberAccess(businessId, user);

    const permission = await this.prisma.dataPermission.upsert({
      where: { businessId },
      update: {},
      create: {
        businessId,
        visibility: VisibilityLevel.PRIVATE,
        shareFinancialSummary: false,
        shareOperationalMetrics: false,
        shareFundingNeeds: true,
        shareContactDetails: false,
      },
      select: {
        id: true,
        businessId: true,
        visibility: true,
        shareFinancialSummary: true,
        shareOperationalMetrics: true,
        shareFundingNeeds: true,
        shareContactDetails: true,
        updatedAt: true,
      },
    });

    const grants = await this.prisma.dataShareGrant.findMany({
      where: { businessId },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        investorProfileId: true,
        scopes: true,
        status: true,
        notes: true,
        grantedAt: true,
        revokedAt: true,
        investorProfile: {
          select: {
            organizationName: true,
            investorType: true,
          },
        },
      },
    });

    const history = await this.prisma.auditLog.findMany({
      where: {
        businessId,
        action: {
          in: [
            'DATA_PERMISSION_UPDATED',
            'DATA_SHARE_GRANT_ISSUED',
            'DATA_SHARE_GRANT_REVOKED',
          ],
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
      select: {
        id: true,
        action: true,
        targetType: true,
        targetId: true,
        metadata: true,
        createdAt: true,
      },
    });

    return {
      permission,
      grants: grants.map((g) => ({
        id: g.id,
        investorProfileId: g.investorProfileId,
        organizationName: g.investorProfile.organizationName,
        investorType: g.investorProfile.investorType,
        scopes: g.scopes,
        status: g.status,
        notes: g.notes,
        grantedAt: g.grantedAt,
        revokedAt: g.revokedAt,
      })),
      history,
    };
  }

  async updatePermissions(
    businessId: string,
    user: AuthenticatedUser,
    dto: UpdateDataPermissionDto,
  ): Promise<PermissionsOverviewView> {
    await this.businessesService.assertMemberAccess(businessId, user, [
      BusinessMemberRole.OWNER,
      BusinessMemberRole.MANAGER,
    ]);

    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.dataPermission.upsert({
        where: { businessId },
        update: {
          ...(dto.visibility !== undefined ? { visibility: dto.visibility } : {}),
          ...(dto.shareFinancialSummary !== undefined
            ? { shareFinancialSummary: dto.shareFinancialSummary }
            : {}),
          ...(dto.shareOperationalMetrics !== undefined
            ? { shareOperationalMetrics: dto.shareOperationalMetrics }
            : {}),
          ...(dto.shareFundingNeeds !== undefined
            ? { shareFundingNeeds: dto.shareFundingNeeds }
            : {}),
          ...(dto.shareContactDetails !== undefined
            ? { shareContactDetails: dto.shareContactDetails }
            : {}),
        },
        create: {
          businessId,
          visibility: dto.visibility ?? VisibilityLevel.PRIVATE,
          shareFinancialSummary: dto.shareFinancialSummary ?? false,
          shareOperationalMetrics: dto.shareOperationalMetrics ?? false,
          shareFundingNeeds: dto.shareFundingNeeds ?? true,
          shareContactDetails: dto.shareContactDetails ?? false,
        },
      });

      await this.auditService.log(
        {
          actorUserId: user.id,
          businessId,
          action: 'DATA_PERMISSION_UPDATED',
          targetType: 'DataPermission',
          targetId: updated.id,
          metadata: {
            visibility: updated.visibility,
            shareFinancialSummary: updated.shareFinancialSummary,
            shareOperationalMetrics: updated.shareOperationalMetrics,
            shareFundingNeeds: updated.shareFundingNeeds,
            shareContactDetails: updated.shareContactDetails,
          },
        },
        tx,
      );
    });

    return this.getOverview(businessId, user);
  }

  async issueShareGrant(
    businessId: string,
    user: AuthenticatedUser,
    dto: CreateShareGrantDto,
  ): Promise<PermissionsOverviewView> {
    await this.businessesService.assertMemberAccess(businessId, user, [
      BusinessMemberRole.OWNER,
      BusinessMemberRole.MANAGER,
    ]);

    const investor = await this.prisma.investorProfile.findUnique({
      where: { id: dto.investorProfileId },
      select: { id: true, userId: true, organizationName: true },
    });
    if (!investor) {
      throw new BadRequestException('Investor profile not found.');
    }

    await this.prisma.$transaction(async (tx) => {
      const grant = await tx.dataShareGrant.upsert({
        where: {
          businessId_investorProfileId: {
            businessId,
            investorProfileId: investor.id,
          },
        },
        update: {
          scopes: dto.scopes,
          status: ShareGrantStatus.ACTIVE,
          grantedByUserId: user.id,
          grantedAt: new Date(),
          revokedAt: null,
          notes: dto.notes?.trim() ?? null,
        },
        create: {
          businessId,
          investorProfileId: investor.id,
          grantedByUserId: user.id,
          scopes: dto.scopes,
          status: ShareGrantStatus.ACTIVE,
          notes: dto.notes?.trim() ?? null,
        },
      });

      await tx.notification.create({
        data: {
          userId: investor.userId,
          type: 'DATA_SHARE_GRANT_ISSUED',
          title: 'New enterprise data shared with you',
          body: `Data access scopes (${dto.scopes.join(', ')}) were granted to ${investor.organizationName}.`,
          metadata: { businessId, grantId: grant.id },
        },
      });

      await this.auditService.log(
        {
          actorUserId: user.id,
          businessId,
          action: 'DATA_SHARE_GRANT_ISSUED',
          targetType: 'DataShareGrant',
          targetId: grant.id,
          metadata: {
            investorProfileId: investor.id,
            scopes: dto.scopes,
          },
        },
        tx,
      );
    });

    return this.getOverview(businessId, user);
  }

  async revokeShareGrant(
    businessId: string,
    grantId: string,
    user: AuthenticatedUser,
  ): Promise<PermissionsOverviewView> {
    await this.businessesService.assertMemberAccess(businessId, user, [
      BusinessMemberRole.OWNER,
      BusinessMemberRole.MANAGER,
    ]);

    const grant = await this.prisma.dataShareGrant.findFirst({
      where: { id: grantId, businessId },
      select: { id: true, investorProfileId: true, status: true },
    });
    if (!grant) {
      throw new NotFoundException('Data share grant not found for this business.');
    }

    if (grant.status !== ShareGrantStatus.REVOKED) {
      await this.prisma.$transaction(async (tx) => {
        await tx.dataShareGrant.update({
          where: { id: grantId },
          data: {
            status: ShareGrantStatus.REVOKED,
            revokedAt: new Date(),
          },
        });

        await this.auditService.log(
          {
            actorUserId: user.id,
            businessId,
            action: 'DATA_SHARE_GRANT_REVOKED',
            targetType: 'DataShareGrant',
            targetId: grantId,
            metadata: { investorProfileId: grant.investorProfileId },
          },
          tx,
        );
      });
    }

    return this.getOverview(businessId, user);
  }
}

