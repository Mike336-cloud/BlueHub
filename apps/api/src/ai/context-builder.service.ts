import type { BusinessAnalyticsSummary } from '@bluehub/shared';
import { Injectable } from '@nestjs/common';
import { AnalyticsService } from '../analytics/analytics.service';
import { BusinessesService } from '../businesses/businesses.service';
import type { BusinessCompletenessResult } from '../businesses/completeness';
import type { AuthenticatedUser } from '../common/decorators/auth.decorators';

export interface SingleBusinessAiContext {
  business: {
    id: string;
    name: string;
    description: string;
    sectorName: string;
    categoryName: string;
    county: string;
    town: string | null;
    stage: string;
    yearEstablished: number | null;
    productsServices: string[];
    targetCustomers: string | null;
    operationalCapacity: string | null;
    employeeCount: number | null;
    isDemoData: boolean;
    sectorAttributes: Record<string, unknown>;
    investmentProfile: {
      growthObjectives: string | null;
      seekingFunding: boolean;
      fundingAmountMin: number | null;
      fundingAmountMax: number | null;
      currency: string;
      fundingPurpose: string | null;
      partnershipInterests: string[];
    } | null;
  };
  completeness: BusinessCompletenessResult;
  analytics: BusinessAnalyticsSummary;
  identifiedDataGaps: string[];
}

@Injectable()
export class ContextBuilderService {
  constructor(
    private readonly businessesService: BusinessesService,
    private readonly analyticsService: AnalyticsService,
  ) {}

  /**
   * Builds strictly single-tenant context using deterministic backend analytics.
   * Never includes records or profiles from any other enterprise.
   */
  async buildSingleBusinessContext(
    businessId: string,
    user: AuthenticatedUser,
    dateRange: { startDate?: string; endDate?: string } = {},
  ): Promise<SingleBusinessAiContext> {
    const business = await this.businessesService.getById(businessId, user);
    const completeness = await this.businessesService.getCompleteness(businessId, user);
    const analytics = await this.analyticsService.computeForBusinessId(
      businessId,
      completeness.scorePercent,
      dateRange,
    );

    const identifiedDataGaps = [
      ...completeness.missingCoreFields.map((f) => `Missing core profile field: ${f}`),
      ...completeness.missingSectorFields.map((f) => `Missing sector attribute: ${f}`),
      ...completeness.missingInvestmentFields.map((f) => `Missing investment detail: ${f}`),
      ...analytics.dataQuality.missingDataNotices,
    ];

    const sectorAttrs =
      business.profileData?.data &&
      typeof business.profileData.data === 'object' &&
      !Array.isArray(business.profileData.data)
        ? (business.profileData.data as Record<string, unknown>)
        : {};

    return {
      business: {
        id: business.id,
        name: business.name,
        description: business.description,
        sectorName: business.sector.name,
        categoryName: business.category.name,
        county: business.county,
        town: business.town,
        stage: business.stage,
        yearEstablished: business.yearEstablished,
        productsServices: business.productsServices,
        targetCustomers: business.targetCustomers,
        operationalCapacity: business.operationalCapacity,
        employeeCount: business.employeeCount,
        isDemoData: business.isDemoData,
        sectorAttributes: sectorAttrs,
        investmentProfile: business.investmentProfile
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
      },
      completeness,
      analytics,
      identifiedDataGaps,
    };
  }
}

