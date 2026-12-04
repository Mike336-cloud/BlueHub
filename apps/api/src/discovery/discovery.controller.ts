import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthenticatedUser, CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { PaginatedResponse } from '../common/dto/pagination.dto';
import {
  DiscoveryCardView,
  DiscoveryDetailView,
  DiscoveryService,
} from './discovery.service';
import { DiscoveryFilterQueryDto, SaveBusinessDto } from './dto/discovery.dto';

@ApiTags('Investor Discovery')
@ApiBearerAuth()
@Controller('discovery')
export class DiscoveryController {
  constructor(private readonly discoveryService: DiscoveryService) {}

  @Get('businesses')
  @Roles(UserRole.INVESTOR, UserRole.ADMIN)
  @ApiOperation({ summary: 'Browse and filter DISCOVERABLE coastal Blue Economy enterprises' })
  async browse(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: DiscoveryFilterQueryDto,
  ): Promise<PaginatedResponse<DiscoveryCardView>> {
    return this.discoveryService.browseBusinesses(user.id, query);
  }

  @Get('businesses/:businessId')
  @Roles(UserRole.INVESTOR, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Inspect permitted enterprise details based on DataPermission and active DataShareGrants',
  })
  async detail(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<DiscoveryDetailView> {
    return this.discoveryService.getPermittedBusinessDetail(businessId, user.id);
  }

  @Get('saved')
  @Roles(UserRole.INVESTOR)
  @ApiOperation({ summary: 'List enterprises saved/bookmarked by the authenticated investor' })
  async listSaved(@CurrentUser() user: AuthenticatedUser): Promise<DiscoveryCardView[]> {
    return this.discoveryService.listSavedBusinesses(user.id);
  }

  @Post('saved/:businessId')
  @Roles(UserRole.INVESTOR)
  @ApiOperation({ summary: 'Bookmark a discoverable enterprise' })
  async save(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SaveBusinessDto,
  ): Promise<{ saved: boolean }> {
    return this.discoveryService.saveBusiness(user.id, businessId, dto);
  }

  @Delete('saved/:businessId')
  @Roles(UserRole.INVESTOR)
  @ApiOperation({ summary: 'Remove a bookmarked enterprise' })
  async unsave(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ saved: boolean }> {
    return this.discoveryService.unsaveBusiness(user.id, businessId);
  }
}

