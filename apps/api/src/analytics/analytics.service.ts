import type { BusinessAnalyticsSummary } from '@bluehub/shared';
import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { BusinessesService } from '../businesses/businesses.service';
import type { BusinessCompletenessResult } from '../businesses/completeness';
import { AuthenticatedUser } from '../common/decorators/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';
import { computeBusinessAnalytics } from './analytics.calculator';
import { AnalyticsQueryDto } from './dto/analytics.dto';

export interface ReadinessContextPreparation {
  business: {
    id: string;
    name: string;
    sectorName: string;
    categoryName: string;
    county: string;
    town: string | null;
    stage: string;
    yearEstablished: number | null;
    productsServices: string[];
    operationalCapacity: string | null;
    employeeCount: number | null;
    isDemoData: boolean;
  };
  completeness: BusinessCompletenessResult;
  analytics: BusinessAnalyticsSummary;
  identifiedDataGaps: string[];
  preparedAt: string;
}

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly businessesService: BusinessesService,
  ) {}

  private toUtcDate(dateString: string): Date {
    const date = new Date(dateString);
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  }

  async computeForBusinessId(
    businessId: string,
    profileCompletenessPercent: number,
    query: AnalyticsQueryDto,
  ): Promise<BusinessAnalyticsSummary> {
    const where: Prisma.FinancialRecordWhereInput = {
      businessId,
      archivedAt: null,
      ...(query.currency ? { currency: query.currency.toUpperCase() } : {}),
      ...(query.startDate || query.endDate
        ? {
            recordDate: {
              ...(query.startDate ? { gte: this.toUtcDate(query.startDate) } : {}),
              ...(query.endDate ? { lte: this.toUtcDate(query.endDate) } : {}),
            },
          }
        : {}),
    };

    const records = await this.prisma.financialRecord.findMany({
      where,
      orderBy: { recordDate: 'asc' },
      select: {
        recordType: true,
        amount: true,
        currency: true,
        recordDate: true,
        category: true,
      },
    });

    const periodStart =
      query.startDate ?? (records[0] ? records[0].recordDate.toISOString().slice(0, 10) : null);
    const lastRecord = records[records.length - 1];
    const periodEnd =
      query.endDate ?? (lastRecord ? lastRecord.recordDate.toISOString().slice(0, 10) : null);

    return computeBusinessAnalytics({
      businessId,
      periodStart,
      periodEnd,
      profileCompletenessPercent,
      records: records.map((r) => ({
        recordType: r.recordType,
        amount: Number(r.amount.toFixed(2)),
        currency: r.currency,
        recordDate: r.recordDate,
        category: r.category,
      })),
    });
  }

  async getBusinessAnalytics(
    businessId: string,
    user: AuthenticatedUser,
    query: AnalyticsQueryDto,
  ): Promise<BusinessAnalyticsSummary> {
    const completeness = await this.businessesService.getCompleteness(businessId, user);
    return this.computeForBusinessId(businessId, completeness.scorePercent, query);
  }

  async prepareReadinessContext(
    businessId: string,
    user: AuthenticatedUser,
    query: AnalyticsQueryDto,
  ): Promise<ReadinessContextPreparation> {
    const business = await this.businessesService.getById(businessId, user);
    const completeness = await this.businessesService.getCompleteness(businessId, user);
    const analytics = await this.computeForBusinessId(
      businessId,
      completeness.scorePercent,
      query,
    );

    const identifiedDataGaps = [
      ...completeness.missingCoreFields.map((f) => `Missing profile field: ${f}`),
      ...completeness.missingSectorFields.map((f) => `Missing sector attribute: ${f}`),
      ...completeness.missingInvestmentFields.map((f) => `Missing investment readiness detail: ${f}`),
      ...analytics.dataQuality.missingDataNotices,
    ];

    return {
      business: {
        id: business.id,
        name: business.name,
        sectorName: business.sector.name,
        categoryName: business.category.name,
        county: business.county,
        town: business.town,
        stage: business.stage,
        yearEstablished: business.yearEstablished,
        productsServices: business.productsServices,
        operationalCapacity: business.operationalCapacity,
        employeeCount: business.employeeCount,
        isDemoData: business.isDemoData,
      },
      completeness,
      analytics,
      identifiedDataGaps,
      preparedAt: new Date().toISOString(),
    };
  }
}

