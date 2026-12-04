import {
  AIReportStatus,
  AIReportType,
  BusinessStage,
  BusinessVerificationStatus,
  ConnectionStatus,
  OpportunityStatus,
  OpportunityType,
  Prisma,
  PrismaClient,
  RecordType,
  SectorStatus,
  ShareGrantStatus,
  UserRole,
  UserStatus,
  VisibilityLevel,
} from '@prisma/client';
import * as argon2 from 'argon2';
import {
  AI_INFORMATIONAL_DISCLAIMER,
  SectorProfileSchemaDefinition,
  validateSectorProfilePayload,
} from '@bluehub/shared';

const prisma = new PrismaClient();

const DEMO_PASSWORD_PLAINTEXT = 'BlueHubDemo!2026';

const FISHERIES_SCHEMA: SectorProfileSchemaDefinition = {
  version: 1,
  fields: [
    {
      key: 'primaryProducts',
      label: 'Primary Seafood / Aquaculture Products',
      type: 'text',
      required: true,
      helpText: 'e.g., Processed snapper fillets, farmed tilapia, dried seaweed',
    },
    {
      key: 'monthlyProcessingCapacityKg',
      label: 'Monthly Processing or Harvest Capacity (kg)',
      type: 'number',
      required: true,
      unit: 'kg/month',
    },
    {
      key: 'coldStorageCapacityKg',
      label: 'Cold Storage Capacity (kg)',
      type: 'number',
      required: false,
      unit: 'kg',
    },
    {
      key: 'hasColdChain',
      label: 'Has Active Cold-Chain / Ice Facility',
      type: 'boolean',
      required: true,
    },
    {
      key: 'distributionChannel',
      label: 'Primary Distribution Channel',
      type: 'select',
      required: true,
      options: ['Local Coastal Markets', 'National Retail & Hospitality', 'Regional Export', 'Mixed'],
    },
    {
      key: 'qualityComplianceNotes',
      label: 'Food Safety & Quality Practices',
      type: 'textarea',
      required: false,
    },
  ],
};

const TOURISM_SCHEMA: SectorProfileSchemaDefinition = {
  version: 1,
  fields: [
    {
      key: 'serviceFocus',
      label: 'Core Tourism Experience',
      type: 'text',
      required: true,
      helpText: 'e.g., Reef snorkeling excursions, eco-lodge accommodation, dhow sailing',
    },
    {
      key: 'guestCapacityPerDay',
      label: 'Daily Guest or Bed Capacity',
      type: 'number',
      required: true,
      unit: 'guests/day',
    },
    {
      key: 'vesselOrRoomCount',
      label: 'Number of Boats, Vessels, or Guest Rooms',
      type: 'number',
      required: false,
      unit: 'units',
    },
    {
      key: 'peakSeasonMonths',
      label: 'Peak Operating Months',
      type: 'text',
      required: false,
      helpText: 'e.g., July–October, December–March',
    },
    {
      key: 'sustainabilityPractices',
      label: 'Marine Conservation & Sustainability Practices',
      type: 'textarea',
      required: false,
    },
    {
      key: 'safetyCertified',
      label: 'Marine Safety & Lifesaving Gear Maintained',
      type: 'boolean',
      required: true,
    },
  ],
};

function monthsAgoDate(monthsAgo: number, dayOfMonth: number): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, dayOfMonth));
}

async function seedMonthlyRecords(
  businessId: string,
  pattern: Array<{ monthsAgo: number; saleKes: number; expenseKes: number; note: string }>,
): Promise<void> {
  const existingFinancialCount = await prisma.financialRecord.count({
    where: {
      businessId,
      isDemoData: true,
      recordType: { in: [RecordType.SALE, RecordType.EXPENSE] },
    },
  });

  if (existingFinancialCount === 0) {
    const rows: Prisma.FinancialRecordCreateManyInput[] = [];
    for (const item of pattern) {
      rows.push({
        businessId,
        recordType: RecordType.SALE,
        amount: new Prisma.Decimal(item.saleKes.toFixed(2)),
        currency: 'KES',
        recordDate: monthsAgoDate(item.monthsAgo, 15),
        category: 'Monthly Sales',
        description: `[Demo] ${item.note} — Monthly Revenue`,
        isDemoData: true,
      });
      rows.push({
        businessId,
        recordType: RecordType.EXPENSE,
        amount: new Prisma.Decimal(item.expenseKes.toFixed(2)),
        currency: 'KES',
        recordDate: monthsAgoDate(item.monthsAgo, 20),
        category: 'Operating Expenses',
        description: `[Demo] ${item.note} — Operations & Inputs`,
        isDemoData: true,
      });
    }
    await prisma.financialRecord.createMany({ data: rows });
  }

  const existingOpCount = await prisma.financialRecord.count({
    where: {
      businessId,
      isDemoData: true,
      recordType: { in: [RecordType.OPERATIONAL, RecordType.INVENTORY] },
    },
  });

  if (existingOpCount === 0 && pattern.length > 0) {
    const latest = pattern[pattern.length - 1]!;
    await prisma.financialRecord.createMany({
      data: [
        {
          businessId,
          recordType: RecordType.OPERATIONAL,
          amount: new Prisma.Decimal('1200.00'),
          currency: 'KES',
          recordDate: monthsAgoDate(latest.monthsAgo, 22),
          category: 'Monthly Throughput Metric',
          description: `[Demo] ${latest.note} — Recorded operational output index`,
          isDemoData: true,
        },
        {
          businessId,
          recordType: RecordType.INVENTORY,
          amount: new Prisma.Decimal('480000.00'),
          currency: 'KES',
          recordDate: monthsAgoDate(latest.monthsAgo, 25),
          category: 'Stock & Consumables',
          description: `[Demo] ${latest.note} — Estimated closing inventory valuation`,
          isDemoData: true,
        },
      ],
    });
  }
}

async function main(): Promise<void> {
  console.log('Seeding BlueHub synthetic coastal Blue Economy dataset...');

  const passwordHash = await argon2.hash(DEMO_PASSWORD_PLAINTEXT, {
    type: argon2.argon2id,
  });

  // 1. Sectors & Categories
  const fisheriesSector = await prisma.sector.upsert({
    where: { slug: 'fisheries-aquaculture-mariculture' },
    update: {
      name: 'Fisheries, Aquaculture and Mariculture',
      description:
        'Seafood processing, sustainable coastal aquaculture, seaweed/mariculture farming, seafood trading, and cold-chain distribution.',
      icon: 'fish',
      status: SectorStatus.ACTIVE,
      sortOrder: 1,
      profileSchema: FISHERIES_SCHEMA as unknown as Prisma.InputJsonValue,
    },
    create: {
      slug: 'fisheries-aquaculture-mariculture',
      name: 'Fisheries, Aquaculture and Mariculture',
      description:
        'Seafood processing, sustainable coastal aquaculture, seaweed/mariculture farming, seafood trading, and cold-chain distribution.',
      icon: 'fish',
      status: SectorStatus.ACTIVE,
      sortOrder: 1,
      profileSchema: FISHERIES_SCHEMA as unknown as Prisma.InputJsonValue,
    },
  });

  const tourismSector = await prisma.sector.upsert({
    where: { slug: 'coastal-marine-tourism' },
    update: {
      name: 'Coastal and Marine Tourism',
      description:
        'Coastal eco-lodges, marine excursions, sustainable tour operators, diving centres, and water-based coastal hospitality.',
      icon: 'compass',
      status: SectorStatus.ACTIVE,
      sortOrder: 2,
      profileSchema: TOURISM_SCHEMA as unknown as Prisma.InputJsonValue,
    },
    create: {
      slug: 'coastal-marine-tourism',
      name: 'Coastal and Marine Tourism',
      description:
        'Coastal eco-lodges, marine excursions, sustainable tour operators, diving centres, and water-based coastal hospitality.',
      icon: 'compass',
      status: SectorStatus.ACTIVE,
      sortOrder: 2,
      profileSchema: TOURISM_SCHEMA as unknown as Prisma.InputJsonValue,
    },
  });

  const fisheriesCategories = [
    { slug: 'fish-processors', name: 'Fish Processors' },
    { slug: 'seafood-traders', name: 'Seafood Traders' },
    { slug: 'aquaculture-farms', name: 'Aquaculture Businesses' },
    { slug: 'mariculture-enterprises', name: 'Mariculture Businesses' },
    { slug: 'seafood-cold-chain', name: 'Seafood Distribution & Cold-Chain' },
  ];

  const tourismCategories = [
    { slug: 'tour-operators', name: 'Tour Operators' },
    { slug: 'coastal-accommodation', name: 'Coastal Accommodation' },
    { slug: 'marine-excursions', name: 'Marine Excursion Providers' },
    { slug: 'diving-water-sports', name: 'Diving & Water-Based Tourism' },
  ];

  const categoryMap = new Map<string, string>();
  for (const cat of fisheriesCategories) {
    const saved = await prisma.businessCategory.upsert({
      where: { sectorId_slug: { sectorId: fisheriesSector.id, slug: cat.slug } },
      update: { name: cat.name, status: SectorStatus.ACTIVE },
      create: {
        sectorId: fisheriesSector.id,
        slug: cat.slug,
        name: cat.name,
        status: SectorStatus.ACTIVE,
      },
    });
    categoryMap.set(cat.slug, saved.id);
  }
  for (const cat of tourismCategories) {
    const saved = await prisma.businessCategory.upsert({
      where: { sectorId_slug: { sectorId: tourismSector.id, slug: cat.slug } },
      update: { name: cat.name, status: SectorStatus.ACTIVE },
      create: {
        sectorId: tourismSector.id,
        slug: cat.slug,
        name: cat.name,
        status: SectorStatus.ACTIVE,
      },
    });
    categoryMap.set(cat.slug, saved.id);
  }

  // 2. Demo Admin User
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin.demo@bluehub.local' },
    update: { role: UserRole.ADMIN, status: UserStatus.ACTIVE, onboardingCompleted: true },
    create: {
      email: 'admin.demo@bluehub.local',
      passwordHash,
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      onboardingCompleted: true,
      profile: {
        create: {
          fullName: 'Amina Hassan (Demo Admin)',
          county: 'Mombasa',
          town: 'Mombasa Island',
          bio: 'Platform demonstration administrator.',
        },
      },
    },
  });

  // 3. Demo Business Owners & Enterprises
  const demoBusinesses = [
    {
      ownerEmail: 'pwani.owner@bluehub.local',
      ownerName: 'Juma Mwangi (Demo)',
      slug: 'pwani-cold-chain-seafood-demo',
      name: 'Pwani Cold-Chain & Seafood Processors Ltd (Demo)',
      description:
        'Synthetic demonstration enterprise operating solar-assisted blast freezing, hygienic filleting, and refrigerated seafood logistics along the Mombasa–Kilifi corridor.',
      sectorId: fisheriesSector.id,
      categoryId: categoryMap.get('seafood-cold-chain')!,
      schemaDef: FISHERIES_SCHEMA,
      sectorPayload: {
        primaryProducts: 'Chilled reef snapper fillets, octopus, value-added fish portions',
        monthlyProcessingCapacityKg: 14500,
        coldStorageCapacityKg: 8000,
        hasColdChain: true,
        distributionChannel: 'National Retail & Hospitality',
        qualityComplianceNotes: 'Demonstrates HACCP-aligned cold-room temperature logging.',
      },
      yearEstablished: 2021,
      stage: BusinessStage.GROWTH,
      county: 'Mombasa',
      town: 'Kongowea',
      productsServices: ['Chilled Fish Fillets', 'Solar Ice Supply', 'Refrigerated Transport'],
      targetCustomers: 'Coastal hotels, Nairobi seafood distributors, regional supermarkets',
      employeeCount: 24,
      operationalCapacity: '14.5 tonnes/month processing with 8-tonne cold room',
      visibility: VisibilityLevel.DISCOVERABLE,
      shareFinancialSummary: true,
      shareOperationalMetrics: true,
      shareFundingNeeds: true,
      shareContactDetails: false,
      seekingFunding: true,
      fundingMin: 4500000,
      fundingMax: 8500000,
      fundingPurpose: 'Solar cold-room expansion and two refrigerated delivery vans',
      growthObjectives: 'Double coastal hospitality cold-chain deliveries within 18 months.',
      partnershipInterests: ['Equipment Leasing', 'Working Capital', 'Offtake Partnerships'],
      records: [
        { monthsAgo: 5, saleKes: 1420000, expenseKes: 980000, note: 'May Operations' },
        { monthsAgo: 4, saleKes: 1510000, expenseKes: 1020000, note: 'June Operations' },
        { monthsAgo: 3, saleKes: 1680000, expenseKes: 1095000, note: 'July Operations' },
        { monthsAgo: 2, saleKes: 1790000, expenseKes: 1140000, note: 'August Operations' },
        { monthsAgo: 1, saleKes: 1920000, expenseKes: 1185000, note: 'September Operations' },
        { monthsAgo: 0, saleKes: 2050000, expenseKes: 1240000, note: 'October Operations' },
      ],
    },
    {
      ownerEmail: 'kilifi.owner@bluehub.local',
      ownerName: 'Fatuma Omar (Demo)',
      slug: 'kilifi-mariculture-collective-demo',
      name: 'Kilifi Seaweed & Shellfish Mariculture Enterprise (Demo)',
      description:
        'Synthetic demonstration coastal mariculture venture producing dried red seaweed and sustainable farmed oysters with community outgrowers in Kilifi County.',
      sectorId: fisheriesSector.id,
      categoryId: categoryMap.get('mariculture-enterprises')!,
      schemaDef: FISHERIES_SCHEMA,
      sectorPayload: {
        primaryProducts: 'Sun-dried Eucheuma seaweed, farmed coastal oysters',
        monthlyProcessingCapacityKg: 6200,
        coldStorageCapacityKg: 1200,
        hasColdChain: false,
        distributionChannel: 'Regional Export',
        qualityComplianceNotes: 'Solar drying racks and batch moisture inspection.',
      },
      yearEstablished: 2022,
      stage: BusinessStage.EARLY,
      county: 'Kilifi',
      town: 'Kilifi Creek Area',
      productsServices: ['Dried Seaweed Bales', 'Farmed Oysters', 'Outgrower Training'],
      targetCustomers: 'Cosmetic hydrocolloid buyers and coastal eco-resorts',
      employeeCount: 15,
      operationalCapacity: '6.2 tonnes/month dried seaweed equivalent',
      visibility: VisibilityLevel.DISCOVERABLE,
      shareFinancialSummary: true,
      shareOperationalMetrics: true,
      shareFundingNeeds: true,
      shareContactDetails: false,
      seekingFunding: true,
      fundingMin: 1800000,
      fundingMax: 3200000,
      fundingPurpose: 'Solar drying tables, baling press, and shellfish depuration tanks',
      growthObjectives: 'Expand outgrower network by 40 coastal households.',
      partnershipInterests: ['Impact Debt', 'Export Offtake', 'Technical Assistance'],
      records: [
        { monthsAgo: 5, saleKes: 380000, expenseKes: 295000, note: 'Harvest Cycle 1' },
        { monthsAgo: 4, saleKes: 420000, expenseKes: 310000, note: 'Harvest Cycle 2' },
        { monthsAgo: 3, saleKes: 465000, expenseKes: 325000, note: 'Harvest Cycle 3' },
        { monthsAgo: 2, saleKes: 510000, expenseKes: 340000, note: 'Harvest Cycle 4' },
        { monthsAgo: 1, saleKes: 540000, expenseKes: 355000, note: 'Harvest Cycle 5' },
        { monthsAgo: 0, saleKes: 590000, expenseKes: 370000, note: 'Harvest Cycle 6' },
      ],
    },
    {
      ownerEmail: 'diani.owner@bluehub.local',
      ownerName: 'Samuel Charo (Demo)',
      slug: 'diani-reef-marine-excursions-demo',
      name: 'Diani Reef & Marine Eco-Excursions (Demo)',
      description:
        'Synthetic demonstration coastal tourism enterprise offering guided reef snorkeling, marine conservation tours, and glass-bottom boat charters in Kwale County.',
      sectorId: tourismSector.id,
      categoryId: categoryMap.get('marine-excursions')!,
      schemaDef: TOURISM_SCHEMA,
      sectorPayload: {
        serviceFocus: 'Guided reef snorkeling, dolphin watching, and coastal eco-tours',
        guestCapacityPerDay: 48,
        vesselOrRoomCount: 4,
        peakSeasonMonths: 'July–October, December–March',
        sustainabilityPractices: 'Mooring-buoy anchoring policy and reef-safe briefing.',
        safetyCertified: true,
      },
      yearEstablished: 2019,
      stage: BusinessStage.ESTABLISHED,
      county: 'Kwale',
      town: 'Diani',
      productsServices: ['Marine Park Snorkeling', 'Sunset Dhow Charters', 'PADI Intro Dives'],
      targetCustomers: 'International eco-tourists, domestic weekend travelers, resort concierges',
      employeeCount: 18,
      operationalCapacity: '4 licensed coastal vessels serving up to 48 guests daily',
      visibility: VisibilityLevel.DISCOVERABLE,
      shareFinancialSummary: true,
      shareOperationalMetrics: true,
      shareFundingNeeds: true,
      shareContactDetails: true,
      seekingFunding: true,
      fundingMin: 3000000,
      fundingMax: 6000000,
      fundingPurpose: 'Hybrid electric-solar excursion boat retrofit and digital booking system',
      growthObjectives: 'Transition 50% of fleet propulsion to low-emission solar-hybrid.',
      partnershipInterests: ['Green Asset Finance', 'Hotel Distribution Partnerships'],
      records: [
        { monthsAgo: 5, saleKes: 740000, expenseKes: 520000, note: 'Low-Season Charter' },
        { monthsAgo: 4, saleKes: 890000, expenseKes: 560000, note: 'Shoulder-Season Tours' },
        { monthsAgo: 3, saleKes: 1280000, expenseKes: 690000, note: 'Peak July Bookings' },
        { monthsAgo: 2, saleKes: 1410000, expenseKes: 720000, note: 'Peak August Bookings' },
        { monthsAgo: 1, saleKes: 1190000, expenseKes: 660000, note: 'September Excursions' },
        { monthsAgo: 0, saleKes: 1320000, expenseKes: 705000, note: 'October Excursions' },
      ],
    },
    {
      ownerEmail: 'lamu.owner@bluehub.local',
      ownerName: 'Zainab Bakari (Demo)',
      slug: 'lamu-heritage-eco-lodge-demo',
      name: 'Lamu Heritage Dhow & Eco-Lodge (Demo)',
      description:
        'Synthetic demonstration boutique coastal lodge and cultural sailing enterprise in Lamu County kept PRIVATE by owner preference to demonstrate data isolation.',
      sectorId: tourismSector.id,
      categoryId: categoryMap.get('coastal-accommodation')!,
      schemaDef: TOURISM_SCHEMA,
      sectorPayload: {
        serviceFocus: 'Solar-powered Swahili eco-suites and traditional dhow experiences',
        guestCapacityPerDay: 22,
        vesselOrRoomCount: 11,
        peakSeasonMonths: 'August–September, December–February',
        sustainabilityPractices: 'Rainwater harvesting, solar microgrid, zero single-use plastics.',
        safetyCertified: true,
      },
      yearEstablished: 2020,
      stage: BusinessStage.GROWTH,
      county: 'Lamu',
      town: 'Shela',
      productsServices: ['Eco-Lodge Stays', 'Cultural Dhow Excursions', 'Coastal Culinary'],
      targetCustomers: 'Boutique cultural and sustainable travel segments',
      employeeCount: 16,
      operationalCapacity: '11 eco-suites and 2 traditional dhows',
      visibility: VisibilityLevel.PRIVATE,
      shareFinancialSummary: false,
      shareOperationalMetrics: false,
      shareFundingNeeds: false,
      shareContactDetails: false,
      seekingFunding: false,
      fundingMin: null,
      fundingMax: null,
      fundingPurpose: 'Internal performance tracking only (not currently seeking external capital)',
      growthObjectives: 'Improve off-peak occupancy through domestic corporate retreats.',
      partnershipInterests: ['Tourism Marketing Collaborations'],
      records: [
        { monthsAgo: 2, saleKes: 980000, expenseKes: 640000, note: 'Lodge Revenue M-2' },
        { monthsAgo: 1, saleKes: 1120000, expenseKes: 690000, note: 'Lodge Revenue M-1' },
        { monthsAgo: 0, saleKes: 1050000, expenseKes: 665000, note: 'Lodge Revenue M-0' },
      ],
    },
  ];

  const businessBySlug = new Map<string, { id: string; ownerId: string }>();

  for (const b of demoBusinesses) {
    const validation = validateSectorProfilePayload(b.schemaDef, b.sectorPayload);
    if (!validation.valid) {
      throw new Error(`Invalid seed sector payload for ${b.slug}: ${JSON.stringify(validation.errors)}`);
    }

    const owner = await prisma.user.upsert({
      where: { email: b.ownerEmail },
      update: {
        role: UserRole.BUSINESS_OWNER,
        status: UserStatus.ACTIVE,
        onboardingCompleted: true,
      },
      create: {
        email: b.ownerEmail,
        passwordHash,
        role: UserRole.BUSINESS_OWNER,
        status: UserStatus.ACTIVE,
        onboardingCompleted: true,
        profile: {
          create: {
            fullName: b.ownerName,
            county: b.county,
            town: b.town,
          },
        },
      },
    });

    const business = await prisma.business.upsert({
      where: { slug: b.slug },
      update: {
        name: b.name,
        description: b.description,
        sectorId: b.sectorId,
        categoryId: b.categoryId,
        yearEstablished: b.yearEstablished,
        stage: b.stage,
        county: b.county,
        town: b.town,
        productsServices: b.productsServices,
        targetCustomers: b.targetCustomers,
        employeeCount: b.employeeCount,
        operationalCapacity: b.operationalCapacity,
        verificationStatus: BusinessVerificationStatus.VERIFIED,
        isDemoData: true,
      },
      create: {
        name: b.name,
        slug: b.slug,
        description: b.description,
        sectorId: b.sectorId,
        categoryId: b.categoryId,
        yearEstablished: b.yearEstablished,
        stage: b.stage,
        county: b.county,
        town: b.town,
        productsServices: b.productsServices,
        targetCustomers: b.targetCustomers,
        employeeCount: b.employeeCount,
        operationalCapacity: b.operationalCapacity,
        verificationStatus: BusinessVerificationStatus.VERIFIED,
        isDemoData: true,
      },
    });

    await prisma.businessMember.upsert({
      where: { businessId_userId: { businessId: business.id, userId: owner.id } },
      update: {},
      create: { businessId: business.id, userId: owner.id },
    });

    await prisma.businessProfileData.upsert({
      where: { businessId: business.id },
      update: {
        schemaVersion: b.schemaDef.version,
        data: validation.sanitized as Prisma.InputJsonValue,
      },
      create: {
        businessId: business.id,
        schemaVersion: b.schemaDef.version,
        data: validation.sanitized as Prisma.InputJsonValue,
      },
    });

    await prisma.investmentProfile.upsert({
      where: { businessId: business.id },
      update: {
        growthObjectives: b.growthObjectives,
        seekingFunding: b.seekingFunding,
        fundingAmountMin: b.fundingMin ? new Prisma.Decimal(b.fundingMin) : null,
        fundingAmountMax: b.fundingMax ? new Prisma.Decimal(b.fundingMax) : null,
        currency: 'KES',
        fundingPurpose: b.fundingPurpose,
        partnershipInterests: b.partnershipInterests,
      },
      create: {
        businessId: business.id,
        growthObjectives: b.growthObjectives,
        seekingFunding: b.seekingFunding,
        fundingAmountMin: b.fundingMin ? new Prisma.Decimal(b.fundingMin) : null,
        fundingAmountMax: b.fundingMax ? new Prisma.Decimal(b.fundingMax) : null,
        currency: 'KES',
        fundingPurpose: b.fundingPurpose,
        partnershipInterests: b.partnershipInterests,
      },
    });

    await prisma.dataPermission.upsert({
      where: { businessId: business.id },
      update: {
        visibility: b.visibility,
        shareFinancialSummary: b.shareFinancialSummary,
        shareOperationalMetrics: b.shareOperationalMetrics,
        shareFundingNeeds: b.shareFundingNeeds,
        shareContactDetails: b.shareContactDetails,
      },
      create: {
        businessId: business.id,
        visibility: b.visibility,
        shareFinancialSummary: b.shareFinancialSummary,
        shareOperationalMetrics: b.shareOperationalMetrics,
        shareFundingNeeds: b.shareFundingNeeds,
        shareContactDetails: b.shareContactDetails,
      },
    });

    await seedMonthlyRecords(business.id, b.records);
    businessBySlug.set(b.slug, { id: business.id, ownerId: owner.id });
  }

  // 4. Demo Investors
  const investor1User = await prisma.user.upsert({
    where: { email: 'investor.demo@bluehub.local' },
    update: { role: UserRole.INVESTOR, status: UserStatus.ACTIVE, onboardingCompleted: true },
    create: {
      email: 'investor.demo@bluehub.local',
      passwordHash,
      role: UserRole.INVESTOR,
      status: UserStatus.ACTIVE,
      onboardingCompleted: true,
      profile: {
        create: {
          fullName: 'David Ochieng (Demo Investor)',
          county: 'Mombasa',
          town: 'Nyali',
        },
      },
    },
  });

  const investor1Profile = await prisma.investorProfile.upsert({
    where: { userId: investor1User.id },
    update: {
      organizationName: 'Blue Coast Impact Ventures (Demo)',
      investorType: 'Impact Fund',
      county: 'Mombasa',
      bio: 'Synthetic demonstration impact investor supporting sustainable coastal cold-chain, mariculture, and eco-tourism.',
      isDemoData: true,
    },
    create: {
      userId: investor1User.id,
      organizationName: 'Blue Coast Impact Ventures (Demo)',
      investorType: 'Impact Fund',
      county: 'Mombasa',
      bio: 'Synthetic demonstration impact investor supporting sustainable coastal cold-chain, mariculture, and eco-tourism.',
      isDemoData: true,
    },
  });

  await prisma.investmentPreference.upsert({
    where: { investorProfileId: investor1Profile.id },
    update: {
      preferredCounties: ['Mombasa', 'Kilifi', 'Kwale', 'Lamu'],
      preferredStages: [BusinessStage.EARLY, BusinessStage.GROWTH, BusinessStage.ESTABLISHED],
      minTicketKes: new Prisma.Decimal('1500000.00'),
      maxTicketKes: new Prisma.Decimal('10000000.00'),
      partnershipTypes: ['Revenue-Based Financing', 'Equipment Leasing', 'Equity'],
      investmentThesis: 'Focus on measurable post-harvest loss reduction and coastal resilience.',
    },
    create: {
      investorProfileId: investor1Profile.id,
      preferredCounties: ['Mombasa', 'Kilifi', 'Kwale', 'Lamu'],
      preferredStages: [BusinessStage.EARLY, BusinessStage.GROWTH, BusinessStage.ESTABLISHED],
      minTicketKes: new Prisma.Decimal('1500000.00'),
      maxTicketKes: new Prisma.Decimal('10000000.00'),
      partnershipTypes: ['Revenue-Based Financing', 'Equipment Leasing', 'Equity'],
      investmentThesis: 'Focus on measurable post-harvest loss reduction and coastal resilience.',
    },
  });

  for (const sectorId of [fisheriesSector.id, tourismSector.id]) {
    await prisma.investorSectorPreference.upsert({
      where: {
        investorProfileId_sectorId: {
          investorProfileId: investor1Profile.id,
          sectorId,
        },
      },
      update: {},
      create: {
        investorProfileId: investor1Profile.id,
        sectorId,
      },
    });
  }

  // 5. Demo Connection Request, DataShareGrant & SavedBusiness
  const pwaniRef = businessBySlug.get('pwani-cold-chain-seafood-demo');
  const dianiRef = businessBySlug.get('diani-reef-marine-excursions-demo');

  if (pwaniRef) {
    await prisma.savedBusiness.upsert({
      where: {
        investorProfileId_businessId: {
          investorProfileId: investor1Profile.id,
          businessId: pwaniRef.id,
        },
      },
      update: {},
      create: {
        investorProfileId: investor1Profile.id,
        businessId: pwaniRef.id,
        notes: '[Demo] Strong cold-chain growth trajectory.',
      },
    });

    const existingReq = await prisma.connectionRequest.findFirst({
      where: {
        businessId: pwaniRef.id,
        investorProfileId: investor1Profile.id,
        isDemoData: true,
      },
    });

    if (!existingReq) {
      await prisma.connectionRequest.create({
        data: {
          businessId: pwaniRef.id,
          investorProfileId: investor1Profile.id,
          status: ConnectionStatus.ACCEPTED,
          message:
            '[Demo] Interested in discussing solar cold-room expansion financing in Mombasa.',
          responseNote: '[Demo] Accepted — sharing financial summary and readiness metrics.',
          respondedAt: new Date(),
          isDemoData: true,
        },
      });
    }

    await prisma.dataShareGrant.upsert({
      where: {
        businessId_investorProfileId: {
          businessId: pwaniRef.id,
          investorProfileId: investor1Profile.id,
        },
      },
      update: {
        status: ShareGrantStatus.ACTIVE,
        scopes: [
          'FINANCIAL_SUMMARY',
          'OPERATIONAL_METRICS',
          'FUNDING_NEEDS',
          'READINESS_REPORT',
        ],
      },
      create: {
        businessId: pwaniRef.id,
        investorProfileId: investor1Profile.id,
        grantedByUserId: pwaniRef.ownerId,
        scopes: [
          'FINANCIAL_SUMMARY',
          'OPERATIONAL_METRICS',
          'FUNDING_NEEDS',
          'READINESS_REPORT',
        ],
        status: ShareGrantStatus.ACTIVE,
        notes: '[Demo] Explicit demonstration share grant after accepted connection.',
      },
    });

    const pwaniBiz = await prisma.business.findUnique({
      where: { id: pwaniRef.id },
      include: { sector: true, category: true, profileData: true, investmentProfile: true },
    });
    const existingReadinessDemo = await prisma.aIReport.count({
      where: {
        businessId: pwaniRef.id,
        reportType: AIReportType.INVESTMENT_READINESS,
        isDemoData: true,
      },
    });
    if (pwaniBiz && existingReadinessDemo === 0) {
      const generatedAtIso = new Date().toISOString();
      const periodStartStr = monthsAgoDate(5, 15).toISOString().slice(0, 10);
      const periodEndStr = monthsAgoDate(0, 25).toISOString().slice(0, 10);
      const trendList = [
        { month: monthsAgoDate(5, 1).toISOString().slice(0, 7), revenue: 1420000, expenses: 980000, operatingSurplus: 440000 },
        { month: monthsAgoDate(4, 1).toISOString().slice(0, 7), revenue: 1510000, expenses: 1020000, operatingSurplus: 490000 },
        { month: monthsAgoDate(3, 1).toISOString().slice(0, 7), revenue: 1680000, expenses: 1095000, operatingSurplus: 585000 },
        { month: monthsAgoDate(2, 1).toISOString().slice(0, 7), revenue: 1790000, expenses: 1140000, operatingSurplus: 650000 },
        { month: monthsAgoDate(1, 1).toISOString().slice(0, 7), revenue: 1920000, expenses: 1185000, operatingSurplus: 735000 },
        { month: monthsAgoDate(0, 1).toISOString().slice(0, 7), revenue: 2050000, expenses: 1240000, operatingSurplus: 810000 },
      ];
      await prisma.aIReport.create({
        data: {
          businessId: pwaniRef.id,
          generatedByUserId: pwaniRef.ownerId,
          reportType: AIReportType.INVESTMENT_READINESS,
          status: AIReportStatus.UNAVAILABLE_FALLBACK,
          providerName: 'deterministic-seed',
          modelName: 'fallback',
          periodStart: new Date(`${periodStartStr}T00:00:00Z`),
          periodEnd: new Date(`${periodEndStr}T00:00:00Z`),
          disclaimer: AI_INFORMATIONAL_DISCLAIMER,
          isDemoData: true,
          metricsSnapshot: {
            businessId: pwaniBiz.id,
            currency: 'KES',
            periodStart: periodStartStr,
            periodEnd: periodEndStr,
            recordCounts: { SALE: 6, EXPENSE: 6, OPERATIONAL: 1, INVENTORY: 1 },
            totalRecords: 14,
            hasSufficientFinancialData: true,
            hasMixedCurrencies: false,
            currenciesPresent: ['KES'],
            totalRevenue: 10370000,
            totalExpenses: 6660000,
            operatingSurplus: 3710000,
            surplusMarginPercent: 35.78,
            monthlyTrends: trendList,
            revenueByCategory: [{ category: 'Monthly Sales', total: 10370000 }],
            expensesByCategory: [{ category: 'Operating Expenses', total: 6660000 }],
            operationalIndicators: {
              operationalRecordCount: 1,
              inventoryRecordCount: 1,
              latestOperationalValue: 1200,
              latestInventoryValue: 480000,
            },
            dataQuality: {
              profileCompletenessPercent: 88,
              monthsWithSales: 6,
              monthsWithExpenses: 6,
              missingDataNotices: [],
            },
          },
          narrativeContent: {
            unavailableReason:
              'Seeded demonstration readiness report (deterministic fallback template; generate a fresh report with AI_API_KEY configured for live LLM narrative).',
            report: {
              generatedAt: generatedAtIso,
              periodStart: periodStartStr,
              periodEnd: periodEndStr,
              disclaimer: AI_INFORMATIONAL_DISCLAIMER,
              isDemoData: true,
              sections: {
                businessOverview: {
                  name: pwaniBiz.name,
                  description: pwaniBiz.description,
                  county: pwaniBiz.county,
                  town: pwaniBiz.town,
                  stage: pwaniBiz.stage,
                  yearEstablished: pwaniBiz.yearEstablished,
                  profileCompletenessPercent: 88,
                  overviewNarrative:
                    '[Demo Deterministic Readiness Summary] Pwani Cold-Chain & Seafood Processors Ltd (Demo) operates a solar-assisted blast freezing and chilled seafood logistics facility in Kongowea, Mombasa across 6 months of recorded sales and operating expenses.',
                },
                sectorAndCategory: {
                  sectorName: pwaniBiz.sector.name,
                  categoryName: pwaniBiz.category.name,
                  sectorContextCommentary:
                    'Operating in Fisheries, Aquaculture and Mariculture (Seafood Distribution & Cold-Chain) in Mombasa County with an 8-tonne cold room.',
                },
                productsAndServices: {
                  productsServices: pwaniBiz.productsServices,
                  targetCustomers: pwaniBiz.targetCustomers,
                },
                performanceIndicators: {
                  currency: 'KES',
                  hasSufficientFinancialData: true,
                  totalRevenue: 10370000,
                  totalExpenses: 6660000,
                  operatingSurplus: 3710000,
                  surplusMarginPercent: 35.78,
                  totalRecords: 14,
                },
                revenueAndExpenseTrends: trendList,
                operationalInformation: {
                  operationalCapacity: pwaniBiz.operationalCapacity,
                  employeeCount: pwaniBiz.employeeCount,
                  sectorAttributes: pwaniBiz.profileData?.data ?? {},
                  operationalIndicators: {
                    operationalRecordCount: 1,
                    inventoryRecordCount: 1,
                    latestOperationalValue: 1200,
                    latestInventoryValue: 480000,
                  },
                },
                growthObjectives: pwaniBiz.investmentProfile?.growthObjectives ?? null,
                fundingOrPartnershipRequirements: {
                  seekingFunding: pwaniBiz.investmentProfile?.seekingFunding ?? true,
                  fundingAmountMin: 4500000,
                  fundingAmountMax: 8500000,
                  currency: 'KES',
                  fundingPurpose: pwaniBiz.investmentProfile?.fundingPurpose ?? null,
                  partnershipInterests: pwaniBiz.investmentProfile?.partnershipInterests ?? [],
                },
                readinessAssessment: {
                  strengthsSupportedByData: [
                    'Consistent 6-month recorded revenue trajectory in Mombasa County cold-chain seafood distribution.',
                    'Defined expansion purpose: solar cold-room expansion and refrigerated transport capacity.',
                  ],
                  identifiedInformationGaps: [
                    'Live third-party audited financial statements and tax compliance certificates require direct due-diligence verification.',
                  ],
                  areasRequiringFurtherAssessment: [
                    'Independent cold-room equipment quotes and off-taker contract review.',
                    'Verification of KEBS / Fisheries handling compliance records.',
                  ],
                },
              },
            },
          },
        },
      });
    }

    const investorNotifCount = await prisma.notification.count({
      where: { userId: investor1User.id },
    });
    if (investorNotifCount === 0) {
      await prisma.notification.create({
        data: {
          userId: investor1User.id,
          type: 'CONNECTION_ACCEPTED',
          title: 'Connection Accepted: Pwani Cold-Chain (Demo)',
          body: 'Pwani Cold-Chain & Seafood Processors Ltd accepted your connection request and shared financial, operational, funding, and readiness report scopes.',
        },
      });
    }
  }

  if (dianiRef) {
    const existingPending = await prisma.connectionRequest.findFirst({
      where: {
        businessId: dianiRef.id,
        investorProfileId: investor1Profile.id,
        isDemoData: true,
      },
    });
    if (!existingPending) {
      await prisma.connectionRequest.create({
        data: {
          businessId: dianiRef.id,
          investorProfileId: investor1Profile.id,
          status: ConnectionStatus.PENDING,
          message: '[Demo] Exploring green vessel retrofit partnership in Diani.',
          isDemoData: true,
        },
      });
    }
  }

  // 6. Demo Market & Sector Opportunities (explicitly labelled synthetic demo data)
  const existingOpps = await prisma.opportunity.count({ where: { isDemoData: true } });
  if (existingOpps === 0) {
    await prisma.opportunity.createMany({
      data: [
        {
          sectorId: fisheriesSector.id,
          title: '[Demo] Coastal Cold-Chain Equipment Matching Facility',
          description:
            'Synthetic demonstration opportunity illustrating a concessional asset-matching programme for solar ice makers and blast freezers in coastal counties.',
          opportunityType: OpportunityType.FUNDING_PROGRAMME,
          categoryLabel: 'Cold-Chain Infrastructure',
          eligibilityCriteria: 'Registered coastal seafood or aquaculture SMEs with >= 6 months operating records.',
          county: 'Mombasa',
          sourceName: 'BlueHub Demonstration Programme Registry',
          status: OpportunityStatus.ACTIVE,
          isDemoData: true,
        },
        {
          sectorId: fisheriesSector.id,
          title: '[Demo] Hospitality Sustainable Seafood Offtake Alliance',
          description:
            'Synthetic demonstration procurement opportunity connecting coastal resorts with traceable, cold-chain handled seafood and mariculture suppliers.',
          opportunityType: OpportunityType.PROCUREMENT,
          categoryLabel: 'Supply & Procurement',
          eligibilityCriteria: 'Demonstrated hygienic handling and reliable weekly fulfillment capacity.',
          county: 'Kilifi',
          sourceName: 'BlueHub Demonstration Programme Registry',
          status: OpportunityStatus.ACTIVE,
          isDemoData: true,
        },
        {
          sectorId: tourismSector.id,
          title: '[Demo] Blue Eco-Tourism Vessel Electrification Pilot',
          description:
            'Synthetic demonstration sector programme supporting coastal excursion providers piloting solar-electric propulsion and reef-safe mooring practices.',
          opportunityType: OpportunityType.SECTOR_PROGRAMME,
          categoryLabel: 'Green Marine Tourism',
          eligibilityCriteria: 'Licensed marine excursion operators in Kwale, Mombasa, Kilifi, or Lamu.',
          county: 'Kwale',
          sourceName: 'BlueHub Demonstration Programme Registry',
          status: OpportunityStatus.ACTIVE,
          isDemoData: true,
        },
        {
          sectorId: tourismSector.id,
          title: '[Demo] Cross-County Coastal Heritage & Reef Circuit Partnership',
          description:
            'Synthetic demonstration collaboration listing for eco-lodges and marine tour operators packaging multi-day sustainable coastal itineraries.',
          opportunityType: OpportunityType.TOURISM_COLLABORATION,
          categoryLabel: 'Tourism Collaboration',
          eligibilityCriteria: 'Active coastal accommodation or excursion businesses.',
          county: 'Lamu',
          sourceName: 'BlueHub Demonstration Programme Registry',
          status: OpportunityStatus.ACTIVE,
          isDemoData: true,
        },
      ],
    });
  }

  // 7. Initial AuditLog entry for seed
  const seedAuditCount = await prisma.auditLog.count({
    where: { action: 'DEMO_SEED_INITIALIZED' },
  });
  if (seedAuditCount === 0) {
    await prisma.auditLog.create({
      data: {
        actorUserId: adminUser.id,
        action: 'DEMO_SEED_INITIALIZED',
        targetType: 'Platform',
        targetId: 'bluehub-prototype',
        metadata: {
          note: 'Synthetic demonstration dataset initialized for Phase 1 verification.',
          sectorsSeeded: 2,
          businessesSeeded: demoBusinesses.length,
        },
      },
    });
  }

  console.log('Seed completed cleanly.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

