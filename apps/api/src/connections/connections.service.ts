import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BusinessMemberRole,
  ConnectionStatus,
  ShareGrantStatus,
  VisibilityLevel,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { BusinessesService } from '../businesses/businesses.service';
import { AuthenticatedUser } from '../common/decorators/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';
import { CreateConnectionRequestDto, RespondConnectionDto } from './dto/connections.dto';

export interface BusinessConnectionRequestView {
  id: string;
  businessId: string;
  status: ConnectionStatus;
  message: string;
  responseNote: string | null;
  respondedAt: Date | null;
  isDemoData: boolean;
  createdAt: Date;
  investor: {
    id: string;
    organizationName: string;
    investorType: string;
    county: string | null;
    bio: string | null;
  };
}

export interface InvestorConnectionRequestView {
  id: string;
  businessId: string;
  status: ConnectionStatus;
  message: string;
  responseNote: string | null;
  respondedAt: Date | null;
  isDemoData: boolean;
  createdAt: Date;
  business: {
    id: string;
    name: string;
    county: string;
    town: string | null;
    stage: string;
    sectorName: string;
    categoryName: string;
  };
}

@Injectable()
export class ConnectionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly businessesService: BusinessesService,
    private readonly auditService: AuditService,
  ) {}

  async listForBusiness(
    businessId: string,
    user: AuthenticatedUser,
  ): Promise<BusinessConnectionRequestView[]> {
    await this.businessesService.assertMemberAccess(businessId, user);

    const rows = await this.prisma.connectionRequest.findMany({
      where: { businessId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        businessId: true,
        status: true,
        message: true,
        responseNote: true,
        respondedAt: true,
        isDemoData: true,
        createdAt: true,
        investorProfile: {
          select: {
            id: true,
            organizationName: true,
            investorType: true,
            county: true,
            bio: true,
          },
        },
      },
    });

    return rows.map((r) => ({
      id: r.id,
      businessId: r.businessId,
      status: r.status,
      message: r.message,
      responseNote: r.responseNote,
      respondedAt: r.respondedAt,
      isDemoData: r.isDemoData,
      createdAt: r.createdAt,
      investor: r.investorProfile,
    }));
  }

  async respondToRequest(
    businessId: string,
    requestId: string,
    user: AuthenticatedUser,
    dto: RespondConnectionDto,
  ): Promise<BusinessConnectionRequestView> {
    await this.businessesService.assertMemberAccess(businessId, user, [
      BusinessMemberRole.OWNER,
      BusinessMemberRole.MANAGER,
    ]);

    const existing = await this.prisma.connectionRequest.findFirst({
      where: { id: requestId, businessId },
      include: {
        business: { select: { name: true } },
        investorProfile: {
          select: {
            id: true,
            userId: true,
            organizationName: true,
            investorType: true,
            county: true,
            bio: true,
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException('Connection request not found for this business.');
    }

    if (existing.status !== ConnectionStatus.PENDING) {
      throw new BadRequestException(
        `Cannot respond to a connection request in status ${existing.status}.`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.connectionRequest.update({
        where: { id: requestId },
        data: {
          status: dto.status,
          responseNote: dto.responseNote?.trim() ?? null,
          respondedAt: new Date(),
        },
      });

      if (dto.status === ConnectionStatus.ACCEPTED && dto.grantScopes && dto.grantScopes.length > 0) {
        await tx.dataShareGrant.upsert({
          where: {
            businessId_investorProfileId: {
              businessId,
              investorProfileId: existing.investorProfile.id,
            },
          },
          update: {
            scopes: dto.grantScopes,
            status: ShareGrantStatus.ACTIVE,
            grantedByUserId: user.id,
            grantedAt: new Date(),
            revokedAt: null,
          },
          create: {
            businessId,
            investorProfileId: existing.investorProfile.id,
            grantedByUserId: user.id,
            scopes: dto.grantScopes,
            status: ShareGrantStatus.ACTIVE,
            notes: 'Granted upon connection acceptance.',
          },
        });
      }

      await tx.notification.create({
        data: {
          userId: existing.investorProfile.userId,
          type: 'CONNECTION_REQUEST_RESPONDED',
          title: `Connection request ${dto.status.toLowerCase()}`,
          body: `${existing.business.name} ${dto.status.toLowerCase()} your connection request.`,
          metadata: { businessId, requestId, status: dto.status },
        },
      });

      await this.auditService.log(
        {
          actorUserId: user.id,
          businessId,
          action: 'CONNECTION_REQUEST_RESPONDED',
          targetType: 'ConnectionRequest',
          targetId: requestId,
          metadata: {
            status: dto.status,
            investorProfileId: existing.investorProfile.id,
            grantedScopes: dto.grantScopes ?? [],
          },
        },
        tx,
      );

      return saved;
    });

    return {
      id: updated.id,
      businessId: updated.businessId,
      status: updated.status,
      message: updated.message,
      responseNote: updated.responseNote,
      respondedAt: updated.respondedAt,
      isDemoData: updated.isDemoData,
      createdAt: updated.createdAt,
      investor: {
        id: existing.investorProfile.id,
        organizationName: existing.investorProfile.organizationName,
        investorType: existing.investorProfile.investorType,
        county: existing.investorProfile.county,
        bio: existing.investorProfile.bio,
      },
    };
  }

  async createInvestorRequest(
    user: AuthenticatedUser,
    dto: CreateConnectionRequestDto,
  ): Promise<InvestorConnectionRequestView> {
    const investor = await this.prisma.investorProfile.findUnique({
      where: { userId: user.id },
      select: { id: true, organizationName: true },
    });
    if (!investor) {
      throw new BadRequestException(
        'Please complete your investor profile before sending connection requests.',
      );
    }

    const business = await this.prisma.business.findFirst({
      where: {
        id: dto.businessId,
        archivedAt: null,
      },
      include: {
        dataPermission: { select: { visibility: true } },
        sector: { select: { name: true } },
        category: { select: { name: true } },
        members: {
          where: { memberRole: BusinessMemberRole.OWNER },
          select: { userId: true },
        },
      },
    });

    if (!business) {
      throw new NotFoundException('Enterprise not found.');
    }

    if (business.dataPermission?.visibility !== VisibilityLevel.DISCOVERABLE) {
      throw new ForbiddenException('Enterprise is not open for discovery connections.');
    }

    const duplicate = await this.prisma.connectionRequest.findFirst({
      where: {
        businessId: business.id,
        investorProfileId: investor.id,
        status: { in: [ConnectionStatus.PENDING, ConnectionStatus.ACCEPTED] },
      },
      select: { id: true, status: true },
    });
    if (duplicate) {
      throw new ConflictException(
        `A ${duplicate.status.toLowerCase()} connection request already exists for this enterprise.`,
      );
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const req = await tx.connectionRequest.create({
        data: {
          businessId: business.id,
          investorProfileId: investor.id,
          status: ConnectionStatus.PENDING,
          message: dto.message.trim(),
          isDemoData: false,
        },
      });

      if (business.members.length > 0) {
        await tx.notification.createMany({
          data: business.members.map((m) => ({
            userId: m.userId,
            type: 'CONNECTION_REQUEST_RECEIVED',
            title: 'New investor connection request',
            body: `${investor.organizationName} expressed interest in ${business.name}.`,
            metadata: { businessId: business.id, requestId: req.id },
          })),
        });
      }

      await this.auditService.log(
        {
          actorUserId: user.id,
          businessId: business.id,
          action: 'CONNECTION_REQUEST_CREATED',
          targetType: 'ConnectionRequest',
          targetId: req.id,
          metadata: { investorProfileId: investor.id },
        },
        tx,
      );

      return req;
    });

    return {
      id: created.id,
      businessId: created.businessId,
      status: created.status,
      message: created.message,
      responseNote: created.responseNote,
      respondedAt: created.respondedAt,
      isDemoData: created.isDemoData,
      createdAt: created.createdAt,
      business: {
        id: business.id,
        name: business.name,
        county: business.county,
        town: business.town,
        stage: business.stage,
        sectorName: business.sector.name,
        categoryName: business.category.name,
      },
    };
  }

  async listForInvestor(userId: string): Promise<InvestorConnectionRequestView[]> {
    const investor = await this.prisma.investorProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!investor) {
      return [];
    }

    const rows = await this.prisma.connectionRequest.findMany({
      where: { investorProfileId: investor.id },
      orderBy: { createdAt: 'desc' },
      include: {
        business: {
          select: {
            id: true,
            name: true,
            county: true,
            town: true,
            stage: true,
            sector: { select: { name: true } },
            category: { select: { name: true } },
          },
        },
      },
    });

    return rows.map((r) => ({
      id: r.id,
      businessId: r.businessId,
      status: r.status,
      message: r.message,
      responseNote: r.responseNote,
      respondedAt: r.respondedAt,
      isDemoData: r.isDemoData,
      createdAt: r.createdAt,
      business: {
        id: r.business.id,
        name: r.business.name,
        county: r.business.county,
        town: r.business.town,
        stage: r.business.stage,
        sectorName: r.business.sector.name,
        categoryName: r.business.category.name,
      },
    }));
  }

  async withdrawInvestorRequest(
    requestId: string,
    user: AuthenticatedUser,
  ): Promise<InvestorConnectionRequestView> {
    const investor = await this.prisma.investorProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    if (!investor) {
      throw new ForbiddenException('Investor profile not found.');
    }

    const existing = await this.prisma.connectionRequest.findFirst({
      where: { id: requestId, investorProfileId: investor.id },
      include: {
        business: {
          select: {
            id: true,
            name: true,
            county: true,
            town: true,
            stage: true,
            sector: { select: { name: true } },
            category: { select: { name: true } },
          },
        },
      },
    });
    if (!existing) {
      throw new NotFoundException('Connection request not found.');
    }

    if (existing.status !== ConnectionStatus.PENDING) {
      throw new BadRequestException(
        `Only PENDING requests can be withdrawn (current status: ${existing.status}).`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.connectionRequest.update({
        where: { id: requestId },
        data: { status: ConnectionStatus.WITHDRAWN },
      });
      await this.auditService.log(
        {
          actorUserId: user.id,
          businessId: existing.businessId,
          action: 'CONNECTION_REQUEST_WITHDRAWN',
          targetType: 'ConnectionRequest',
          targetId: requestId,
        },
        tx,
      );
      return saved;
    });

    return {
      id: updated.id,
      businessId: updated.businessId,
      status: updated.status,
      message: updated.message,
      responseNote: updated.responseNote,
      respondedAt: updated.respondedAt,
      isDemoData: updated.isDemoData,
      createdAt: updated.createdAt,
      business: {
        id: existing.business.id,
        name: existing.business.name,
        county: existing.business.county,
        town: existing.business.town,
        stage: existing.business.stage,
        sectorName: existing.business.sector.name,
        categoryName: existing.business.category.name,
      },
    };
  }
}
