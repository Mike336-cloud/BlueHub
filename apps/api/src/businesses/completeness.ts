import { sectorProfileSchemaDefinition } from '@bluehub/shared';
import type { Prisma } from '@prisma/client';

export interface CompletenessInput {
  name: string;
  description: string;
  yearEstablished: number | null;
  county: string;
  town: string | null;
  productsServices: string[];
  targetCustomers: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  operationalCapacity: string | null;
  employeeCount: number | null;
  sectorSchemaRaw: Prisma.JsonValue;
  profileDataRaw: Prisma.JsonValue | null;
  investmentProfile: {
    growthObjectives: string | null;
    seekingFunding: boolean;
    fundingAmountMin: Prisma.Decimal | null;
    fundingAmountMax: Prisma.Decimal | null;
    fundingPurpose: string | null;
    partnershipInterests: string[];
  } | null;
}

export interface BusinessCompletenessResult {
  scorePercent: number;
  completedCount: number;
  totalCount: number;
  missingCoreFields: string[];
  missingSectorFields: string[];
  missingInvestmentFields: string[];
}

export function calculateBusinessCompleteness(input: CompletenessInput): BusinessCompletenessResult {
  const missingCoreFields: string[] = [];
  const missingSectorFields: string[] = [];
  const missingInvestmentFields: string[] = [];

  let totalCount = 0;
  let completedCount = 0;

  const check = (present: boolean, label: string, bucket: string[]): void => {
    totalCount += 1;
    if (present) {
      completedCount += 1;
    } else {
      bucket.push(label);
    }
  };

  check(input.name.trim().length > 0, 'Business Name', missingCoreFields);
  check(input.description.trim().length >= 20, 'Detailed Business Description', missingCoreFields);
  check(input.yearEstablished !== null, 'Year Established', missingCoreFields);
  check(input.county.trim().length > 0, 'County', missingCoreFields);
  check(Boolean(input.town && input.town.trim().length > 0), 'Town / Operating Area', missingCoreFields);
  check(input.productsServices.length > 0, 'Products and Services', missingCoreFields);
  check(
    Boolean(input.targetCustomers && input.targetCustomers.trim().length > 0),
    'Target Customers',
    missingCoreFields,
  );
  check(
    Boolean(input.contactEmail || input.contactPhone),
    'Business Contact Information',
    missingCoreFields,
  );
  check(
    Boolean(input.operationalCapacity && input.operationalCapacity.trim().length > 0),
    'Operational Capacity',
    missingCoreFields,
  );
  check(input.employeeCount !== null, 'Employee Count', missingCoreFields);

  const parsedSchema = sectorProfileSchemaDefinition.safeParse(input.sectorSchemaRaw);
  const profileObj =
    input.profileDataRaw &&
    typeof input.profileDataRaw === 'object' &&
    !Array.isArray(input.profileDataRaw)
      ? (input.profileDataRaw as Record<string, unknown>)
      : {};

  if (parsedSchema.success) {
    for (const field of parsedSchema.data.fields) {
      const value = profileObj[field.key];
      const present =
        value !== undefined &&
        value !== null &&
        value !== '' &&
        !(Array.isArray(value) && value.length === 0);
      check(present, field.label, missingSectorFields);
    }
  }

  const inv = input.investmentProfile;
  check(
    Boolean(inv?.growthObjectives && inv.growthObjectives.trim().length > 0),
    'Growth Objectives',
    missingInvestmentFields,
  );
  check(
    Boolean(inv && inv.partnershipInterests.length > 0),
    'Partnership Interests',
    missingInvestmentFields,
  );

  if (inv?.seekingFunding) {
    check(
      inv.fundingAmountMin !== null || inv.fundingAmountMax !== null,
      'Funding Amount Range',
      missingInvestmentFields,
    );
    check(
      Boolean(inv.fundingPurpose && inv.fundingPurpose.trim().length > 0),
      'Funding Purpose',
      missingInvestmentFields,
    );
  }

  const scorePercent = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

  return {
    scorePercent,
    completedCount,
    totalCount,
    missingCoreFields,
    missingSectorFields,
    missingInvestmentFields,
  };
}

