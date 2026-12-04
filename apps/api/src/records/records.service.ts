import { Injectable, NotFoundException } from '@nestjs/common';
import { BusinessMemberRole, Prisma, RecordType } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { BusinessesService } from '../businesses/businesses.service';
import { AuthenticatedUser } from '../common/decorators/auth.decorators';
import { buildPaginatedResponse, PaginatedResponse } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRecordDto, ListRecordsQueryDto, UpdateRecordDto } from './dto/records.dto';

export interface FinancialRecordView {
  id: string;
  businessId: string;
  recordType: RecordType;
  amount: number;
  currency: string;
  recordDate: string;
  category: string | null;
  description: string;
  metadata: Prisma.JsonValue | null;
  dataImportId: string | null;
  isDemoData: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const FORBIDDEN_COORDINATE_KEYS = new Set([
  'lat',
  'latitude',
  'lng',
  'lon',
  'longitude',
  'gps',
  'coordinates',
  'fishingcoordinates',
]);

export function sanitizeRecordMetadata(
  metadata: Record<string, unknown> | undefined,
): Prisma.InputJsonValue | undefined {
  if (!metadata) {
    return undefined;
  }
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (!FORBIDDEN_COORDINATE_KEYS.has(key.toLowerCase().replace(/[^a-z]/g, ''))) {
      cleaned[key] = value;
    }
  }
  return Object.keys(cleaned).length > 0
    ? (cleaned as unknown as Prisma.InputJsonValue)
    : undefined;
}

@Injectable()
export class RecordsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly businessesService: BusinessesService,
    private readonly auditService: AuditService,
  ) {}

  private toView(record: {
    id: string;
    businessId: string;
    recordType: RecordType;
    amount: Prisma.Decimal;
    currency: string;
    recordDate: Date;
    category: string | null;
    description: string;
    metadata: Prisma.JsonValue | null;
    dataImportId: string | null;
    isDemoData: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): FinancialRecordView {
    return {
      id: record.id,
      businessId: record.businessId,
      recordType: record.recordType,
      amount: Number(record.amount.toFixed(2)),
      currency: record.currency,
      recordDate: record.recordDate.toISOString().slice(0, 10),
      category: record.category,
      description: record.description,
      metadata: record.metadata,
      dataImportId: record.dataImportId,
      isDemoData: record.isDemoData,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }

  private toUtcDate(dateString: string): Date {
    const date = new Date(dateString);
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  }

  async createRecord(
    businessId: string,
    user: AuthenticatedUser,
    dto: CreateRecordDto,
  ): Promise<FinancialRecordView> {
    await this.businessesService.assertMemberAccess(businessId, user, [
      BusinessMemberRole.OWNER,
      BusinessMemberRole.MANAGER,
    ]);

    const metadata = sanitizeRecordMetadata(dto.metadata);
    const created = await this.prisma.financialRecord.create({
      data: {
        businessId,
        recordType: dto.recordType,
        amount: new Prisma.Decimal(dto.amount.toFixed(2)),
        currency: (dto.currency ?? 'KES').toUpperCase(),
        recordDate: this.toUtcDate(dto.recordDate),
        category: dto.category?.trim() || null,
        description: dto.description.trim(),
        ...(metadata !== undefined ? { metadata } : {}),
        isDemoData: false,
      },
    });

    return this.toView(created);
  }

  async listRecords(
    businessId: string,
    user: AuthenticatedUser,
    query: ListRecordsQueryDto,
  ): Promise<PaginatedResponse<FinancialRecordView>> {
    await this.businessesService.assertMemberAccess(businessId, user);

    const where: Prisma.FinancialRecordWhereInput = {
      businessId,
      archivedAt: null,
      ...(query.recordType ? { recordType: query.recordType } : {}),
      ...(query.category
        ? { category: { contains: query.category.trim(), mode: 'insensitive' } }
        : {}),
      ...(query.search
        ? {
            OR: [
              { description: { contains: query.search.trim(), mode: 'insensitive' } },
              { category: { contains: query.search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(query.startDate || query.endDate
        ? {
            recordDate: {
              ...(query.startDate ? { gte: this.toUtcDate(query.startDate) } : {}),
              ...(query.endDate ? { lte: this.toUtcDate(query.endDate) } : {}),
            },
          }
        : {}),
    };

    const skip = (query.page - 1) * query.limit;
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.financialRecord.findMany({
        where,
        orderBy: [{ recordDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: query.limit,
      }),
      this.prisma.financialRecord.count({ where }),
    ]);

    return buildPaginatedResponse(
      rows.map((r) => this.toView(r)),
      total,
      query.page,
      query.limit,
    );
  }

  async updateRecord(
    businessId: string,
    recordId: string,
    user: AuthenticatedUser,
    dto: UpdateRecordDto,
  ): Promise<FinancialRecordView> {
    await this.businessesService.assertMemberAccess(businessId, user, [
      BusinessMemberRole.OWNER,
      BusinessMemberRole.MANAGER,
    ]);

    const existing = await this.prisma.financialRecord.findFirst({
      where: { id: recordId, businessId, archivedAt: null },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Record not found for this business.');
    }

    const metadata = dto.metadata !== undefined ? sanitizeRecordMetadata(dto.metadata) : undefined;
    const updated = await this.prisma.financialRecord.update({
      where: { id: recordId },
      data: {
        ...(dto.recordType !== undefined ? { recordType: dto.recordType } : {}),
        ...(dto.amount !== undefined ? { amount: new Prisma.Decimal(dto.amount.toFixed(2)) } : {}),
        ...(dto.currency !== undefined ? { currency: dto.currency.toUpperCase() } : {}),
        ...(dto.recordDate !== undefined ? { recordDate: this.toUtcDate(dto.recordDate) } : {}),
        ...(dto.category !== undefined ? { category: dto.category.trim() || null } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
        ...(metadata !== undefined ? { metadata } : {}),
      },
    });

    return this.toView(updated);
  }

  async archiveRecord(
    businessId: string,
    recordId: string,
    user: AuthenticatedUser,
  ): Promise<{ archived: boolean; id: string }> {
    await this.businessesService.assertMemberAccess(businessId, user, [
      BusinessMemberRole.OWNER,
      BusinessMemberRole.MANAGER,
    ]);

    const existing = await this.prisma.financialRecord.findFirst({
      where: { id: recordId, businessId, archivedAt: null },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Record not found for this business.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.financialRecord.update({
        where: { id: recordId },
        data: { archivedAt: new Date() },
      });
      await this.auditService.log(
        {
          actorUserId: user.id,
          businessId,
          action: 'FINANCIAL_RECORD_ARCHIVED',
          targetType: 'FinancialRecord',
          targetId: recordId,
        },
        tx,
      );
    });

    return { archived: true, id: recordId };
  }
}

