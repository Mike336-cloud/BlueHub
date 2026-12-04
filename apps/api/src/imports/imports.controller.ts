import { CSV_MAX_FILE_SIZE_BYTES } from '@bluehub/shared';
import {
  Controller,
  Get,
  Header,
  Param,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthenticatedUser, CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { PaginatedResponse, PaginationQueryDto } from '../common/dto/pagination.dto';
import { DataImportSummaryView, ImportsService } from './imports.service';

@ApiTags('CSV Imports')
@ApiBearerAuth()
@Controller('businesses/:businessId/imports')
export class ImportsController {
  constructor(private readonly importsService: ImportsService) {}

  @Post()
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: CSV_MAX_FILE_SIZE_BYTES },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
      required: ['file'],
    },
  })
  @ApiOperation({
    summary: 'Upload and validate a CSV of business records with row-level error reporting',
  })
  async uploadCsv(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<DataImportSummaryView> {
    return this.importsService.importCsv(businessId, user, file);
  }

  @Get('template')
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="bluehub-records-template.csv"')
  @ApiOperation({ summary: 'Download CSV import template with expected columns' })
  getTemplate(): string {
    return [
      'date,recordType,amount,currency,category,description',
      '2026-10-01,SALE,145000,KES,Seafood Sales,Wholesale chilled snapper order',
      '2026-10-03,EXPENSE,42000,KES,Cold-Chain Power,Solar battery and ice maintenance',
      '2026-10-05,OPERATIONAL,1200,KES,Processing Volume,1200 kg processed batch',
    ].join('\n');
  }

  @Get()
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List CSV import summaries for an authorized business' })
  async list(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PaginationQueryDto,
  ): Promise<PaginatedResponse<DataImportSummaryView>> {
    return this.importsService.listImports(businessId, user, query);
  }

  @Get(':importId')
  @Roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get detailed import summary including rejected rows and reasons' })
  async detail(
    @Param('businessId') businessId: string,
    @Param('importId') importId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<DataImportSummaryView> {
    return this.importsService.getImportDetail(businessId, importId, user);
  }
}

