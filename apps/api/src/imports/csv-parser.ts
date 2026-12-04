import { CSV_MAX_ROWS, RECORD_TYPES, RecordType } from '@bluehub/shared';
import { BadRequestException } from '@nestjs/common';
import { parse } from 'csv-parse/sync';

export interface ValidatedCsvRecordRow {
  rowNumber: number;
  recordDate: Date;
  recordType: RecordType;
  amount: number;
  currency: string;
  category: string | null;
  description: string;
}

export interface RejectedCsvRow {
  rowNumber: number;
  raw: Record<string, string>;
  errors: string[];
}

export interface CsvParseResult {
  totalRows: number;
  acceptedRows: ValidatedCsvRecordRow[];
  rejectedRows: RejectedCsvRow[];
}

const VALID_RECORD_TYPES = new Set<string>(RECORD_TYPES);

function normalizeHeader(header: string): string {
  const cleaned = header.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  if (cleaned === 'date' || cleaned === 'recorddate') return 'date';
  if (cleaned === 'type' || cleaned === 'recordtype') return 'recordType';
  if (cleaned === 'amount' || cleaned === 'value') return 'amount';
  if (cleaned === 'currency') return 'currency';
  if (cleaned === 'category') return 'category';
  if (cleaned === 'description' || cleaned === 'notes') return 'description';
  return header.trim();
}

function parseStrictUtcDate(raw: string): Date | null {
  const trimmed = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function parseAndValidateRecordsCsv(csvContent: string): CsvParseResult {
  const trimmed = csvContent.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    throw new BadRequestException('CSV file is empty.');
  }

  let rawRows: Array<Record<string, string>>;
  let detectedColumns: string[] = [];

  try {
    rawRows = parse(trimmed, {
      columns: (headers: string[]) => {
        detectedColumns = headers.map(normalizeHeader);
        return detectedColumns;
      },
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    }) as Array<Record<string, string>>;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Malformed CSV syntax';
    throw new BadRequestException(`Failed to parse CSV: ${msg}`);
  }

  const requiredColumns = ['date', 'recordType', 'amount', 'description'];
  const missingColumns = requiredColumns.filter((col) => !detectedColumns.includes(col));
  if (missingColumns.length > 0) {
    throw new BadRequestException(
      `Missing required CSV columns: ${missingColumns.join(', ')}. Expected: date, recordType, amount, currency, category, description.`,
    );
  }

  if (rawRows.length === 0) {
    throw new BadRequestException('CSV file contains headers but no data rows.');
  }

  if (rawRows.length > CSV_MAX_ROWS) {
    throw new BadRequestException(`CSV exceeds maximum allowed ${CSV_MAX_ROWS} rows per upload.`);
  }

  const acceptedRows: ValidatedCsvRecordRow[] = [];
  const rejectedRows: RejectedCsvRow[] = [];

  rawRows.forEach((row, index) => {
    const rowNumber = index + 2; // 1-indexed including header row
    const errors: string[] = [];

    const rawDate = (row['date'] ?? '').trim();
    const parsedDate = parseStrictUtcDate(rawDate);
    if (!parsedDate) {
      errors.push('date must be a valid YYYY-MM-DD calendar date');
    }

    const rawType = (row['recordType'] ?? '').trim().toUpperCase();
    if (!VALID_RECORD_TYPES.has(rawType)) {
      errors.push(`recordType must be one of: ${RECORD_TYPES.join(', ')}`);
    }

    const rawAmount = (row['amount'] ?? '').trim().replace(/,/g, '');
    const parsedAmount = Number(rawAmount);
    if (rawAmount === '' || !Number.isFinite(parsedAmount) || parsedAmount < 0) {
      errors.push('amount must be a valid non-negative number');
    } else if (!/^\d+(?:\.\d{1,2})?$/.test(rawAmount)) {
      errors.push('amount can have at most 2 decimal places');
    }

    const rawCurrency = (row['currency'] ?? '').trim().toUpperCase() || 'KES';
    if (!/^[A-Z]{3}$/.test(rawCurrency)) {
      errors.push('currency must be a 3-letter ISO code (e.g., KES)');
    }

    const rawDescription = (row['description'] ?? '').trim();
    if (rawDescription.length < 2 || rawDescription.length > 500) {
      errors.push('description must be between 2 and 500 characters');
    }

    const rawCategory = (row['category'] ?? '').trim();
    if (rawCategory.length > 100) {
      errors.push('category cannot exceed 100 characters');
    }

    if (errors.length > 0 || !parsedDate) {
      rejectedRows.push({
        rowNumber,
        raw: row,
        errors,
      });
    } else {
      acceptedRows.push({
        rowNumber,
        recordDate: parsedDate,
        recordType: rawType as RecordType,
        amount: Math.round(parsedAmount * 100) / 100,
        currency: rawCurrency,
        category: rawCategory || null,
        description: rawDescription,
      });
    }
  });

  return {
    totalRows: rawRows.length,
    acceptedRows,
    rejectedRows,
  };
}
