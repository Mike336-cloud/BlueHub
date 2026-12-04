import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthenticatedUser, CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { UpsertInvestorProfileDto } from './dto/investors.dto';
import { InvestorProfileView, InvestorsService } from './investors.service';

@ApiTags('Investors')
@ApiBearerAuth()
@Controller('investors')
export class InvestorsController {
  constructor(private readonly investorsService: InvestorsService) {}

  @Get('me')
  @Roles(UserRole.INVESTOR)
  @ApiOperation({ summary: 'Get authenticated investor profile and preferences' })
  async getMyProfile(@CurrentUser() user: AuthenticatedUser): Promise<InvestorProfileView | null> {
    return this.investorsService.getMyProfile(user.id);
  }

  @Put('me')
  @Roles(UserRole.INVESTOR)
  @ApiOperation({ summary: 'Create or update investor profile, sector interests, and ticket preferences' })
  async upsertMyProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpsertInvestorProfileDto,
  ): Promise<InvestorProfileView> {
    return this.investorsService.upsertMyProfile(user, dto);
  }
}

