import { sectorProfileSchemaDefinition } from '@bluehub/shared';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, SectorStatus } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoryDto, CreateSectorDto, UpdateSectorDto } from './dto/sectors.dto';

export interface SectorView {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  status: SectorStatus;
  sortOrder: number;
  profileSchema: Prisma.JsonValue;
  categories: Array<{
    id: string;
    slug: string;
    name: string;
    description: string | null;
    status: SectorStatus;
  }>;
}

@Injectable()
export class SectorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private validateProfileSchema(raw: Record<string, unknown>): Prisma.InputJsonValue {
    const parsed = sectorProfileSchemaDefinition.safeParse(raw);
    if (!parsed.success) {
      const details = parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ');
      throw new BadRequestException(`Invalid sector profileSchema: ${details}`);
    }
    return parsed.data as unknown as Prisma.InputJsonValue;
  }

  async listPublicSectors(): Promise<SectorView[]> {
    return this.prisma.sector.findMany({
      where: { status: SectorStatus.ACTIVE },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        icon: true,
        status: true,
        sortOrder: true,
        profileSchema: true,
        categories: {
          where: { status: SectorStatus.ACTIVE },
          orderBy: { name: 'asc' },
          select: {
            id: true,
            slug: true,
            name: true,
            description: true,
            status: true,
          },
        },
      },
    });
  }

  async listAllSectors(): Promise<SectorView[]> {
    return this.prisma.sector.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        icon: true,
        status: true,
        sortOrder: true,
        profileSchema: true,
        categories: {
          orderBy: { name: 'asc' },
          select: {
            id: true,
            slug: true,
            name: true,
            description: true,
            status: true,
          },
        },
      },
    });
  }

  async getSectorBySlugOrId(slugOrId: string): Promise<SectorView> {
    const sector = await this.prisma.sector.findFirst({
      where: {
        status: SectorStatus.ACTIVE,
        OR: [{ id: slugOrId }, { slug: slugOrId }],
      },
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        icon: true,
        status: true,
        sortOrder: true,
        profileSchema: true,
        categories: {
          where: { status: SectorStatus.ACTIVE },
          orderBy: { name: 'asc' },
          select: {
            id: true,
            slug: true,
            name: true,
            description: true,
            status: true,
          },
        },
      },
    });

    if (!sector) {
      throw new NotFoundException('Sector not found.');
    }

    return sector;
  }

  async createSector(actorUserId: string, dto: CreateSectorDto): Promise<SectorView> {
    const validatedSchema = this.validateProfileSchema(dto.profileSchema);

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.sector.create({
        data: {
          slug: dto.slug.trim(),
          name: dto.name.trim(),
          description: dto.description.trim(),
          icon: dto.icon.trim(),
          status: dto.status ?? SectorStatus.ACTIVE,
          sortOrder: dto.sortOrder ?? 10,
          profileSchema: validatedSchema,
        },
        select: {
          id: true,
          slug: true,
          name: true,
          description: true,
          icon: true,
          status: true,
          sortOrder: true,
          profileSchema: true,
          categories: {
            select: {
              id: true,
              slug: true,
              name: true,
              description: true,
              status: true,
            },
          },
        },
      });

      await this.auditService.log(
        {
          actorUserId,
          action: 'SECTOR_CREATED',
          targetType: 'Sector',
          targetId: created.id,
          metadata: { slug: created.slug },
        },
        tx,
      );

      return created;
    });
  }

  async updateSector(id: string, actorUserId: string, dto: UpdateSectorDto): Promise<SectorView> {
    const existing = await this.prisma.sector.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      throw new NotFoundException('Sector not found.');
    }

    const validatedSchema = dto.profileSchema
      ? this.validateProfileSchema(dto.profileSchema)
      : undefined;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.sector.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
          ...(dto.icon !== undefined ? { icon: dto.icon.trim() } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
          ...(validatedSchema !== undefined ? { profileSchema: validatedSchema } : {}),
        },
        select: {
          id: true,
          slug: true,
          name: true,
          description: true,
          icon: true,
          status: true,
          sortOrder: true,
          profileSchema: true,
          categories: {
            select: {
              id: true,
              slug: true,
              name: true,
              description: true,
              status: true,
            },
          },
        },
      });

      await this.auditService.log(
        {
          actorUserId,
          action: 'SECTOR_UPDATED',
          targetType: 'Sector',
          targetId: updated.id,
        },
        tx,
      );

      return updated;
    });
  }

  async addCategory(
    sectorId: string,
    actorUserId: string,
    dto: CreateCategoryDto,
  ): Promise<{ id: string; slug: string; name: string; description: string | null; status: SectorStatus }> {
    const sector = await this.prisma.sector.findUnique({
      where: { id: sectorId },
      select: { id: true },
    });
    if (!sector) {
      throw new NotFoundException('Sector not found.');
    }

    return this.prisma.$transaction(async (tx) => {
      const category = await tx.businessCategory.create({
        data: {
          sectorId,
          slug: dto.slug.trim(),
          name: dto.name.trim(),
          description: dto.description?.trim() ?? null,
          status: SectorStatus.ACTIVE,
        },
        select: {
          id: true,
          slug: true,
          name: true,
          description: true,
          status: true,
        },
      });

      await this.auditService.log(
        {
          actorUserId,
          action: 'SECTOR_CATEGORY_CREATED',
          targetType: 'BusinessCategory',
          targetId: category.id,
          metadata: { sectorId, slug: category.slug },
        },
        tx,
      );

      return category;
    });
  }
}

