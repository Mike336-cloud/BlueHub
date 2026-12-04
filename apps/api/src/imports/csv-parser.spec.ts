import { BadRequestException } from '@nestjs/common';
import { parseAndValidateRecordsCsv } from './csv-parser';

describe('parseAndValidateRecordsCsv', () => {
  it('parses valid rows with BOM, flexible headers, and default KES currency', () => {
    const csv = [
      '\uFEFFrecord_date,record_type,amount,currency,category,description',
      '2026-10-01,sale,125000.50,kes,Wholesale,Fresh snapper order',
      '2026-10-02,EXPENSE,"45,250.25",,Ice & Fuel,Cold storage power',
    ].join('\n');

    const result = parseAndValidateRecordsCsv(csv);
    expect(result.totalRows).toBe(2);
    expect(result.rejectedRows).toEqual([]);
    expect(result.acceptedRows).toHaveLength(2);
    expect(result.acceptedRows[0]).toMatchObject({
      rowNumber: 2,
      recordType: 'SALE',
      amount: 125000.5,
      currency: 'KES',
      category: 'Wholesale',
      description: 'Fresh snapper order',
    });
    expect(result.acceptedRows[1]).toMatchObject({
      rowNumber: 3,
      recordType: 'EXPENSE',
      amount: 45250.25,
      currency: 'KES',
    });
  });

  it('rejects invalid dates, unknown record types, negative amounts, and excessive decimals per row', () => {
    const csv = [
      'date,recordType,amount,currency,category,description',
      '2026-10-10,SALE,5000,KES,Sales,Valid row',
      '2026-02-30,SALE,5000,KES,Sales,Impossible calendar date',
      '2026-10-11,LOAN,5000,KES,Debt,Invalid record type',
      '2026-10-12,EXPENSE,-200,KES,Ops,Negative amount',
      '2026-10-13,EXPENSE,100.123,KES,Ops,Too many decimals',
      '2026-10-14,SALE,100,KE,Ops,A',
    ].join('\n');

    const result = parseAndValidateRecordsCsv(csv);
    expect(result.totalRows).toBe(6);
    expect(result.acceptedRows).toHaveLength(1);
    expect(result.rejectedRows).toHaveLength(5);

    expect(result.rejectedRows[0]?.rowNumber).toBe(3);
    expect(result.rejectedRows[0]?.errors[0]).toContain('calendar date');

    expect(result.rejectedRows[1]?.rowNumber).toBe(4);
    expect(result.rejectedRows[1]?.errors[0]).toContain('recordType');

    expect(result.rejectedRows[2]?.rowNumber).toBe(5);
    expect(result.rejectedRows[2]?.errors[0]).toContain('non-negative');

    expect(result.rejectedRows[3]?.rowNumber).toBe(6);
    expect(result.rejectedRows[3]?.errors[0]).toContain('2 decimal places');

    expect(result.rejectedRows[4]?.rowNumber).toBe(7);
    expect(result.rejectedRows[4]?.errors).toHaveLength(2);
  });

  it('throws BadRequestException when required columns are missing', () => {
    const csv = 'date,amount\n2026-10-01,500\n';
    expect(() => parseAndValidateRecordsCsv(csv)).toThrow(BadRequestException);
  });
});

