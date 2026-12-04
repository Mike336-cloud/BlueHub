import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthenticatedUser, CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { PaginatedResponse } from '../common/dto/pagination.dto';
import {
  CreateOpportunityDto,
  ListOpportunitiesQueryDto,
  UpdateOpportunityDto,
} from './dto/opportunities.dto';
import { OpportunitiesService, OpportunityView } from './opportunities.service';

@ApiTags('Market & Sector Opportunities')
@ApiBearerAuth()
@Controller('opportunities')
export class OpportunitiesController {
  constructor(private readonly opportunitiesService: OpportunitiesService) {}

  @Get()
  @Roles(UserRole.BUSINESS_OWNER, UserRole.INVESTOR, UserRole.ADMIN)
  @ApiOperation({ summary: 'Browse filtered market, procurement, and sector opportunities' })
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListOpportunitiesQueryDto,
  ): Promise<PaginatedResponse<OpportunityView>> {
    return this.opportunitiesService.list(user, query);
  }

  @Get(':id')
  @Roles(UserRole.BUSINESS_OWNER, UserRole.INVESTOR, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get opportunity details' })
  async getOne(@Param('id') id: string): Promise<OpportunityView> {
    return this.opportunitiesService.getById(id);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Admin: create a new opportunity listing' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateOpportunityDto,
  ): Promise<OpportunityView> {
    return this.opportunitiesService.create(user.id, dto);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Admin: update opportunity listing or status' })
  async update(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateOpportunityDto,
  ): Promise<OpportunityView> {
    return this.opportunitiesService.update(id, user.id, dto);
  }
}

