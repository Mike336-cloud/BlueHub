import type { BusinessScenarioResultView } from '@bluehub/shared';
import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import { AuthenticatedUser, CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { AiInsightsResult, AiService, BusinessAskAiResult } from './ai.service';
import { AskBusinessAiDto, BusinessScenarioDto, GenerateAiRequestDto } from './dto/ai.dto';

@ApiTags('AI Business Intelligence')
@ApiBearerAuth()
@Controller('businesses/:businessId/ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('insights')
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Generate structured AI business intelligence (performance, recommendations, forecast, readiness)',
  })
  async generateInsights(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GenerateAiRequestDto,
  ): Promise<AiInsightsResult> {
    return this.aiService.generatePerformanceInsights(businessId, user, dto);
  }

  @Get('insights')
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List historical AI business intelligence summaries for this business' })
  async listInsights(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AiInsightsResult[]> {
    return this.aiService.listPerformanceInsights(businessId, user);
  }

  @Post('scenarios')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Compute deterministic what-if revenue/expense scenario and AI commentary',
  })
  async simulateScenario(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: BusinessScenarioDto,
  ): Promise<BusinessScenarioResultView> {
    return this.aiService.simulateScenario(businessId, user, dto);
  }

  @Post('ask')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Ask BlueHub AI a grounded question about your authorized single-business data',
  })
  async askBusinessQuestion(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AskBusinessAiDto,
  ): Promise<BusinessAskAiResult> {
    return this.aiService.askBusinessQuestion(businessId, user, dto);
  }
}

