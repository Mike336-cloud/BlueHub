import {
  AI_INFORMATIONAL_DISCLAIMER,
  type InvestmentReadinessReportContent,
} from '@bluehub/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { AIReportStatus, AIReportType, Prisma } from '@prisma/client';
import { AiService } from '../ai/ai.service';
import { ContextBuilderService } from '../ai/context-builder.service';
import { GenerateAiRequestDto } from '../ai/dto/ai.dto';
import { AuditService } from '../audit/audit.service';
import { BusinessesService } from '../businesses/businesses.service';
import type { AuthenticatedUser } from '../common/decorators/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';
import { renderReadinessReportPdf } from './pdf-renderer';

export interface InvestmentReadinessReportView {
  id: string;
  businessId: string;
  status: AIReportStatus;
  providerName: string | null;
  modelName: string | null;
  unavailableReason: string | null;
  generatedAt: Date;
  report: InvestmentReadinessReportContent;
}

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly businessesService: BusinessesService,
    private readonly contextBuilder: ContextBuilderService,
    private readonly aiService: AiService,
    private readonly auditService: AuditService,
  ) {}

  async generateReadinessReport(
    businessId: string,
    user: AuthenticatedUser,
    dto: GenerateAiRequestDto,
  ): Promise<InvestmentReadinessReportView> {
    const context = await this.contextBuilder.buildSingleBusinessContext(businessId, user, {
      startDate: dto.startDate,
      endDate: dto.endDate,
    });

    const narrativeResult = await this.aiService.generateReadinessNarrative(context);
    const generatedAtIso = new Date().toISOString();

    const reportContent: InvestmentReadinessReportContent = {
      generatedAt: generatedAtIso,
      periodStart: context.analytics.periodStart,
      periodEnd: context.analytics.periodEnd,
      disclaimer: AI_INFORMATIONAL_DISCLAIMER,
      isDemoData: context.business.isDemoData,
      sections: {
        businessOverview: {
          name: context.business.name,
          description: context.business.description,
          county: context.business.county,
          town: context.business.town,
          stage: context.business.stage,
          yearEstablished: context.business.yearEstablished,
          profileCompletenessPercent: context.completeness.scorePercent,
          overviewNarrative: narrativeResult.narrative.overviewNarrative,
        },
        sectorAndCategory: {
          sectorName: context.business.sectorName,
          categoryName: context.business.categoryName,
          sectorContextCommentary: narrativeResult.narrative.sectorContextCommentary,
        },
        productsAndServices: {
          productsServices: context.business.productsServices,
          targetCustomers: context.business.targetCustomers,
        },
        performanceIndicators: {
          currency: context.analytics.currency,
          hasSufficientFinancialData: context.analytics.hasSufficientFinancialData,
          totalRevenue: context.analytics.totalRevenue,
          totalExpenses: context.analytics.totalExpenses,
          operatingSurplus: context.analytics.operatingSurplus,
          surplusMarginPercent: context.analytics.surplusMarginPercent,
          totalRecords: context.analytics.totalRecords,
        },
        revenueAndExpenseTrends: context.analytics.monthlyTrends,
        operationalInformation: {
          operationalCapacity: context.business.operationalCapacity,
          employeeCount: context.business.employeeCount,
          sectorAttributes: context.business.sectorAttributes,
          operationalIndicators: context.analytics.operationalIndicators,
        },
        growthObjectives: context.business.investmentProfile?.growthObjectives ?? null,
        fundingOrPartnershipRequirements: {
          seekingFunding: context.business.investmentProfile?.seekingFunding ?? false,
          fundingAmountMin: context.business.investmentProfile?.fundingAmountMin ?? null,
          fundingAmountMax: context.business.investmentProfile?.fundingAmountMax ?? null,
          currency: context.business.investmentProfile?.currency ?? 'KES',
          fundingPurpose: context.business.investmentProfile?.fundingPurpose ?? null,
          partnershipInterests: context.business.investmentProfile?.partnershipInterests ?? [],
        },
        strengthsSupportedByData: narrativeResult.narrative.strengthsSupportedByData,
        identifiedInformationGaps: Array.from(
          new Set([
            ...context.identifiedDataGaps,
            ...narrativeResult.narrative.identifiedInformationGaps,
          ]),
        ),
        areasRequiringFurtherAssessment:
          narrativeResult.narrative.areasRequiringFurtherAssessment,
      },
    };

    const saved = await this.prisma.$transaction(async (tx) => {
      const created = await tx.aIReport.create({
        data: {
          businessId,
          generatedByUserId: user.id,
          reportType: AIReportType.INVESTMENT_READINESS,
          status: narrativeResult.status,
          providerName: narrativeResult.providerName,
          modelName: narrativeResult.modelName,
          periodStart: context.analytics.periodStart
            ? new Date(`${context.analytics.periodStart}T00:00:00Z`)
            : null,
          periodEnd: context.analytics.periodEnd
            ? new Date(`${context.analytics.periodEnd}T00:00:00Z`)
            : null,
          metricsSnapshot: context.analytics as unknown as Prisma.InputJsonValue,
          narrativeContent: {
            report: reportContent,
            unavailableReason: narrativeResult.unavailableReason,
          } as unknown as Prisma.InputJsonValue,
          disclaimer: AI_INFORMATIONAL_DISCLAIMER,
          isDemoData: context.business.isDemoData,
        },
      });

      await this.auditService.log(
        {
          actorUserId: user.id,
          businessId,
          action: 'INVESTMENT_READINESS_REPORT_GENERATED',
          targetType: 'AIReport',
          targetId: created.id,
          metadata: { status: narrativeResult.status },
        },
        tx,
      );

      return created;
    });

    return {
      id: saved.id,
      businessId: saved.businessId,
      status: saved.status,
      providerName: saved.providerName,
      modelName: saved.modelName,
      unavailableReason: narrativeResult.unavailableReason,
      generatedAt: saved.generatedAt,
      report: reportContent,
    };
  }

  private extractReportPayload(raw: Prisma.JsonValue): {
    report: InvestmentReadinessReportContent;
    unavailableReason: string | null;
  } {
    if (raw && typeof raw === 'object' && !Array.isArray(raw) && 'report' in raw) {
      const obj = raw as Record<string, unknown>;
      return {
        report: obj['report'] as InvestmentReadinessReportContent,
        unavailableReason:
          typeof obj['unavailableReason'] === 'string' ? obj['unavailableReason'] : null,
      };
    }
    throw new NotFoundException('Stored report payload is invalid.');
  }

  async listReports(
    businessId: string,
    user: AuthenticatedUser,
  ): Promise<InvestmentReadinessReportView[]> {
    await this.businessesService.assertMemberAccess(businessId, user);

    const rows = await this.prisma.aIReport.findMany({
      where: { businessId, reportType: AIReportType.INVESTMENT_READINESS },
      orderBy: { generatedAt: 'desc' },
      take: 20,
    });

    return rows.map((r) => {
      const payload = this.extractReportPayload(r.narrativeContent);
      return {
        id: r.id,
        businessId: r.businessId,
        status: r.status,
        providerName: r.providerName,
        modelName: r.modelName,
        unavailableReason: payload.unavailableReason,
        generatedAt: r.generatedAt,
        report: payload.report,
      };
    });
  }

  async getReport(
    businessId: string,
    reportId: string,
    user: AuthenticatedUser,
  ): Promise<InvestmentReadinessReportView> {
    await this.businessesService.assertMemberAccess(businessId, user);

    const found = await this.prisma.aIReport.findFirst({
      where: {
        id: reportId,
        businessId,
        reportType: AIReportType.INVESTMENT_READINESS,
      },
    });
    if (!found) {
      throw new NotFoundException('Investment-readiness report not found.');
    }

    const payload = this.extractReportPayload(found.narrativeContent);

    return {
      id: found.id,
      businessId: found.businessId,
      status: found.status,
      providerName: found.providerName,
      modelName: found.modelName,
      unavailableReason: payload.unavailableReason,
      generatedAt: found.generatedAt,
      report: payload.report,
    };
  }

  async exportReportPdf(
    businessId: string,
    reportId: string,
    user: AuthenticatedUser,
  ): Promise<Buffer> {
    const view = await this.getReport(businessId, reportId, user);
    return renderReadinessReportPdf(view.report, view.status);
  }
}

