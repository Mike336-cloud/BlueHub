import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  BusinessVerificationStatus,
  OpportunityStatus,
  Prisma,
  SectorStatus,
  UserRole,
  UserStatus,
  VisibilityLevel,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { buildPaginatedResponse, PaginatedResponse } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';
import {
  AdminAuditLogsQueryDto,
  AdminBusinessesQueryDto,
  AdminUsersQueryDto,
  ModerateBusinessDto,
  UpdateUserStatusDto,
} from './dto/admin.dto';

export interface PlatformStatsView {
  usersTotal: number;
  businessOwnersCount: number;
  investorsCount: number;
  businessesTotal: number;
  discoverableBusinessesCount: number;
  demoBusinessesCount: number;
  activeSectorsCount: number;
  activeOpportunitiesCount: number;
  connectionRequestsCount: number;
  aiReportsCount: number;
}

export interface AdminUserView {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  onboardingCompleted: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  profile: { fullName: string; county: string | null } | null;
}

export interface AdminBusinessView {
  id: string;
  name: string;
  slug: string;
  county: string;
  stage: string;
  verificationStatus: BusinessVerificationStatus;
  isDemoData: boolean;
  archivedAt: Date | null;
  createdAt: Date;
  sector: { id: string; name: string };
  category: { id: string; name: string };
  dataPermission: { visibility: VisibilityLevel } | null;
}

export interface AuditLogView {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata: Prisma.JsonValue | null;
  ipAddress: string | null;
  createdAt: Date;
  actor: { id: string; email: string; role: UserRole } | null;
  business: { id: string; name: string } | null;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async getStats(): Promise<PlatformStatsView> {
    const [
      usersTotal,
      businessOwnersCount,
      investorsCount,
      businessesTotal,
      discoverableBusinessesCount,
      demoBusinessesCount,
      activeSectorsCount,
      activeOpportunitiesCount,
      connectionRequestsCount,
      aiReportsCount,
    ] = await this.prisma.$transaction([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { role: UserRole.BUSINESS_OWNER } }),
      this.prisma.user.count({ where: { role: UserRole.INVESTOR } }),
      this.prisma.business.count({ where: { archivedAt: null } }),
      this.prisma.business.count({
        where: {
          archivedAt: null,
          dataPermission: { is: { visibility: VisibilityLevel.DISCOVERABLE } },
        },
      }),
      this.prisma.business.count({ where: { archivedAt: null, isDemoData: true } }),
      this.prisma.sector.count({ where: { status: SectorStatus.ACTIVE } }),
      this.prisma.opportunity.count({ where: { status: OpportunityStatus.ACTIVE } }),
      this.prisma.connectionRequest.count(),
      this.prisma.aIReport.count(),
    ]);

    return {
      usersTotal,
      businessOwnersCount,
      investorsCount,
      businessesTotal,
      discoverableBusinessesCount,
      demoBusinessesCount,
      activeSectorsCount,
      activeOpportunitiesCount,
      connectionRequestsCount,
      aiReportsCount,
    };
  }

  async listUsers(query: AdminUsersQueryDto): Promise<PaginatedResponse<AdminUserView>> {
    const where: Prisma.UserWhereInput = {
      ...(query.role ? { role: query.role } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { email: { contains: query.search.trim(), mode: 'insensitive' } },
              {
                profile: {
                  is: { fullName: { contains: query.search.trim(), mode: 'insensitive' } },
                },
              },
            ],
          }
        : {}),
    };

    const skip = (query.page - 1) * query.limit;
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          onboardingCompleted: true,
          lastLoginAt: true,
          createdAt: true,
          profile: { select: { fullName: true, county: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return buildPaginatedResponse(rows, total, query.page, query.limit);
  }

  async updateUserStatus(
    targetUserId: string,
    actorUserId: string,
    dto: UpdateUserStatusDto,
  ): Promise<AdminUserView> {
    if (targetUserId === actorUserId && dto.status !== UserStatus.ACTIVE) {
      throw new BadRequestException('Administrators cannot suspend their own active account.');
    }

    const existing = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, status: true },
    });
    if (!existing) {
      throw new NotFoundException('User not found.');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: targetUserId },
        data: { status: dto.status },
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          onboardingCompleted: true,
          lastLoginAt: true,
          createdAt: true,
          profile: { select: { fullName: true, county: true } },
        },
      });

      if (dto.status === UserStatus.SUSPENDED) {
        await tx.refreshToken.updateMany({
          where: { userId: targetUserId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await this.auditService.log(
        {
          actorUserId,
          action: 'ADMIN_USER_STATUS_UPDATED',
          targetType: 'User',
          targetId: targetUserId,
          metadata: { previousStatus: existing.status, newStatus: dto.status },
        },
        tx,
      );

      return updated;
    });
  }

  async listBusinesses(
    query: AdminBusinessesQueryDto,
  ): Promise<PaginatedResponse<AdminBusinessView>> {
    const where: Prisma.BusinessWhereInput = {
      ...(query.sectorId ? { sectorId: query.sectorId } : {}),
      ...(query.verificationStatus ? { verificationStatus: query.verificationStatus } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search.trim(), mode: 'insensitive' } },
              { county: { contains: query.search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const skip = (query.page - 1) * query.limit;
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.business.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        select: {
          id: true,
          name: true,
          slug: true,
          county: true,
          stage: true,
          verificationStatus: true,
          isDemoData: true,
          archivedAt: true,
          createdAt: true,
          sector: { select: { id: true, name: true } },
          category: { select: { id: true, name: true } },
          dataPermission: { select: { visibility: true } },
        },
      }),
      this.prisma.business.count({ where }),
    ]);

    return buildPaginatedResponse(rows, total, query.page, query.limit);
  }

  async moderateBusiness(
    businessId: string,
    actorUserId: string,
    dto: ModerateBusinessDto,
  ): Promise<AdminBusinessView> {
    const existing = await this.prisma.business.findUnique({
      where: { id: businessId },
      select: { id: true, verificationStatus: true, archivedAt: true },
    });
    if (!existing) {
      throw new NotFoundException('Business not found.');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.business.update({
        where: { id: businessId },
        data: {
          ...(dto.verificationStatus !== undefined
            ? { verificationStatus: dto.verificationStatus }
            : {}),
          ...(dto.archived !== undefined
            ? { archivedAt: dto.archived ? new Date() : null }
            : {}),
        },
        select: {
          id: true,
          name: true,
          slug: true,
          county: true,
          stage: true,
          verificationStatus: true,
          isDemoData: true,
          archivedAt: true,
          createdAt: true,
          sector: { select: { id: true, name: true } },
          category: { select: { id: true, name: true } },
          dataPermission: { select: { visibility: true } },
        },
      });

      await this.auditService.log(
        {
          actorUserId,
          businessId,
          action: 'ADMIN_BUSINESS_MODERATED',
          targetType: 'Business',
          targetId: businessId,
          metadata: {
            verificationStatus: updated.verificationStatus,
            archived: Boolean(updated.archivedAt),
            reason: dto.reason ?? null,
          },
        },
        tx,
      );

      return updated;
    });
  }

  async listAuditLogs(
    query: AdminAuditLogsQueryDto,
  ): Promise<PaginatedResponse<AuditLogView>> {
    const where: Prisma.AuditLogWhereInput = {
      ...(query.action
        ? { action: { contains: query.action.trim(), mode: 'insensitive' } }
        : {}),
      ...(query.businessId ? { businessId: query.businessId } : {}),
      ...(query.actorUserId ? { actorUserId: query.actorUserId } : {}),
    };

    const skip = (query.page - 1) * query.limit;
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        select: {
          id: true,
          action: true,
          targetType: true,
          targetId: true,
          metadata: true,
          ipAddress: true,
          createdAt: true,
          actor: { select: { id: true, email: true, role: true } },
          business: { select: { id: true, name: true } },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return buildPaginatedResponse(rows, total, query.page, query.limit);
  }
}

