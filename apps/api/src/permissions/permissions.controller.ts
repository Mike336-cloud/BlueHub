import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthenticatedUser, CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { CreateShareGrantDto, UpdateDataPermissionDto } from './dto/permissions.dto';
import { PermissionsOverviewView, PermissionsService } from './permissions.service';

@ApiTags('Data Permissions & Sharing')
@ApiBearerAuth()
@Controller('businesses/:businessId/permissions')
export class PermissionsController {
  constructor(private readonly permissionsService: PermissionsService) {}

  @Get()
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get visibility settings, investor share grants, and sharing audit history' })
  async getOverview(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PermissionsOverviewView> {
    return this.permissionsService.getOverview(businessId, user);
  }

  @Patch()
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Update discovery visibility and default shared summary categories' })
  async updatePermissions(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateDataPermissionDto,
  ): Promise<PermissionsOverviewView> {
    return this.permissionsService.updatePermissions(businessId, user, dto);
  }

  @Post('grants')
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Grant explicit SHARED_WITH_INVESTOR data access to an investor' })
  async issueGrant(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateShareGrantDto,
  ): Promise<PermissionsOverviewView> {
    return this.permissionsService.issueShareGrant(businessId, user, dto);
  }

  @Post('grants/:grantId/revoke')
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Revoke an active investor data share grant' })
  async revokeGrant(
    @Param('businessId') businessId: string,
    @Param('grantId') grantId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PermissionsOverviewView> {
    return this.permissionsService.revokeShareGrant(businessId, grantId, user);
  }
}

