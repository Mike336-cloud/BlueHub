import { Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import { AuthenticatedUser, CurrentUser, Roles } from '../common/decorators/auth.decorators';
import {
  type AdminIntelligenceResponse,
  EcosystemAiService,
  type MarketIntelligenceResponse,
} from './ecosystem-ai.service';

@ApiTags('Blue Economy & Admin AI Intelligence')
@ApiBearerAuth()
@Controller()
export class EcosystemAiController {
  constructor(private readonly ecosystemAiService: EcosystemAiService) {}

  @Get('intelligence/market')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Roles(UserRole.BUSINESS_OWNER, UserRole.INVESTOR, UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Retrieve aggregated non-private Blue Economy market trends, cross-sector hypotheses, and ecosystem gaps',
  })
  async getMarketIntelligence(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<MarketIntelligenceResponse> {
    return this.ecosystemAiService.getMarketIntelligence(user);
  }

  @Post('intelligence/market/refresh')
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Roles(UserRole.BUSINESS_OWNER, UserRole.INVESTOR, UserRole.ADMIN)
  @ApiOperation({ summary: 'Refresh aggregated Blue Economy market intelligence analysis' })
  async refreshMarketIntelligence(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<MarketIntelligenceResponse> {
    return this.ecosystemAiService.getMarketIntelligence(user, true);
  }

  @Get('admin/intelligence')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Retrieve aggregated platform-level onboarding, completeness, coverage, and engagement intelligence (ADMIN only)',
  })
  async getAdminIntelligence(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AdminIntelligenceResponse> {
    return this.ecosystemAiService.getAdminIntelligence(user);
  }

  @Post('admin/intelligence/refresh')
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Refresh aggregated platform intelligence analysis (ADMIN only)' })
  async refreshAdminIntelligence(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AdminIntelligenceResponse> {
    return this.ecosystemAiService.getAdminIntelligence(user);
  }
}

