import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthenticatedUser, CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { PaginatedResponse } from '../common/dto/pagination.dto';
import { CreateRecordDto, ListRecordsQueryDto, UpdateRecordDto } from './dto/records.dto';
import { FinancialRecordView, RecordsService } from './records.service';

@ApiTags('Business Records')
@ApiBearerAuth()
@Controller('businesses/:businessId/records')
export class RecordsController {
  constructor(private readonly recordsService: RecordsService) {}

  @Post()
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a sales, expense, operational, or inventory record' })
  async create(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateRecordDto,
  ): Promise<FinancialRecordView> {
    return this.recordsService.createRecord(businessId, user, dto);
  }

  @Get()
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List filtered, paginated records for an authorized business' })
  async list(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListRecordsQueryDto,
  ): Promise<PaginatedResponse<FinancialRecordView>> {
    return this.recordsService.listRecords(businessId, user, query);
  }

  @Patch(':recordId')
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Update an existing business record' })
  async update(
    @Param('businessId') businessId: string,
    @Param('recordId') recordId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateRecordDto,
  ): Promise<FinancialRecordView> {
    return this.recordsService.updateRecord(businessId, recordId, user, dto);
  }

  @Delete(':recordId')
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Soft-archive a business record (preserves audit trail)' })
  async archive(
    @Param('businessId') businessId: string,
    @Param('recordId') recordId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ archived: boolean; id: string }> {
    return this.recordsService.archiveRecord(businessId, recordId, user);
  }
}

