import type { BusinessAnalyticsSummary } from '@bluehub/shared';
import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthenticatedUser, CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { AnalyticsService, ReadinessContextPreparation } from './analytics.service';
import { AnalyticsQueryDto } from './dto/analytics.dto';

@ApiTags('Business Analytics')
@ApiBearerAuth()
@Controller('businesses/:businessId/analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get()
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Compute deterministic financial and operational indicators for a business',
  })
  async getAnalytics(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: AnalyticsQueryDto,
  ): Promise<BusinessAnalyticsSummary> {
    return this.analyticsService.getBusinessAnalytics(businessId, user, query);
  }

  @Get('readiness-context')
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Prepare deterministic investment-readiness context and explicit data gaps',
  })
  async getReadinessContext(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: AnalyticsQueryDto,
  ): Promise<ReadinessContextPreparation> {
    return this.analyticsService.prepareReadinessContext(businessId, user, query);
  }
}

