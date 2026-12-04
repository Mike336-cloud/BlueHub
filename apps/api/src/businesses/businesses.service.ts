import {
  sectorProfileSchemaDefinition,
  validateSectorProfilePayload,
} from '@bluehub/shared';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BusinessMemberRole,
  BusinessStage,
  Prisma,
  SectorStatus,
  UserRole,
  VisibilityLevel,
} from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import { AuthenticatedUser } from '../common/decorators/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';
import { BusinessCompletenessResult, calculateBusinessCompleteness } from './completeness';
import {
  CreateBusinessDto,
  UpdateBusinessDto,
  UpsertBusinessProfileDto,
} from './dto/businesses.dto';

const BUSINESS_DETAIL_SELECT = {
  id: true,
  name: true,
  slug: true,
  description: true,
  sectorId: true,
  categoryId: true,
  yearEstablished: true,
  stage: true,
  county: true,
  town: true,
  productsServices: true,
  targetCustomers: true,
  websiteUrl: true,
  contactEmail: true,
  contactPhone: true,
  operationalCapacity: true,
  employeeCount: true,
  verificationStatus: true,
  isDemoData: true,
  createdAt: true,
  updatedAt: true,
  sector: {
    select: {
      id: true,
      slug: true,
      name: true,
      icon: true,
      profileSchema: true,
    },
  },
  category: {
    select: {
      id: true,
      slug: true,
      name: true,
    },
  },
  profileData: {
    select: {
      schemaVersion: true,
      data: true,
      updatedAt: true,
    },
  },
  investmentProfile: {
    select: {
      growthObjectives: true,
      seekingFunding: true,
      fundingAmountMin: true,
      fundingAmountMax: true,
      currency: true,
      fundingPurpose: true,
      partnershipInterests: true,
      updatedAt: true,
    },
  },
  dataPermission: {
    select: {
      visibility: true,
      shareFinancialSummary: true,
      shareOperationalMetrics: true,
      shareFundingNeeds: true,
      shareContactDetails: true,
    },
  },
} satisfies Prisma.BusinessSelect;

export type BusinessDetailView = Prisma.BusinessGetPayload<{ select: typeof BUSINESS_DETAIL_SELECT }>;

@Injectable()
export class BusinessesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private buildSlug(name: string): string {
    const base = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60);
    const suffix = randomBytes(3).toString('hex');
    return `${base || 'enterprise'}-${suffix}`;
  }

  private validateDynamicSectorData(
    schemaRaw: Prisma.JsonValue,
    payload: Record<string, unknown>,
  ): { version: number; sanitized: Prisma.InputJsonValue } {
    const parsedSchema = sectorProfileSchemaDefinition.safeParse(schemaRaw);
    if (!parsedSchema.success) {
      throw new BadRequestException('Sector schema configuration is invalid.');
    }
    const result = validateSectorProfilePayload(parsedSchema.data, payload);
    if (!result.valid) {
      throw new BadRequestException({
        message: 'Sector profile validation failed.',
        errors: result.errors,
      });
    }
    return {
      version: parsedSchema.data.version,
      sanitized: result.sanitized as unknown as Prisma.InputJsonValue,
    };
  }

  async assertMemberAccess(
    businessId: string,
    user: AuthenticatedUser,
    allowedRoles?: BusinessMemberRole[],
  ): Promise<void> {
    if (user.role === UserRole.ADMIN) {
      const exists = await this.prisma.business.findFirst({
        where: { id: businessId, archivedAt: null },
        select: { id: true },
      });
      if (!exists) {
        throw new NotFoundException('Business not found.');
      }
      return;
    }

    if (user.role !== UserRole.BUSINESS_OWNER) {
      throw new ForbiddenException('You do not have direct access to this business resource.');
    }

    const membership = await this.prisma.businessMember.findUnique({
      where: { businessId_userId: { businessId, userId: user.id } },
      select: { memberRole: true, business: { select: { archivedAt: true } } },
    });

    if (!membership || membership.business.archivedAt !== null) {
      throw new ForbiddenException('You are not authorized to access this business.');
    }

    if (allowedRoles && !allowedRoles.includes(membership.memberRole)) {
      throw new ForbiddenException('Insufficient business membership permissions.');
    }
  }

  async createBusiness(
    user: AuthenticatedUser,
    dto: CreateBusinessDto,
  ): Promise<BusinessDetailView> {
    const sector = await this.prisma.sector.findFirst({
      where: { id: dto.sectorId, status: SectorStatus.ACTIVE },
      select: { id: true, profileSchema: true },
    });
    if (!sector) {
      throw new BadRequestException('Selected sector does not exist or is inactive.');
    }

    const category = await this.prisma.businessCategory.findFirst({
      where: { id: dto.categoryId, sectorId: sector.id, status: SectorStatus.ACTIVE },
      select: { id: true },
    });
    if (!category) {
      throw new BadRequestException('Selected category does not belong to the selected sector.');
    }

    const validatedSectorData = dto.sectorData
      ? this.validateDynamicSectorData(sector.profileSchema, dto.sectorData)
      : null;

    const slug = this.buildSlug(dto.name);

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.business.create({
        data: {
          name: dto.name.trim(),
          slug,
          description: dto.description.trim(),
          sectorId: sector.id,
          categoryId: category.id,
          yearEstablished: dto.yearEstablished ?? null,
          stage: dto.stage ?? BusinessStage.EARLY,
          county: dto.county.trim(),
          town: dto.town?.trim() ?? null,
          productsServices: dto.productsServices.map((s) => s.trim()).filter(Boolean),
          targetCustomers: dto.targetCustomers?.trim() ?? null,
          websiteUrl: dto.websiteUrl?.trim() ?? null,
          contactEmail: dto.contactEmail?.trim().toLowerCase() ?? null,
          contactPhone: dto.contactPhone?.trim() ?? null,
          operationalCapacity: dto.operationalCapacity?.trim() ?? null,
          employeeCount: dto.employeeCount ?? null,
          isDemoData: false,
          members: {
            create: {
              userId: user.id,
              memberRole: BusinessMemberRole.OWNER,
            },
          },
          dataPermission: {
            create: {
              visibility: VisibilityLevel.PRIVATE,
              shareFinancialSummary: false,
              shareOperationalMetrics: false,
              shareFundingNeeds: true,
              shareContactDetails: false,
            },
          },
          investmentProfile: {
            create: {
              seekingFunding: false,
              currency: 'KES',
              partnershipInterests: [],
            },
          },
          ...(validatedSectorData
            ? {
                profileData: {
                  create: {
                    schemaVersion: validatedSectorData.version,
                    data: validatedSectorData.sanitized,
                  },
                },
              }
            : {}),
        },
        select: BUSINESS_DETAIL_SELECT,
      });

      await tx.user.update({
        where: { id: user.id },
        data: { onboardingCompleted: true },
      });

      await this.auditService.log(
        {
          actorUserId: user.id,
          businessId: created.id,
          action: 'BUSINESS_CREATED',
          targetType: 'Business',
          targetId: created.id,
          metadata: { sectorId: sector.id, categoryId: category.id },
        },
        tx,
      );

      return created;
    });
  }

  async listMine(userId: string): Promise<BusinessDetailView[]> {
    return this.prisma.business.findMany({
      where: {
        archivedAt: null,
        members: { some: { userId } },
      },
      orderBy: { createdAt: 'desc' },
      select: BUSINESS_DETAIL_SELECT,
    });
  }

  async getById(businessId: string, user: AuthenticatedUser): Promise<BusinessDetailView> {
    await this.assertMemberAccess(businessId, user);

    const business = await this.prisma.business.findFirst({
      where: { id: businessId, archivedAt: null },
      select: BUSINESS_DETAIL_SELECT,
    });

    if (!business) {
      throw new NotFoundException('Business not found.');
    }

    return business;
  }

  async updateBusiness(
    businessId: string,
    user: AuthenticatedUser,
    dto: UpdateBusinessDto,
  ): Promise<BusinessDetailView> {
    await this.assertMemberAccess(businessId, user, [
      BusinessMemberRole.OWNER,
      BusinessMemberRole.MANAGER,
    ]);

    const current = await this.prisma.business.findUnique({
      where: { id: businessId },
      select: { id: true, sectorId: true },
    });
    if (!current) {
      throw new NotFoundException('Business not found.');
    }

    if (dto.categoryId !== undefined) {
      const validCat = await this.prisma.businessCategory.findFirst({
        where: { id: dto.categoryId, sectorId: current.sectorId, status: SectorStatus.ACTIVE },
        select: { id: true },
      });
      if (!validCat) {
        throw new BadRequestException('Selected category does not belong to the business sector.');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.business.update({
        where: { id: businessId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
          ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
          ...(dto.yearEstablished !== undefined ? { yearEstablished: dto.yearEstablished } : {}),
          ...(dto.stage !== undefined ? { stage: dto.stage } : {}),
          ...(dto.county !== undefined ? { county: dto.county.trim() } : {}),
          ...(dto.town !== undefined ? { town: dto.town.trim() || null } : {}),
          ...(dto.productsServices !== undefined
            ? { productsServices: dto.productsServices.map((s) => s.trim()).filter(Boolean) }
            : {}),
          ...(dto.targetCustomers !== undefined
            ? { targetCustomers: dto.targetCustomers.trim() || null }
            : {}),
          ...(dto.websiteUrl !== undefined ? { websiteUrl: dto.websiteUrl.trim() || null } : {}),
          ...(dto.contactEmail !== undefined
            ? { contactEmail: dto.contactEmail.trim().toLowerCase() || null }
            : {}),
          ...(dto.contactPhone !== undefined
            ? { contactPhone: dto.contactPhone.trim() || null }
            : {}),
          ...(dto.operationalCapacity !== undefined
            ? { operationalCapacity: dto.operationalCapacity.trim() || null }
            : {}),
          ...(dto.employeeCount !== undefined ? { employeeCount: dto.employeeCount } : {}),
        },
        select: BUSINESS_DETAIL_SELECT,
      });

      await this.auditService.log(
        {
          actorUserId: user.id,
          businessId,
          action: 'BUSINESS_UPDATED',
          targetType: 'Business',
          targetId: businessId,
        },
        tx,
      );

      return updated;
    });
  }

  async upsertProfile(
    businessId: string,
    user: AuthenticatedUser,
    dto: UpsertBusinessProfileDto,
  ): Promise<BusinessDetailView> {
    await this.assertMemberAccess(businessId, user, [
      BusinessMemberRole.OWNER,
      BusinessMemberRole.MANAGER,
    ]);

    if (
      dto.fundingAmountMin !== undefined &&
      dto.fundingAmountMax !== undefined &&
      dto.fundingAmountMin > dto.fundingAmountMax
    ) {
      throw new BadRequestException('fundingAmountMin cannot exceed fundingAmountMax.');
    }

    const business = await this.prisma.business.findFirst({
      where: { id: businessId, archivedAt: null },
      select: {
        id: true,
        sector: { select: { profileSchema: true } },
      },
    });
    if (!business) {
      throw new NotFoundException('Business not found.');
    }

    const validatedSectorData = dto.sectorData
      ? this.validateDynamicSectorData(business.sector.profileSchema, dto.sectorData)
      : null;

    await this.prisma.$transaction(async (tx) => {
      if (validatedSectorData) {
        await tx.businessProfileData.upsert({
          where: { businessId },
          update: {
            schemaVersion: validatedSectorData.version,
            data: validatedSectorData.sanitized,
          },
          create: {
            businessId,
            schemaVersion: validatedSectorData.version,
            data: validatedSectorData.sanitized,
          },
        });
      }

      await tx.investmentProfile.upsert({
        where: { businessId },
        update: {
          ...(dto.growthObjectives !== undefined
            ? { growthObjectives: dto.growthObjectives.trim() || null }
            : {}),
          ...(dto.seekingFunding !== undefined ? { seekingFunding: dto.seekingFunding } : {}),
          ...(dto.fundingAmountMin !== undefined
            ? { fundingAmountMin: new Prisma.Decimal(dto.fundingAmountMin.toFixed(2)) }
            : {}),
          ...(dto.fundingAmountMax !== undefined
            ? { fundingAmountMax: new Prisma.Decimal(dto.fundingAmountMax.toFixed(2)) }
            : {}),
          ...(dto.currency !== undefined ? { currency: dto.currency.trim().toUpperCase() } : {}),
          ...(dto.fundingPurpose !== undefined
            ? { fundingPurpose: dto.fundingPurpose.trim() || null }
            : {}),
          ...(dto.partnershipInterests !== undefined
            ? { partnershipInterests: dto.partnershipInterests.map((p) => p.trim()).filter(Boolean) }
            : {}),
        },
        create: {
          businessId,
          growthObjectives: dto.growthObjectives?.trim() ?? null,
          seekingFunding: dto.seekingFunding ?? false,
          fundingAmountMin:
            dto.fundingAmountMin !== undefined
              ? new Prisma.Decimal(dto.fundingAmountMin.toFixed(2))
              : null,
          fundingAmountMax:
            dto.fundingAmountMax !== undefined
              ? new Prisma.Decimal(dto.fundingAmountMax.toFixed(2))
              : null,
          currency: dto.currency?.trim().toUpperCase() ?? 'KES',
          fundingPurpose: dto.fundingPurpose?.trim() ?? null,
          partnershipInterests:
            dto.partnershipInterests?.map((p) => p.trim()).filter(Boolean) ?? [],
        },
      });

      await this.auditService.log(
        {
          actorUserId: user.id,
          businessId,
          action: 'BUSINESS_PROFILE_UPDATED',
          targetType: 'BusinessProfileData',
          targetId: businessId,
        },
        tx,
      );
    });

    return this.getById(businessId, user);
  }

  async getCompleteness(
    businessId: string,
    user: AuthenticatedUser,
  ): Promise<BusinessCompletenessResult> {
    const business = await this.getById(businessId, user);

    return calculateBusinessCompleteness({
      name: business.name,
      description: business.description,
      yearEstablished: business.yearEstablished,
      county: business.county,
      town: business.town,
      productsServices: business.productsServices,
      targetCustomers: business.targetCustomers,
      contactEmail: business.contactEmail,
      contactPhone: business.contactPhone,
      operationalCapacity: business.operationalCapacity,
      employeeCount: business.employeeCount,
      sectorSchemaRaw: business.sector.profileSchema,
      profileDataRaw: business.profileData?.data ?? null,
      investmentProfile: business.investmentProfile,
    });
  }
}

