import type { BusinessAnalyticsSummary } from '@bluehub/shared';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AIReportType,
  BusinessStage,
  ConnectionStatus,
  Prisma,
  ShareGrantStatus,
  VisibilityLevel,
} from '@prisma/client';
import { AnalyticsService } from '../analytics/analytics.service';
import { calculateBusinessCompleteness } from '../businesses/completeness';
import { buildPaginatedResponse, PaginatedResponse } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';
import { DiscoveryFilterQueryDto, SaveBusinessDto } from './dto/discovery.dto';

export interface DiscoveryCardView {
  id: string;
  name: string;
  slug: string;
  description: string;
  county: string;
  town: string | null;
  stage: BusinessStage;
  productsServices: string[];
  verificationStatus: string;
  isDemoData: boolean;
  sector: { id: string; slug: string; name: string; icon: string };
  category: { id: string; slug: string; name: string };
  fundingSummary: {
    seekingFunding: boolean;
    fundingAmountMin: number | null;
    fundingAmountMax: number | null;
    currency: string;
    partnershipInterests: string[];
  } | null;
  isSaved: boolean;
  connectionStatus: ConnectionStatus | null;
}

export interface DiscoveryDetailView extends DiscoveryCardView {
  yearEstablished: number | null;
  targetCustomers: string | null;
  permittedScopes: string[];
  operationalMetrics: {
    operationalCapacity: string | null;
    employeeCount: number | null;
    sectorAttributes: Prisma.JsonValue | null;
  } | null;
  fundingNeeds: {
    growthObjectives: string | null;
    seekingFunding: boolean;
    fundingAmountMin: number | null;
    fundingAmountMax: number | null;
    currency: string;
    fundingPurpose: string | null;
    partnershipInterests: string[];
  } | null;
  contactDetails: {
    contactEmail: string | null;
    contactPhone: string | null;
    websiteUrl: string | null;
  } | null;
  financialSummary: {
    currency: string;
    periodStart: string | null;
    periodEnd: string | null;
    totalRevenue: number | null;
    totalExpenses: number | null;
    operatingSurplus: number | null;
    surplusMarginPercent: number | null;
    monthlyTrends: BusinessAnalyticsSummary['monthlyTrends'];
    missingDataNotices: string[];
  } | null;
  readinessReportSummary: {
    id: string;
    status: string;
    generatedAt: Date;
    disclaimer: string;
    overviewNarrative: string;
    strengthsSupportedByData: string[];
    identifiedInformationGaps: string[];
    areasRequiringFurtherAssessment: string[];
  } | null;
}

@Injectable()
export class DiscoveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly analyticsService: AnalyticsService,
  ) {}

  private async getInvestorProfileId(userId: string): Promise<string | null> {
    const profile = await this.prisma.investorProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    return profile?.id ?? null;
  }

  async browseBusinesses(
    userId: string,
    query: DiscoveryFilterQueryDto,
  ): Promise<PaginatedResponse<DiscoveryCardView>> {
    const investorProfileId = await this.getInvestorProfileId(userId);

    const where: Prisma.BusinessWhereInput = {
      archivedAt: null,
      dataPermission: {
        is: { visibility: VisibilityLevel.DISCOVERABLE },
      },
      ...(query.sectorId ? { sectorId: query.sectorId } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.county ? { county: { equals: query.county.trim(), mode: 'insensitive' } } : {}),
      ...(query.stage ? { stage: query.stage } : {}),
      ...(query.seekingFunding !== undefined
        ? {
            investmentProfile: {
              is: { seekingFunding: query.seekingFunding === 'true' },
            },
            dataPermission: {
              is: {
                visibility: VisibilityLevel.DISCOVERABLE,
                shareFundingNeeds: true,
              },
            },
          }
        : {}),
      ...(query.partnershipInterest
        ? {
            investmentProfile: {
              is: {
                partnershipInterests: { has: query.partnershipInterest.trim() },
              },
            },
            dataPermission: {
              is: {
                visibility: VisibilityLevel.DISCOVERABLE,
                shareFundingNeeds: true,
              },
            },
          }
        : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search.trim(), mode: 'insensitive' } },
              { description: { contains: query.search.trim(), mode: 'insensitive' } },
              { town: { contains: query.search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const skip = (query.page - 1) * query.limit;

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.business.findMany({
        where,
        orderBy: [{ verificationStatus: 'desc' }, { updatedAt: 'desc' }],
        skip,
        take: query.limit,
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          county: true,
          town: true,
          stage: true,
          productsServices: true,
          verificationStatus: true,
          isDemoData: true,
          sector: { select: { id: true, slug: true, name: true, icon: true } },
          category: { select: { id: true, slug: true, name: true } },
          dataPermission: { select: { shareFundingNeeds: true } },
          investmentProfile: {
            select: {
              seekingFunding: true,
              fundingAmountMin: true,
              fundingAmountMax: true,
              currency: true,
              partnershipInterests: true,
            },
          },
        },
      }),
      this.prisma.business.count({ where }),
    ]);

    const savedSet = new Set<string>();
    const connectionStatusMap = new Map<string, ConnectionStatus>();

    if (investorProfileId && rows.length > 0) {
      const bizIds = rows.map((r) => r.id);
      const [savedRows, connRows] = await this.prisma.$transaction([
        this.prisma.savedBusiness.findMany({
          where: { investorProfileId, businessId: { in: bizIds } },
          select: { businessId: true },
        }),
        this.prisma.connectionRequest.findMany({
          where: { investorProfileId, businessId: { in: bizIds } },
          orderBy: { createdAt: 'desc' },
          select: { businessId: true, status: true },
        }),
      ]);

      savedRows.forEach((s) => savedSet.add(s.businessId));
      connRows.forEach((c) => {
        if (!connectionStatusMap.has(c.businessId)) {
          connectionStatusMap.set(c.businessId, c.status);
        }
      });
    }

    const items: DiscoveryCardView[] = rows.map((b) => {
      const allowFunding = Boolean(b.dataPermission?.shareFundingNeeds && b.investmentProfile);
      return {
        id: b.id,
        name: b.name,
        slug: b.slug,
        description: b.description,
        county: b.county,
        town: b.town,
        stage: b.stage,
        productsServices: b.productsServices,
        verificationStatus: b.verificationStatus,
        isDemoData: b.isDemoData,
        sector: b.sector,
        category: b.category,
        fundingSummary:
          allowFunding && b.investmentProfile
            ? {
                seekingFunding: b.investmentProfile.seekingFunding,
                fundingAmountMin: b.investmentProfile.fundingAmountMin
                  ? Number(b.investmentProfile.fundingAmountMin.toFixed(2))
                  : null,
                fundingAmountMax: b.investmentProfile.fundingAmountMax
                  ? Number(b.investmentProfile.fundingAmountMax.toFixed(2))
                  : null,
                currency: b.investmentProfile.currency,
                partnershipInterests: b.investmentProfile.partnershipInterests,
              }
            : null,
        isSaved: savedSet.has(b.id),
        connectionStatus: connectionStatusMap.get(b.id) ?? null,
      };
    });

    return buildPaginatedResponse(items, total, query.page, query.limit);
  }

  async getPermittedBusinessDetail(
    businessId: string,
    userId: string,
  ): Promise<DiscoveryDetailView> {
    const investorProfileId = await this.getInvestorProfileId(userId);

    const business = await this.prisma.business.findFirst({
      where: { id: businessId, archivedAt: null },
      include: {
        sector: { select: { id: true, slug: true, name: true, icon: true, profileSchema: true } },
        category: { select: { id: true, slug: true, name: true } },
        dataPermission: true,
        profileData: true,
        investmentProfile: true,
      },
    });

    if (!business) {
      throw new NotFoundException('Enterprise not found.');
    }

    const activeGrant = investorProfileId
      ? await this.prisma.dataShareGrant.findFirst({
          where: {
            businessId,
            investorProfileId,
            status: ShareGrantStatus.ACTIVE,
          },
          select: { scopes: true },
        })
      : null;

    const isDiscoverable = business.dataPermission?.visibility === VisibilityLevel.DISCOVERABLE;
    if (!isDiscoverable && !activeGrant) {
      throw new ForbiddenException('Enterprise is not discoverable or accessible.');
    }

    const grantScopes = new Set<string>(activeGrant?.scopes ?? []);
    const perm = business.dataPermission;

    const allowFinancial =
      (isDiscoverable && Boolean(perm?.shareFinancialSummary)) ||
      grantScopes.has('FINANCIAL_SUMMARY');
    const allowOperational =
      (isDiscoverable && Boolean(perm?.shareOperationalMetrics)) ||
      grantScopes.has('OPERATIONAL_METRICS');
    const allowFunding =
      (isDiscoverable && Boolean(perm?.shareFundingNeeds)) ||
      grantScopes.has('FUNDING_NEEDS');
    const allowContact =
      (isDiscoverable && Boolean(perm?.shareContactDetails)) ||
      grantScopes.has('CONTACT_DETAILS');

    const permittedScopes: string[] = [];
    if (allowFinancial) permittedScopes.push('FINANCIAL_SUMMARY');
    if (allowOperational) permittedScopes.push('OPERATIONAL_METRICS');
    if (allowFunding) permittedScopes.push('FUNDING_NEEDS');
    if (allowContact) permittedScopes.push('CONTACT_DETAILS');
    if (grantScopes.has('READINESS_REPORT')) permittedScopes.push('READINESS_REPORT');

    let financialSummary: DiscoveryDetailView['financialSummary'] = null;
    if (allowFinancial) {
      const completeness = calculateBusinessCompleteness({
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

      const computed = await this.analyticsService.computeForBusinessId(
        business.id,
        completeness.scorePercent,
        {},
      );

      financialSummary = {
        currency: computed.currency,
        periodStart: computed.periodStart,
        periodEnd: computed.periodEnd,
        totalRevenue: computed.totalRevenue,
        totalExpenses: computed.totalExpenses,
        operatingSurplus: computed.operatingSurplus,
        surplusMarginPercent: computed.surplusMarginPercent,
        monthlyTrends: computed.monthlyTrends,
        missingDataNotices: computed.dataQuality.missingDataNotices,
      };
    }

    const [savedRow, connRow] = investorProfileId
      ? await this.prisma.$transaction([
          this.prisma.savedBusiness.findUnique({
            where: { investorProfileId_businessId: { investorProfileId, businessId } },
            select: { id: true },
          }),
          this.prisma.connectionRequest.findFirst({
            where: { investorProfileId, businessId },
            orderBy: { createdAt: 'desc' },
            select: { status: true },
          }),
        ])
      : [null, null];

    let readinessReportSummary: DiscoveryDetailView['readinessReportSummary'] = null;
    if (grantScopes.has('READINESS_REPORT')) {
      const latestReport = await this.prisma.aIReport.findFirst({
        where: {
          businessId: business.id,
          reportType: AIReportType.INVESTMENT_READINESS,
        },
        orderBy: { generatedAt: 'desc' },
        select: {
          id: true,
          status: true,
          generatedAt: true,
          disclaimer: true,
          narrativeContent: true,
        },
      });

      if (
        latestReport &&
        latestReport.narrativeContent &&
        typeof latestReport.narrativeContent === 'object' &&
        !Array.isArray(latestReport.narrativeContent) &&
        'report' in latestReport.narrativeContent
      ) {
        const outer = latestReport.narrativeContent as Record<string, unknown>;
        const reportObj = outer['report'];
        if (reportObj && typeof reportObj === 'object' && !Array.isArray(reportObj)) {
          const sections = (reportObj as Record<string, unknown>)['sections'];
          if (sections && typeof sections === 'object' && !Array.isArray(sections)) {
            const sec = sections as Record<string, unknown>;
            const bizOverview =
              sec['businessOverview'] && typeof sec['businessOverview'] === 'object'
                ? (sec['businessOverview'] as Record<string, unknown>)
                : {};
            const readinessSection =
              sec['readinessAssessment'] && typeof sec['readinessAssessment'] === 'object'
                ? (sec['readinessAssessment'] as Record<string, unknown>)
                : {};
            const toStringList = (val: unknown): string[] =>
              Array.isArray(val) ? val.filter((v): v is string => typeof v === 'string') : [];

            readinessReportSummary = {
              id: latestReport.id,
              status: latestReport.status,
              generatedAt: latestReport.generatedAt,
              disclaimer: latestReport.disclaimer,
              overviewNarrative:
                typeof bizOverview['overviewNarrative'] === 'string'
                  ? bizOverview['overviewNarrative']
                  : '',
              strengthsSupportedByData: toStringList(readinessSection['strengthsSupportedByData']),
              identifiedInformationGaps: toStringList(readinessSection['identifiedInformationGaps']),
              areasRequiringFurtherAssessment: toStringList(
                readinessSection['areasRequiringFurtherAssessment'],
              ),
            };
          }
        }
      }
    }

    return {
      id: business.id,
      name: business.name,
      slug: business.slug,
      description: business.description,
      county: business.county,
      town: business.town,
      stage: business.stage,
      productsServices: business.productsServices,
      verificationStatus: business.verificationStatus,
      isDemoData: business.isDemoData,
      yearEstablished: business.yearEstablished,
      targetCustomers: business.targetCustomers,
      sector: {
        id: business.sector.id,
        slug: business.sector.slug,
        name: business.sector.name,
        icon: business.sector.icon,
      },
      category: business.category,
      permittedScopes,
      isSaved: Boolean(savedRow),
      connectionStatus: connRow?.status ?? null,
      fundingSummary:
        allowFunding && business.investmentProfile
          ? {
              seekingFunding: business.investmentProfile.seekingFunding,
              fundingAmountMin: business.investmentProfile.fundingAmountMin
                ? Number(business.investmentProfile.fundingAmountMin.toFixed(2))
                : null,
              fundingAmountMax: business.investmentProfile.fundingAmountMax
                ? Number(business.investmentProfile.fundingAmountMax.toFixed(2))
                : null,
              currency: business.investmentProfile.currency,
              partnershipInterests: business.investmentProfile.partnershipInterests,
            }
          : null,
      fundingNeeds:
        allowFunding && business.investmentProfile
          ? {
              growthObjectives: business.investmentProfile.growthObjectives,
              seekingFunding: business.investmentProfile.seekingFunding,
              fundingAmountMin: business.investmentProfile.fundingAmountMin
                ? Number(business.investmentProfile.fundingAmountMin.toFixed(2))
                : null,
              fundingAmountMax: business.investmentProfile.fundingAmountMax
                ? Number(business.investmentProfile.fundingAmountMax.toFixed(2))
                : null,
              currency: business.investmentProfile.currency,
              fundingPurpose: business.investmentProfile.fundingPurpose,
              partnershipInterests: business.investmentProfile.partnershipInterests,
            }
          : null,
      operationalMetrics: allowOperational
        ? {
            operationalCapacity: business.operationalCapacity,
            employeeCount: business.employeeCount,
            sectorAttributes: business.profileData?.data ?? null,
          }
        : null,
      contactDetails: allowContact
        ? {
            contactEmail: business.contactEmail,
            contactPhone: business.contactPhone,
            websiteUrl: business.websiteUrl,
          }
        : null,
      financialSummary,
      readinessReportSummary,
    };
  }

  async listSavedBusinesses(userId: string): Promise<DiscoveryCardView[]> {
    const investorProfileId = await this.getInvestorProfileId(userId);
    if (!investorProfileId) {
      return [];
    }

    const saved = await this.prisma.savedBusiness.findMany({
      where: {
        investorProfileId,
        business: {
          archivedAt: null,
          dataPermission: { is: { visibility: VisibilityLevel.DISCOVERABLE } },
        },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        business: {
          select: {
            id: true,
            name: true,
            slug: true,
            description: true,
            county: true,
            town: true,
            stage: true,
            productsServices: true,
            verificationStatus: true,
            isDemoData: true,
            sector: { select: { id: true, slug: true, name: true, icon: true } },
            category: { select: { id: true, slug: true, name: true } },
            dataPermission: { select: { shareFundingNeeds: true } },
            investmentProfile: {
              select: {
                seekingFunding: true,
                fundingAmountMin: true,
                fundingAmountMax: true,
                currency: true,
                partnershipInterests: true,
              },
            },
          },
        },
      },
    });

    const connRows = await this.prisma.connectionRequest.findMany({
      where: {
        investorProfileId,
        businessId: { in: saved.map((s) => s.businessId) },
      },
      orderBy: { createdAt: 'desc' },
      select: { businessId: true, status: true },
    });
    const connMap = new Map<string, ConnectionStatus>();
    connRows.forEach((c) => {
      if (!connMap.has(c.businessId)) connMap.set(c.businessId, c.status);
    });

    return saved.map((row) => {
      const b = row.business;
      const allowFunding = Boolean(b.dataPermission?.shareFundingNeeds && b.investmentProfile);
      return {
        id: b.id,
        name: b.name,
        slug: b.slug,
        description: b.description,
        county: b.county,
        town: b.town,
        stage: b.stage,
        productsServices: b.productsServices,
        verificationStatus: b.verificationStatus,
        isDemoData: b.isDemoData,
        sector: b.sector,
        category: b.category,
        fundingSummary:
          allowFunding && b.investmentProfile
            ? {
                seekingFunding: b.investmentProfile.seekingFunding,
                fundingAmountMin: b.investmentProfile.fundingAmountMin
                  ? Number(b.investmentProfile.fundingAmountMin.toFixed(2))
                  : null,
                fundingAmountMax: b.investmentProfile.fundingAmountMax
                  ? Number(b.investmentProfile.fundingAmountMax.toFixed(2))
                  : null,
                currency: b.investmentProfile.currency,
                partnershipInterests: b.investmentProfile.partnershipInterests,
              }
            : null,
        isSaved: true,
        connectionStatus: connMap.get(b.id) ?? null,
      };
    });
  }

  async saveBusiness(
    userId: string,
    businessId: string,
    dto: SaveBusinessDto,
  ): Promise<{ saved: boolean }> {
    const investorProfileId = await this.getInvestorProfileId(userId);
    if (!investorProfileId) {
      throw new BadRequestException(
        'Please complete your investor profile before saving enterprises.',
      );
    }

    const business = await this.prisma.business.findFirst({
      where: {
        id: businessId,
        archivedAt: null,
        dataPermission: { is: { visibility: VisibilityLevel.DISCOVERABLE } },
      },
      select: { id: true },
    });
    if (!business) {
      throw new ForbiddenException('Enterprise is not available for discovery.');
    }

    await this.prisma.savedBusiness.upsert({
      where: { investorProfileId_businessId: { investorProfileId, businessId } },
      update: { notes: dto.notes?.trim() ?? null },
      create: {
        investorProfileId,
        businessId,
        notes: dto.notes?.trim() ?? null,
      },
    });

    return { saved: true };
  }

  async unsaveBusiness(userId: string, businessId: string): Promise<{ saved: boolean }> {
    const investorProfileId = await this.getInvestorProfileId(userId);
    if (!investorProfileId) {
      return { saved: false };
    }

    await this.prisma.savedBusiness.deleteMany({
      where: { investorProfileId, businessId },
    });

    return { saved: false };
  }
}

