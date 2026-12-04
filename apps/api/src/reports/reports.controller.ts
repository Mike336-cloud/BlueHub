import { Body, Controller, Get, Param, Post, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import type { Response } from 'express';
import { GenerateAiRequestDto } from '../ai/dto/ai.dto';
import { AuthenticatedUser, CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { InvestmentReadinessReportView, ReportsService } from './reports.service';

@ApiTags('Investment-Readiness Reports')
@ApiBearerAuth()
@Controller('businesses/:businessId/reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Post('readiness')
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Generate and persist a structured 11-section investment-readiness report',
  })
  async generateReadiness(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GenerateAiRequestDto,
  ): Promise<InvestmentReadinessReportView> {
    return this.reportsService.generateReadinessReport(businessId, user, dto);
  }

  @Get()
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List generated investment-readiness reports for this business' })
  async list(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<InvestmentReadinessReportView[]> {
    return this.reportsService.listReports(businessId, user);
  }

  @Get(':reportId')
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get a single investment-readiness report' })
  async detail(
    @Param('businessId') businessId: string,
    @Param('reportId') reportId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<InvestmentReadinessReportView> {
    return this.reportsService.getReport(businessId, reportId, user);
  }

  @Get(':reportId/export')
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Download investment-readiness report as PDF' })
  async exportPdf(
    @Param('businessId') businessId: string,
    @Param('reportId') reportId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
  ): Promise<void> {
    const buffer = await this.reportsService.exportReportPdf(businessId, reportId, user);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="bluehub-readiness-${reportId}.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }
}

