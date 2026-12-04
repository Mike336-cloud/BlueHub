import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthenticatedUser, CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { PaginatedResponse } from '../common/dto/pagination.dto';
import {
  AdminBusinessView,
  AdminService,
  AdminUserView,
  AuditLogView,
  PlatformStatsView,
} from './admin.service';
import {
  AdminAuditLogsQueryDto,
  AdminBusinessesQueryDto,
  AdminUsersQueryDto,
  ModerateBusinessDto,
  UpdateUserStatusDto,
} from './dto/admin.dto';

@ApiTags('Administration')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('stats')
  @ApiOperation({ summary: 'Admin: get live platform statistics' })
  async stats(): Promise<PlatformStatsView> {
    return this.adminService.getStats();
  }

  @Get('users')
  @ApiOperation({ summary: 'Admin: list and filter platform user accounts' })
  async users(@Query() query: AdminUsersQueryDto): Promise<PaginatedResponse<AdminUserView>> {
    return this.adminService.listUsers(query);
  }

  @Patch('users/:userId/status')
  @ApiOperation({ summary: 'Admin: activate or suspend a user account' })
  async updateUserStatus(
    @Param('userId') userId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateUserStatusDto,
  ): Promise<AdminUserView> {
    return this.adminService.updateUserStatus(userId, user.id, dto);
  }

  @Get('businesses')
  @ApiOperation({ summary: 'Admin: list and filter registered enterprises' })
  async businesses(
    @Query() query: AdminBusinessesQueryDto,
  ): Promise<PaginatedResponse<AdminBusinessView>> {
    return this.adminService.listBusinesses(query);
  }

  @Patch('businesses/:businessId/moderation')
  @ApiOperation({ summary: 'Admin: update enterprise verification status or archival flag' })
  async moderateBusiness(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ModerateBusinessDto,
  ): Promise<AdminBusinessView> {
    return this.adminService.moderateBusiness(businessId, user.id, dto);
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'Admin: inspect platform security and moderation audit logs' })
  async auditLogs(
    @Query() query: AdminAuditLogsQueryDto,
  ): Promise<PaginatedResponse<AuditLogView>> {
    return this.adminService.listAuditLogs(query);
  }
}

