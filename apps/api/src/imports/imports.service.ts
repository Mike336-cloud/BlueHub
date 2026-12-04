import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  BusinessMemberRole,
  DataImportStatus,
  Prisma,
  RecordType,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { BusinessesService } from '../businesses/businesses.service';
import { AuthenticatedUser } from '../common/decorators/auth.decorators';
import {
  buildPaginatedResponse,
  PaginatedResponse,
  PaginationQueryDto,
} from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';
import { parseAndValidateRecordsCsv, RejectedCsvRow } from './csv-parser';

export interface DataImportSummaryView {
  id: string;
  businessId: string;
  fileName: string;
  status: DataImportStatus;
  totalRows: number;
  acceptedRows: number;
  rejectedRows: number;
  rowErrors: RejectedCsvRow[];
  createdAt: Date;
}

@Injectable()
export class ImportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly businessesService: BusinessesService,
    private readonly auditService: AuditService,
  ) {}

  private toView(item: {
    id: string;
    businessId: string;
    fileName: string;
    status: DataImportStatus;
    totalRows: number;
    acceptedRows: number;
    rejectedRows: number;
    rowErrors: Prisma.JsonValue | null;
    createdAt: Date;
  }): DataImportSummaryView {
    return {
      id: item.id,
      businessId: item.businessId,
      fileName: item.fileName,
      status: item.status,
      totalRows: item.totalRows,
      acceptedRows: item.acceptedRows,
      rejectedRows: item.rejectedRows,
      rowErrors: Array.isArray(item.rowErrors)
        ? (item.rowErrors as unknown as RejectedCsvRow[])
        : [],
      createdAt: item.createdAt,
    };
  }

  async importCsv(
    businessId: string,
    user: AuthenticatedUser,
    file: Express.Multer.File | undefined,
  ): Promise<DataImportSummaryView> {
    await this.businessesService.assertMemberAccess(businessId, user, [
      BusinessMemberRole.OWNER,
      BusinessMemberRole.MANAGER,
    ]);

    if (!file) {
      throw new BadRequestException('A CSV file is required.');
    }

    const lowerName = file.originalname.toLowerCase();
    const allowedMime = new Set([
      'text/csv',
      'application/csv',
      'application/vnd.ms-excel',
      'text/plain',
    ]);
    if (!lowerName.endsWith('.csv') && !allowedMime.has(file.mimetype)) {
      throw new BadRequestException('Only .csv files are permitted.');
    }

    const csvText = file.buffer.toString('utf8');
    const parsed = parseAndValidateRecordsCsv(csvText);

    const status =
      parsed.acceptedRows.length === 0
        ? DataImportStatus.FAILED
        : parsed.rejectedRows.length > 0
          ? DataImportStatus.COMPLETED_WITH_ERRORS
          : DataImportStatus.COMPLETED;

    const savedImport = await this.prisma.$transaction(async (tx) => {
      const importRecord = await tx.dataImport.create({
        data: {
          businessId,
          uploadedByUserId: user.id,
          fileName: file.originalname,
          status,
          totalRows: parsed.totalRows,
          acceptedRows: parsed.acceptedRows.length,
          rejectedRows: parsed.rejectedRows.length,
          rowErrors: parsed.rejectedRows as unknown as Prisma.InputJsonValue,
        },
      });

      if (parsed.acceptedRows.length > 0) {
        await tx.financialRecord.createMany({
          data: parsed.acceptedRows.map((row) => ({
            businessId,
            dataImportId: importRecord.id,
            recordType: row.recordType as RecordType,
            amount: new Prisma.Decimal(row.amount.toFixed(2)),
            currency: row.currency,
            recordDate: row.recordDate,
            category: row.category,
            description: row.description,
            isDemoData: false,
          })),
        });
      }

      await this.auditService.log(
        {
          actorUserId: user.id,
          businessId,
          action: 'CSV_IMPORT_PROCESSED',
          targetType: 'DataImport',
          targetId: importRecord.id,
          metadata: {
            fileName: file.originalname,
            status,
            totalRows: parsed.totalRows,
            acceptedRows: parsed.acceptedRows.length,
            rejectedRows: parsed.rejectedRows.length,
          },
        },
        tx,
      );

      return importRecord;
    });

    return this.toView(savedImport);
  }

  async listImports(
    businessId: string,
    user: AuthenticatedUser,
    query: PaginationQueryDto,
  ): Promise<PaginatedResponse<DataImportSummaryView>> {
    await this.businessesService.assertMemberAccess(businessId, user);

    const skip = (query.page - 1) * query.limit;
    const where = { businessId };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.dataImport.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      this.prisma.dataImport.count({ where }),
    ]);

    return buildPaginatedResponse(
      rows.map((r) => this.toView(r)),
      total,
      query.page,
      query.limit,
    );
  }

  async getImportDetail(
    businessId: string,
    importId: string,
    user: AuthenticatedUser,
  ): Promise<DataImportSummaryView> {
    await this.businessesService.assertMemberAccess(businessId, user);

    const found = await this.prisma.dataImport.findFirst({
      where: { id: importId, businessId },
    });
    if (!found) {
      throw new NotFoundException('Import job not found for this business.');
    }

    return this.toView(found);
  }
}

