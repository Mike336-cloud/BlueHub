import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OpportunityStatus, OpportunityType, Prisma, UserRole } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../common/decorators/auth.decorators';
import { buildPaginatedResponse, PaginatedResponse } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateOpportunityDto,
  ListOpportunitiesQueryDto,
  UpdateOpportunityDto,
} from './dto/opportunities.dto';

export interface OpportunityView {
  id: string;
  sectorId: string;
  title: string;
  description: string;
  opportunityType: OpportunityType;
  categoryLabel: string | null;
  eligibilityCriteria: string | null;
  county: string | null;
  sourceName: string;
  sourceUrl: string | null;
  publishedAt: Date;
  expiresAt: Date | null;
  status: OpportunityStatus;
  isDemoData: boolean;
  sector: { id: string; slug: string; name: string };
}

@Injectable()
export class OpportunitiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async list(
    user: AuthenticatedUser,
    query: ListOpportunitiesQueryDto,
  ): Promise<PaginatedResponse<OpportunityView>> {
    const effectiveStatus =
      user.role === UserRole.ADMIN && query.status
        ? query.status
        : user.role === UserRole.ADMIN && query.status === undefined
          ? undefined
          : OpportunityStatus.ACTIVE;

    const where: Prisma.OpportunityWhereInput = {
      ...(effectiveStatus ? { status: effectiveStatus } : {}),
      ...(query.sectorId ? { sectorId: query.sectorId } : {}),
      ...(query.opportunityType ? { opportunityType: query.opportunityType } : {}),
      ...(query.county ? { county: { equals: query.county.trim(), mode: 'insensitive' } } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search.trim(), mode: 'insensitive' } },
              { description: { contains: query.search.trim(), mode: 'insensitive' } },
              { categoryLabel: { contains: query.search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const skip = (query.page - 1) * query.limit;
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.opportunity.findMany({
        where,
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: query.limit,
        select: {
          id: true,
          sectorId: true,
          title: true,
          description: true,
          opportunityType: true,
          categoryLabel: true,
          eligibilityCriteria: true,
          county: true,
          sourceName: true,
          sourceUrl: true,
          publishedAt: true,
          expiresAt: true,
          status: true,
          isDemoData: true,
          sector: { select: { id: true, slug: true, name: true } },
        },
      }),
      this.prisma.opportunity.count({ where }),
    ]);

    return buildPaginatedResponse(rows, total, query.page, query.limit);
  }

  async getById(id: string): Promise<OpportunityView> {
    const item = await this.prisma.opportunity.findUnique({
      where: { id },
      select: {
        id: true,
        sectorId: true,
        title: true,
        description: true,
        opportunityType: true,
        categoryLabel: true,
        eligibilityCriteria: true,
        county: true,
        sourceName: true,
        sourceUrl: true,
        publishedAt: true,
        expiresAt: true,
        status: true,
        isDemoData: true,
        sector: { select: { id: true, slug: true, name: true } },
      },
    });
    if (!item) {
      throw new NotFoundException('Opportunity not found.');
    }
    return item;
  }

  async create(actorUserId: string, dto: CreateOpportunityDto): Promise<OpportunityView> {
    const sector = await this.prisma.sector.findUnique({
      where: { id: dto.sectorId },
      select: { id: true },
    });
    if (!sector) {
      throw new BadRequestException('Selected sector does not exist.');
    }

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.opportunity.create({
        data: {
          sectorId: dto.sectorId,
          title: dto.title.trim(),
          description: dto.description.trim(),
          opportunityType: dto.opportunityType,
          categoryLabel: dto.categoryLabel?.trim() ?? null,
          eligibilityCriteria: dto.eligibilityCriteria?.trim() ?? null,
          county: dto.county?.trim() ?? null,
          sourceName: dto.sourceName.trim(),
          sourceUrl: dto.sourceUrl?.trim() ?? null,
          expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
          status: OpportunityStatus.ACTIVE,
          isDemoData: dto.isDemoData ?? true,
        },
        select: {
          id: true,
          sectorId: true,
          title: true,
          description: true,
          opportunityType: true,
          categoryLabel: true,
          eligibilityCriteria: true,
          county: true,
          sourceName: true,
          sourceUrl: true,
          publishedAt: true,
          expiresAt: true,
          status: true,
          isDemoData: true,
          sector: { select: { id: true, slug: true, name: true } },
        },
      });

      await this.auditService.log(
        {
          actorUserId,
          action: 'OPPORTUNITY_CREATED',
          targetType: 'Opportunity',
          targetId: created.id,
          metadata: { title: created.title, isDemoData: created.isDemoData },
        },
        tx,
      );

      return created;
    });
  }

  async update(
    id: string,
    actorUserId: string,
    dto: UpdateOpportunityDto,
  ): Promise<OpportunityView> {
    const existing = await this.prisma.opportunity.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Opportunity not found.');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.opportunity.update({
        where: { id },
        data: {
          ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
          ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
          ...(dto.opportunityType !== undefined ? { opportunityType: dto.opportunityType } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.eligibilityCriteria !== undefined
            ? { eligibilityCriteria: dto.eligibilityCriteria.trim() || null }
            : {}),
          ...(dto.county !== undefined ? { county: dto.county.trim() || null } : {}),
          ...(dto.isDemoData !== undefined ? { isDemoData: dto.isDemoData } : {}),
        },
        select: {
          id: true,
          sectorId: true,
          title: true,
          description: true,
          opportunityType: true,
          categoryLabel: true,
          eligibilityCriteria: true,
          county: true,
          sourceName: true,
          sourceUrl: true,
          publishedAt: true,
          expiresAt: true,
          status: true,
          isDemoData: true,
          sector: { select: { id: true, slug: true, name: true } },
        },
      });

      await this.auditService.log(
        {
          actorUserId,
          action: 'OPPORTUNITY_UPDATED',
          targetType: 'Opportunity',
          targetId: updated.id,
          metadata: { status: updated.status },
        },
        tx,
      );

      return updated;
    });
  }
}

