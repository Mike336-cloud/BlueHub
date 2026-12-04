import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import { AuthenticatedUser, CurrentUser, Roles } from '../common/decorators/auth.decorators';
import {
  InvestorCompareDto,
  InvestorDueDiligenceDto,
  InvestorMatchDto,
} from './dto/ai.dto';
import {
  type InvestorCompareResponse,
  type InvestorConnectionsAiResponse,
  type InvestorDueDiligenceResponse,
  type InvestorMatchResponse,
  InvestorAiService,
} from './investor-ai.service';

@ApiTags('Investor AI Intelligence')
@ApiBearerAuth()
@Controller('investor/intelligence')
export class InvestorAiController {
  constructor(private readonly investorAiService: InvestorAiService) {}

  @Post('match')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Roles(UserRole.INVESTOR)
  @ApiOperation({
    summary: 'Match discoverable Blue Economy enterprises against investor criteria',
  })
  async match(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: InvestorMatchDto,
  ): Promise<InvestorMatchResponse> {
    return this.investorAiService.matchOpportunities(user, dto);
  }

  @Post('compare')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Roles(UserRole.INVESTOR)
  @ApiOperation({
    summary: 'Compare 2–4 permitted enterprises using consent-filtered metrics and missing-data indicators',
  })
  async compare(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: InvestorCompareDto,
  ): Promise<InvestorCompareResponse> {
    return this.investorAiService.compareBusinesses(user, dto);
  }

  @Post('due-diligence')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Roles(UserRole.INVESTOR)
  @ApiOperation({
    summary: 'Ask Due Diligence AI questions over permitted data for an authorized enterprise',
  })
  async dueDiligence(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: InvestorDueDiligenceDto,
  ): Promise<InvestorDueDiligenceResponse> {
    return this.investorAiService.askDueDiligence(user, dto);
  }

  @Post('connections')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Roles(UserRole.INVESTOR)
  @ApiOperation({
    summary: 'Recommend discoverable business connections aligned with declared needs and investor interests',
  })
  async recommendConnections(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<InvestorConnectionsAiResponse> {
    return this.investorAiService.recommendConnections(user);
  }
}

