import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthenticatedUser, CurrentUser, Roles } from '../common/decorators/auth.decorators';
import {
  BusinessConnectionRequestView,
  ConnectionsService,
  InvestorConnectionRequestView,
} from './connections.service';
import { CreateConnectionRequestDto, RespondConnectionDto } from './dto/connections.dto';

@ApiTags('Business Connections')
@ApiBearerAuth()
@Controller('businesses/:businessId/connections')
export class ConnectionsController {
  constructor(private readonly connectionsService: ConnectionsService) {}

  @Get()
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List incoming investor connection requests for a business' })
  async listForBusiness(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<BusinessConnectionRequestView[]> {
    return this.connectionsService.listForBusiness(businessId, user);
  }

  @Patch(':requestId/respond')
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Accept or decline a pending investor connection request' })
  async respond(
    @Param('businessId') businessId: string,
    @Param('requestId') requestId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RespondConnectionDto,
  ): Promise<BusinessConnectionRequestView> {
    return this.connectionsService.respondToRequest(businessId, requestId, user, dto);
  }
}

@ApiTags('Investor Connections')
@ApiBearerAuth()
@Controller('connections')
export class InvestorConnectionsController {
  constructor(private readonly connectionsService: ConnectionsService) {}

  @Post()
  @Roles(UserRole.INVESTOR)
  @ApiOperation({ summary: 'Submit a connection request to a discoverable enterprise' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateConnectionRequestDto,
  ): Promise<InvestorConnectionRequestView> {
    return this.connectionsService.createInvestorRequest(user, dto);
  }

  @Get('mine')
  @Roles(UserRole.INVESTOR)
  @ApiOperation({ summary: 'List connection requests submitted by the authenticated investor' })
  async listMine(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<InvestorConnectionRequestView[]> {
    return this.connectionsService.listForInvestor(user.id);
  }

  @Patch(':requestId/withdraw')
  @Roles(UserRole.INVESTOR)
  @ApiOperation({ summary: 'Withdraw a PENDING connection request' })
  async withdraw(
    @Param('requestId') requestId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<InvestorConnectionRequestView> {
    return this.connectionsService.withdrawInvestorRequest(requestId, user);
  }
}
