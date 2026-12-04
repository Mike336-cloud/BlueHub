import { Body, Controller, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthenticatedUser, CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { BusinessCompletenessResult } from './completeness';
import { BusinessDetailView, BusinessesService } from './businesses.service';
import {
  CreateBusinessDto,
  UpdateBusinessDto,
  UpsertBusinessProfileDto,
} from './dto/businesses.dto';

@ApiTags('Businesses')
@ApiBearerAuth()
@Controller('businesses')
export class BusinessesController {
  constructor(private readonly businessesService: BusinessesService) {}

  @Post()
  @Roles(UserRole.BUSINESS_OWNER)
  @ApiOperation({ summary: 'Create a new business enterprise and mark owner onboarding complete' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateBusinessDto,
  ): Promise<BusinessDetailView> {
    return this.businessesService.createBusiness(user, dto);
  }

  @Get('mine')
  @Roles(UserRole.BUSINESS_OWNER)
  @ApiOperation({ summary: 'List enterprises owned or managed by the authenticated user' })
  async listMine(@CurrentUser() user: AuthenticatedUser): Promise<BusinessDetailView[]> {
    return this.businessesService.listMine(user.id);
  }

  @Get(':id')
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get enterprise details (requires business membership or admin)' })
  async getOne(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<BusinessDetailView> {
    return this.businessesService.getById(id, user);
  }

  @Patch(':id')
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Update core enterprise profile details' })
  async update(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateBusinessDto,
  ): Promise<BusinessDetailView> {
    return this.businessesService.updateBusiness(id, user, dto);
  }

  @Put(':id/profile')
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Update sector-specific profile attributes and investment/funding profile',
  })
  async upsertProfile(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpsertBusinessProfileDto,
  ): Promise<BusinessDetailView> {
    return this.businessesService.upsertProfile(id, user, dto);
  }

  @Get(':id/completeness')
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Compute deterministic profile completeness score and missing fields' })
  async getCompleteness(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<BusinessCompletenessResult> {
    return this.businessesService.getCompleteness(id, user);
  }
}

