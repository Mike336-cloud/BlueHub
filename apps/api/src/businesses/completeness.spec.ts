import { Prisma } from '@prisma/client';
import { calculateBusinessCompleteness } from './completeness';

describe('calculateBusinessCompleteness', () => {
  const sampleSchema = {
    version: 1,
    fields: [
      { key: 'primaryProducts', label: 'Primary Products', type: 'text', required: true },
      { key: 'hasColdChain', label: 'Cold Chain', type: 'boolean', required: true },
    ],
  };

  it('computes 100% when all core, sector, and investment fields are present', () => {
    const result = calculateBusinessCompleteness({
      name: 'Kilifi Aqua Ltd',
      description: 'Sustainable coastal aquaculture facility producing tilapia in Kilifi.',
      yearEstablished: 2022,
      county: 'Kilifi',
      town: 'Kilifi',
      productsServices: ['Tilapia'],
      targetCustomers: 'Coastal hotels',
      contactEmail: 'info@kilifiaqua.ke',
      contactPhone: null,
      operationalCapacity: '5 tonnes/month',
      employeeCount: 12,
      sectorSchemaRaw: sampleSchema,
      profileDataRaw: {
        primaryProducts: 'Tilapia',
        hasColdChain: true,
      },
      investmentProfile: {
        growthObjectives: 'Double pond capacity',
        seekingFunding: true,
        fundingAmountMin: new Prisma.Decimal('1000000'),
        fundingAmountMax: new Prisma.Decimal('2000000'),
        fundingPurpose: 'Solar cold room',
        partnershipInterests: ['Equipment Leasing'],
      },
    });

    expect(result.scorePercent).toBe(100);
    expect(result.missingCoreFields).toEqual([]);
    expect(result.missingSectorFields).toEqual([]);
    expect(result.missingInvestmentFields).toEqual([]);
  });

  it('reports missing core, sector, and funding fields accurately', () => {
    const result = calculateBusinessCompleteness({
      name: 'New Venture',
      description: 'Short desc',
      yearEstablished: null,
      county: 'Mombasa',
      town: null,
      productsServices: [],
      targetCustomers: null,
      contactEmail: null,
      contactPhone: null,
      operationalCapacity: null,
      employeeCount: null,
      sectorSchemaRaw: sampleSchema,
      profileDataRaw: { primaryProducts: 'Crab' },
      investmentProfile: {
        growthObjectives: null,
        seekingFunding: true,
        fundingAmountMin: null,
        fundingAmountMax: null,
        fundingPurpose: null,
        partnershipInterests: [],
      },
    });

    expect(result.scorePercent).toBeLessThan(50);
    expect(result.missingCoreFields).toContain('Detailed Business Description');
    expect(result.missingSectorFields).toEqual(['Cold Chain']);
    expect(result.missingInvestmentFields).toEqual([
      'Growth Objectives',
      'Partnership Interests',
      'Funding Amount Range',
      'Funding Purpose',
    ]);
  });
});

