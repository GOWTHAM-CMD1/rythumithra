import {
  AdminStaffScope,
  IotSensorType,
  KycStatus,
  LabourTaskType,
  LandAgreementType,
  MachineryCategory,
  PortalType,
  PriceDataType,
  PrismaClient,
  ProduceQualityGrade,
  ProductCategory,
  RentalDurationUnit,
  StorageType,
} from '@prisma/client';
import { createHash, randomBytes, scryptSync } from 'node:crypto';

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

const PERMISSIONS: Array<{ code: string; module: string; description: string }> = [
  { code: 'farmer:profile:read', module: 'farmers', description: 'Read own farmer profile' },
  { code: 'farmer:profile:write', module: 'farmers', description: 'Update own farmer profile' },
  { code: 'provider:profile:read', module: 'providers', description: 'Read own service provider profile' },
  { code: 'provider:profile:write', module: 'providers', description: 'Update own service provider profile' },
  { code: 'provider:kyc:submit', module: 'providers', description: 'Submit provider KYC documents' },
  { code: 'tickets:create', module: 'complaints', description: 'Create support/complaint tickets' },
  { code: 'tickets:read', module: 'complaints', description: 'Read support tickets' },
  { code: 'tickets:resolve', module: 'complaints', description: 'Assign and resolve support tickets' },
  { code: 'admin:dashboard:read', module: 'administration', description: 'View admin overview metrics' },
  { code: 'admin:users:read', module: 'administration', description: 'View platform user directory' },
  { code: 'admin:users:manage', module: 'administration', description: 'Suspend or activate users' },
  { code: 'kyc:review', module: 'administration', description: 'View pending KYC verification queue' },
  { code: 'kyc:approve', module: 'administration', description: 'Approve or reject KYC documents' },
  { code: 'roles:read', module: 'administration', description: 'View roles and permissions matrix' },
  { code: 'roles:manage', module: 'administration', description: 'Modify staff roles and permissions' },
  { code: 'audit:read', module: 'administration', description: 'Read immutable audit logs' },
  { code: 'payments:read', module: 'payments', description: 'Read financial transactions' },
  { code: 'payments:refund', module: 'payments', description: 'Issue payment refunds' },
  { code: 'agronomy:manage', module: 'experts', description: 'Manage expert onboarding and knowledge content' },
  // Phase 2 Permissions
  { code: 'machinery:read', module: 'machinery', description: 'Browse machinery rental listings' },
  { code: 'machinery:manage', module: 'machinery', description: 'Publish machinery and log maintenance' },
  { code: 'bookings:create', module: 'machinery', description: 'Create and pay for machinery bookings' },
  { code: 'bookings:manage', module: 'machinery', description: 'Confirm, complete, or cancel bookings' },
  { code: 'land:read', module: 'land', description: 'Browse land rental listings' },
  { code: 'land:manage', module: 'land', description: 'Publish land listings and manage leases' },
  { code: 'labour:read', module: 'labour', description: 'Browse agricultural labour jobs' },
  { code: 'labour:manage', module: 'labour', description: 'Post or apply to labour jobs' },
  { code: 'products:read', module: 'products', description: 'Browse inputs, compare prices, verify QR' },
  { code: 'products:manage', module: 'products', description: 'Manage supplier agricultural input catalog' },
  { code: 'orders:create', module: 'products', description: 'Place agricultural input orders' },
  { code: 'reviews:create', module: 'reviews', description: 'Submit ratings and reviews' },
  // Phase 3 Permissions
  { code: 'farms:read', module: 'cultivation', description: 'View own farms, crops, irrigation & P&L' },
  { code: 'farms:manage', module: 'cultivation', description: 'Create farms, crop seasons, expenses & irrigation logs' },
  { code: 'soil:read', module: 'soil', description: 'View soil labs and soil health reports' },
  { code: 'soil:manage', module: 'soil', description: 'Request soil tests and submit lab reports' },
  { code: 'experts:read', module: 'experts', description: 'Browse agricultural experts and schedules' },
  { code: 'consultations:create', module: 'experts', description: 'Book agricultural expert consultations' },
  // Phase 4 Permissions
  { code: 'ai:use', module: 'ai', description: 'Use AI assistant and crop disease photo triage' },
  { code: 'drones:read', module: 'smart-agri', description: 'Browse DGCA-verified drone services' },
  { code: 'drones:book', module: 'smart-agri', description: 'Book agricultural drone services' },
  { code: 'drones:manage', module: 'smart-agri', description: 'Publish DGCA-verified drone services' },
  { code: 'iot:read', module: 'smart-agri', description: 'View farm IoT sensor telemetry' },
  { code: 'iot:manage', module: 'smart-agri', description: 'Register farm IoT sensors and log telemetry' },
  // Phase 5 Permissions
  { code: 'produce:read', module: 'marketplace', description: 'Browse crop marketplace listings and market prices' },
  { code: 'produce:sell', module: 'marketplace', description: 'List harvested produce and accept buyer bids' },
  { code: 'produce:bid', module: 'marketplace', description: 'Submit buyer bids on farmer produce' },
  { code: 'procurement:manage', module: 'procurement', description: 'Create company procurement orders and inspections' },
  { code: 'supply:book', module: 'storage', description: 'Book processing, warehousing, cold storage & transport' },
  // Phase 6 Permissions
  { code: 'schemes:read', module: 'community', description: 'View govt schemes, learning centre & financial partners' },
  { code: 'finance:apply', module: 'community', description: 'Submit insurance/loan referrals and assistance fund apps' },
  { code: 'finance:approve', module: 'administration', description: 'Approve or reject Farmer Assistance Fund applications' },
  { code: 'community:participate', module: 'community', description: 'Post in forum, RSVP village meetings & log waste recycling' },
  { code: 'community:moderate', module: 'administration', description: 'Moderate reported community posts' },
  { code: 'emergency:create', module: 'community', description: 'Raise priority agricultural emergency SOS requests' },
  { code: 'emergency:manage', module: 'administration', description: 'Manage and resolve emergency agricultural requests' },
  // Phase 7 Permissions
  { code: 'research:read', module: 'future', description: 'View R&D trials, manufacturing lines, exports, and farm-to-home boxes' },
  { code: 'research:manage', module: 'future', description: 'Propose and advance R&D trials, manufacturing lines & exports' },
  { code: 'delivery:order', module: 'future', description: 'Place and track Farm-to-Home consumer produce deliveries' },
  { code: 'delivery:manage', module: 'administration', description: 'Publish Farm-to-Home boxes and update delivery stages' },
];

const ROLE_DEFINITIONS: Array<{
  code: string;
  name: string;
  portal: PortalType;
  description: string;
  permissions: string[];
}> = [
  {
    code: 'FARMER',
    name: 'Farmer',
    portal: PortalType.FARMER,
    description: 'Primary agricultural producer account',
    permissions: [
      'farmer:profile:read',
      'farmer:profile:write',
      'tickets:create',
      'tickets:read',
      'machinery:read',
      'bookings:create',
      'bookings:manage',
      'land:read',
      'labour:read',
      'labour:manage',
      'products:read',
      'orders:create',
      'reviews:create',
      'farms:read',
      'farms:manage',
      'soil:read',
      'soil:manage',
      'experts:read',
      'consultations:create',
      'ai:use',
      'drones:read',
      'drones:book',
      'iot:read',
      'iot:manage',
      'produce:read',
      'produce:sell',
      'supply:book',
      'schemes:read',
      'finance:apply',
      'community:participate',
      'emergency:create',
      'research:read',
      'delivery:order',
    ],
  },
  {
    code: 'PROVIDER',
    name: 'Service Provider',
    portal: PortalType.PROVIDER,
    description: 'Agricultural service partner across 11 ecosystem categories',
    permissions: [
      'provider:profile:read',
      'provider:profile:write',
      'provider:kyc:submit',
      'tickets:create',
      'tickets:read',
      'machinery:read',
      'machinery:manage',
      'bookings:manage',
      'land:read',
      'land:manage',
      'labour:read',
      'labour:manage',
      'products:read',
      'products:manage',
      'soil:read',
      'soil:manage',
      'experts:read',
      'drones:read',
      'drones:manage',
      'produce:read',
      'produce:bid',
      'supply:book',
      'schemes:read',
      'community:participate',
      'research:read',
    ],
  },
  {
    code: 'ADMIN_OWNER',
    name: 'Company Owner',
    portal: PortalType.ADMIN,
    description: 'Full platform ownership and governance',
    permissions: PERMISSIONS.map((p) => p.code),
  },
  {
    code: 'ADMIN_MANAGER',
    name: 'Operations Manager',
    portal: PortalType.ADMIN,
    description: 'Manages KYC verification, users, and operations',
    permissions: [
      'admin:dashboard:read',
      'admin:users:read',
      'admin:users:manage',
      'kyc:review',
      'kyc:approve',
      'tickets:read',
      'tickets:resolve',
      'roles:read',
      'audit:read',
      'machinery:read',
      'bookings:manage',
      'land:read',
      'products:read',
      'produce:read',
      'procurement:manage',
      'supply:book',
      'schemes:read',
      'finance:approve',
      'community:moderate',
      'emergency:manage',
      'research:read',
      'research:manage',
      'delivery:manage',
    ],
  },
  {
    code: 'ADMIN_SUPPORT',
    name: 'Support Staff',
    portal: PortalType.ADMIN,
    description: 'Handles complaints, tickets, and KYC triage',
    permissions: ['admin:dashboard:read', 'admin:users:read', 'kyc:review', 'tickets:read', 'tickets:resolve'],
  },
  {
    code: 'ADMIN_FINANCE',
    name: 'Finance Staff',
    portal: PortalType.ADMIN,
    description: 'Handles payments, refunds, and financial audit',
    permissions: ['admin:dashboard:read', 'payments:read', 'payments:refund', 'audit:read'],
  },
  {
    code: 'ADMIN_AGRI_LEAD',
    name: 'Agronomy Lead',
    portal: PortalType.ADMIN,
    description: 'Manages agricultural experts, labs, and training content',
    permissions: ['admin:dashboard:read', 'agronomy:manage', 'kyc:review'],
  },
  {
    code: 'ADMIN_AUDITOR',
    name: 'Compliance Auditor',
    portal: PortalType.ADMIN,
    description: 'Read-only access to audit trails and compliance queues',
    permissions: ['admin:dashboard:read', 'admin:users:read', 'kyc:review', 'roles:read', 'audit:read', 'payments:read'],
  },
];

async function main() {
  console.log('Seeding RythuMithra RBAC and development baseline...');

  for (const perm of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: { module: perm.module, description: perm.description },
      create: perm,
    });
  }

  for (const roleDef of ROLE_DEFINITIONS) {
    const role = await prisma.role.upsert({
      where: { code: roleDef.code },
      update: { name: roleDef.name, portal: roleDef.portal, description: roleDef.description },
      create: {
        code: roleDef.code,
        name: roleDef.name,
        portal: roleDef.portal,
        description: roleDef.description,
      },
    });

    const perms = await prisma.permission.findMany({
      where: { code: { in: roleDef.permissions } },
    });

    for (const perm of perms) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
        update: {},
        create: { roleId: role.id, permissionId: perm.id },
      });
    }
  }

  // Seed Membership Plans (Module 19)
  await prisma.membershipPlan.upsert({
    where: { code: 'RYTHU_PLUS' },
    update: {},
    create: {
      code: 'RYTHU_PLUS',
      name: 'Rythu Plus Annual Membership',
      annualFeePaise: 49900,
      machineryDiscountPct: 10,
      inputDiscountPct: 5,
      description: '10% off machinery rentals + 5% off verified seeds & fertilizers.',
    },
  });

  await prisma.membershipPlan.upsert({
    where: { code: 'RYTHU_PRO' },
    update: {},
    create: {
      code: 'RYTHU_PRO',
      name: 'Rythu Pro Seasonal Bundle',
      annualFeePaise: 99900,
      machineryDiscountPct: 15,
      inputDiscountPct: 10,
      description: '15% off machinery rentals + 10% off inputs + priority group scheduling.',
    },
  });

  if (process.env.NODE_ENV !== 'production') {
    const devPasswordHash = hashPassword('RythuDev@2026');

    const adminUser = await prisma.user.upsert({
      where: { email: 'admin@rythumithra.local' },
      update: {},
      create: {
        email: 'admin@rythumithra.local',
        phone: '+919000000001',
        passwordHash: devPasswordHash,
        fullName: 'Gowtham Operations Owner (Dev)',
        preferredLocale: 'en',
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: new Date(),
      },
    });

    const ownerRole = await prisma.role.findUniqueOrThrow({ where: { code: 'ADMIN_OWNER' } });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: adminUser.id, roleId: ownerRole.id } },
      update: {},
      create: { userId: adminUser.id, roleId: ownerRole.id },
    });

    await prisma.adminStaffProfile.upsert({
      where: { userId: adminUser.id },
      update: {},
      create: {
        userId: adminUser.id,
        employeeCode: 'RM-EMP-001',
        department: 'Executive & Operations',
        staffScope: AdminStaffScope.OWNER,
        assignedRegion: 'All India',
      },
    });

    const farmerUser = await prisma.user.upsert({
      where: { email: 'farmer@rythumithra.local' },
      update: {},
      create: {
        email: 'farmer@rythumithra.local',
        phone: '+919000000002',
        passwordHash: devPasswordHash,
        fullName: 'Ramesh Reddy (Dev Farmer)',
        preferredLocale: 'te',
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: new Date(),
      },
    });

    const farmerRole = await prisma.role.findUniqueOrThrow({ where: { code: 'FARMER' } });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: farmerUser.id, roleId: farmerRole.id } },
      update: {},
      create: { userId: farmerUser.id, roleId: farmerRole.id },
    });

    await prisma.farmerProfile.upsert({
      where: { userId: farmerUser.id },
      update: {},
      create: {
        userId: farmerUser.id,
        village: 'Shankarpally',
        mandal: 'Shankarpally',
        district: 'Rangareddy',
        state: 'Telangana',
        pincode: '501203',
        latitude: 17.4562,
        longitude: 78.1325,
        totalLandAcres: 5.5,
        farmingExperienceYrs: 12,
        primaryCrops: ['Paddy', 'Cotton', 'Chilli'],
        onboardingPct: 100,
      },
    });

    const providerUser = await prisma.user.upsert({
      where: { email: 'provider@rythumithra.local' },
      update: {},
      create: {
        email: 'provider@rythumithra.local',
        phone: '+919000000003',
        passwordHash: devPasswordHash,
        fullName: 'Sri Sai Agri Machinery (Dev Partner)',
        preferredLocale: 'en',
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: new Date(),
      },
    });

    const providerRole = await prisma.role.findUniqueOrThrow({ where: { code: 'PROVIDER' } });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: providerUser.id, roleId: providerRole.id } },
      update: {},
      create: { userId: providerUser.id, roleId: providerRole.id },
    });

    const providerProfile = await prisma.serviceProviderProfile.upsert({
      where: { userId: providerUser.id },
      update: { kycStatus: KycStatus.VERIFIED, verifiedBy: adminUser.id, verifiedAt: new Date() },
      create: {
        userId: providerUser.id,
        businessName: 'Sri Sai Custom Hiring & Agri Inputs',
        providerTypes: ['MACHINERY_OWNER', 'EQUIPMENT_OPERATOR', 'INPUT_SUPPLIER', 'LANDOWNER'],
        serviceRadiusKm: 40,
        district: 'Rangareddy',
        state: 'Telangana',
        latitude: 17.46,
        longitude: 78.15,
        kycStatus: KycStatus.VERIFIED,
        verifiedBy: adminUser.id,
        verifiedAt: new Date(),
      },
    });

    // Seed Phase 2 Machinery Listings (if none exist yet)
    const existingMachines = await prisma.machineryListing.count();
    if (existingMachines === 0) {
      const tractor = await prisma.machineryListing.create({
        data: {
          providerId: providerProfile.id,
          category: MachineryCategory.TRACTOR,
          title: 'John Deere 5310 55HP Tractor + Rotavator',
          brandModel: 'John Deere 5310 (2024)',
          horsepower: 55,
          hourlyRatePaise: 90000,
          dailyRatePaise: 550000,
          weeklyRatePaise: 3200000,
          operatorIncluded: true,
          deliveryFeePaise: 80000,
          district: 'Rangareddy',
          state: 'Telangana',
          latitude: 17.46,
          longitude: 78.15,
          conditionStatus: 'EXCELLENT',
          ratingAvg: 4.8,
          ratingCount: 14,
        },
      });

      await prisma.machineryMaintenanceLog.create({
        data: {
          machineryId: tractor.id,
          serviceDate: new Date('2026-11-15'),
          maintenanceType: '500-Hour Full Service',
          description: 'Engine oil, hydraulic filter, and PTO clutch inspection completed.',
          costPaise: 420000,
          technicianName: 'Venkatesh Agri Service',
          nextDueDate: new Date('2027-05-15'),
        },
      });

      await prisma.machineryListing.createMany({
        data: [
          {
            providerId: providerProfile.id,
            category: MachineryCategory.HARVESTER,
            title: 'Kartar 4000 Paddy Combine Harvester',
            brandModel: 'Kartar 4000 (76HP)',
            horsepower: 76,
            hourlyRatePaise: 240000,
            dailyRatePaise: 1450000,
            weeklyRatePaise: 8500000,
            operatorIncluded: true,
            deliveryFeePaise: 150000,
            district: 'Rangareddy',
            state: 'Telangana',
            latitude: 17.44,
            longitude: 78.18,
            conditionStatus: 'GOOD',
            ratingAvg: 4.7,
            ratingCount: 9,
          },
          {
            providerId: providerProfile.id,
            category: MachineryCategory.AGRICULTURAL_DRONE,
            title: 'DGCA Certified 10L Agri Spraying Drone',
            brandModel: 'IoTech Agribot A6',
            horsepower: null,
            hourlyRatePaise: 120000,
            dailyRatePaise: 680000,
            operatorIncluded: true,
            deliveryFeePaise: 40000,
            district: 'Rangareddy',
            state: 'Telangana',
            latitude: 17.47,
            longitude: 78.14,
            conditionStatus: 'EXCELLENT',
            ratingAvg: 4.9,
            ratingCount: 18,
          },
        ],
      });
    }

    // Seed Phase 2 Land Listings
    const existingLands = await prisma.landListing.count();
    if (existingLands === 0) {
      await prisma.landListing.createMany({
        data: [
          {
            ownerId: providerProfile.id,
            title: '4.5 Acres Fertile Black Soil with Borewell',
            village: 'Mokila',
            district: 'Rangareddy',
            state: 'Telangana',
            areaAcres: 4.5,
            soilType: 'Deep Black Cotton Soil',
            waterSource: '2 Functional Borewells + Drip Mains',
            agreementTypes: [LandAgreementType.FIXED_RENT, LandAgreementType.CROP_SHARING],
            annualRentPaise: 11250000,
            cropSharePct: 35,
            minLeaseMonths: 12,
          },
          {
            ownerId: providerProfile.id,
            title: '6.0 Acres Canal-Irrigated Paddy Land',
            village: 'Chevella',
            district: 'Rangareddy',
            state: 'Telangana',
            areaAcres: 6.0,
            soilType: 'Alluvial Clay Loam',
            waterSource: 'Canal + Open Well',
            agreementTypes: [LandAgreementType.FIXED_RENT, LandAgreementType.CONTRACT_FARMING],
            annualRentPaise: 15000000,
            minLeaseMonths: 24,
          },
        ],
      });
    }

    // Seed Phase 2 Labour Jobs
    const existingJobs = await prisma.labourJob.count();
    if (existingJobs === 0) {
      await prisma.labourJob.createMany({
        data: [
          {
            farmerId: farmerUser.id,
            title: 'Paddy Transplanting Team Needed (5.5 Acres)',
            taskType: LabourTaskType.TRANSPLANTING,
            durationUnit: RentalDurationUnit.DAILY,
            wagePaise: 65000,
            workersNeeded: 8,
            district: 'Rangareddy',
            startDate: new Date(Date.now() + 3 * 86400000),
          },
          {
            farmerId: farmerUser.id,
            title: 'Chilli Harvesting & Sorting Crew',
            taskType: LabourTaskType.HARVESTING,
            durationUnit: RentalDurationUnit.DAILY,
            wagePaise: 60000,
            workersNeeded: 10,
            district: 'Rangareddy',
            startDate: new Date(Date.now() + 7 * 86400000),
          },
        ],
      });
    }

    // Seed Phase 2 Inputs & QR Batches
    const existingProducts = await prisma.agriProduct.count();
    if (existingProducts === 0) {
      const paddySeed = await prisma.agriProduct.create({
        data: {
          supplierId: providerProfile.id,
          category: ProductCategory.SEED,
          name: 'RNR 15048 Telangana Sona Paddy Seed (25 kg)',
          manufacturer: 'Telangana State Seeds Dev Corp',
          sku: 'SEED-RNR-25KG',
          unit: '25 kg Bag',
          pricePaise: 135000,
          mrpPaise: 150000,
          deliveryFeePaise: 5000,
          stockQty: 120,
          specs: { Duration: '125 Days', Germination: '85% Min', Crop: 'Paddy' },
          ratingAvg: 4.8,
          ratingCount: 22,
        },
      });

      await prisma.productBatch.create({
        data: {
          productId: paddySeed.id,
          batchNumber: 'TSSDC-2026-RNR-441',
          qrCodeHash: 'RM-QR-PADDY-2026-001',
          mfgDate: new Date('2026-10-01'),
          expDate: new Date('2027-09-30'),
          certificationRef: 'SEED-CERT-TG-2026-8812',
          verificationSource: 'TSSDC Certified Seed Registry',
          isVerified: true,
        },
      });

      const nanoUrea = await prisma.agriProduct.create({
        data: {
          supplierId: providerProfile.id,
          category: ProductCategory.FERTILIZER,
          name: 'IFFCO Nano Urea Liquid (500 ml)',
          manufacturer: 'IFFCO',
          sku: 'FERT-NANO-500ML',
          unit: '500 ml Bottle',
          pricePaise: 22500,
          mrpPaise: 24000,
          deliveryFeePaise: 3000,
          stockQty: 300,
          specs: { Nitrogen: '4.0% w/v', Dosage: '2-4 ml/L water', Form: 'Liquid' },
          ratingAvg: 4.6,
          ratingCount: 31,
        },
      });

      await prisma.productBatch.create({
        data: {
          productId: nanoUrea.id,
          batchNumber: 'IFFCO-NU-2026-992',
          qrCodeHash: 'RM-QR-UREA-2026-002',
          mfgDate: new Date('2026-11-05'),
          expDate: new Date('2028-11-04'),
          certificationRef: 'FCO-IN-2026-5521',
          verificationSource: 'IFFCO Authorized Distributor Registry',
          isVerified: true,
        },
      });

      await prisma.agriProduct.create({
        data: {
          supplierId: providerProfile.id,
          category: ProductCategory.SEED,
          name: 'MTU-1010 Cotton/Paddy High-Yield Hybrid Seed (25 kg)',
          manufacturer: 'Nuziveedu Agri Seeds',
          sku: 'SEED-MTU-25KG',
          unit: '25 kg Bag',
          pricePaise: 142000,
          mrpPaise: 155000,
          deliveryFeePaise: 0,
          stockQty: 80,
          specs: { Duration: '120 Days', Germination: '82% Min', Crop: 'Paddy' },
          ratingAvg: 4.5,
          ratingCount: 11,
        },
      });
    }

    // Seed Phase 3 Soil Labs, Experts, Sample Farm & Crop Season
    const existingLabs = await prisma.soilLab.count();
    let defaultLabId = '';
    if (existingLabs === 0) {
      const lab1 = await prisma.soilLab.create({
        data: {
          name: 'RythuMithra Partner NABL Soil Diagnostics - Hyderabad',
          accreditationNo: 'NABL-TC-TG-8841',
          district: 'Rangareddy',
          state: 'Telangana',
          isCompanyOwned: false,
          feePaise: 35000,
        },
      });
      defaultLabId = lab1.id;
      await prisma.soilLab.create({
        data: {
          name: 'Deccan Agri & Water Testing Laboratory',
          accreditationNo: 'NABL-TC-TG-9102',
          district: 'Sangareddy',
          state: 'Telangana',
          isCompanyOwned: false,
          feePaise: 40000,
        },
      });
    } else {
      const firstLab = await prisma.soilLab.findFirst();
      defaultLabId = firstLab?.id ?? '';
    }

    const existingExperts = await prisma.expertProfile.count();
    if (existingExperts === 0) {
      const expert1User = await prisma.user.upsert({
        where: { email: 'expert1@rythumithra.local' },
        update: {},
        create: {
          email: 'expert1@rythumithra.local',
          phone: '+919000000004',
          passwordHash: devPasswordHash,
          fullName: 'Dr. Padmavathi Rao (Senior Agronomist)',
          preferredLocale: 'te',
          emailVerifiedAt: new Date(),
        },
      });
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: expert1User.id, roleId: providerRole.id } },
        update: {},
        create: { userId: expert1User.id, roleId: providerRole.id },
      });
      await prisma.expertProfile.create({
        data: {
          userId: expert1User.id,
          specialization: 'Paddy, Cotton & Integrated Pest Management',
          experienceYrs: 16,
          languages: ['te', 'en', 'hi'],
          basicFeePaise: 19900,
          standardFeePaise: 49900,
          premiumFeePaise: 99900,
          ratingAvg: 4.9,
        },
      });

      const expert2User = await prisma.user.upsert({
        where: { email: 'expert2@rythumithra.local' },
        update: {},
        create: {
          email: 'expert2@rythumithra.local',
          phone: '+919000000005',
          passwordHash: devPasswordHash,
          fullName: 'Dr. K. Sudhakar (Soil Health & Drip Irrigation)',
          preferredLocale: 'en',
          emailVerifiedAt: new Date(),
        },
      });
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: expert2User.id, roleId: providerRole.id } },
        update: {},
        create: { userId: expert2User.id, roleId: providerRole.id },
      });
      await prisma.expertProfile.create({
        data: {
          userId: expert2User.id,
          specialization: 'Soil Fertility, Micro-Irrigation & Horticulture',
          experienceYrs: 11,
          languages: ['en', 'te'],
          basicFeePaise: 14900,
          standardFeePaise: 39900,
          premiumFeePaise: 79900,
          ratingAvg: 4.7,
        },
      });
    }

    const existingFarms = await prisma.farm.count();
    if (existingFarms === 0) {
      const samplePolygon = [
        [78.131, 17.455],
        [78.1335, 17.455],
        [78.1335, 17.457],
        [78.131, 17.457],
      ];
      const farm = await prisma.farm.create({
        data: {
          farmerId: farmerUser.id,
          name: 'East Borewell Plot (5.5 Acres)',
          village: 'Shankarpally',
          district: 'Rangareddy',
          soilType: 'Black Clay Loam',
          irrigationSources: ['Borewell', 'Drip'],
          polygonCoords: samplePolygon,
          centroidLat: 17.456,
          centroidLng: 78.1322,
          calculatedAreaAcres: 5.5,
        },
      });

      const season = await prisma.cropSeason.create({
        data: {
          farmId: farm.id,
          cropName: 'Paddy',
          variety: 'RNR 15048 (Telangana Sona)',
          season: 'KHARIF',
          sowingDate: new Date(Date.now() - 25 * 86400000),
          expectedHarvestDate: new Date(Date.now() + 95 * 86400000),
          estimatedCostPaise: 14500000,
          activities: {
            create: [
              {
                activityType: 'LAND_PREP',
                title: 'Puddling & Levelling',
                scheduledDate: new Date(Date.now() - 28 * 86400000),
                completedAt: new Date(Date.now() - 27 * 86400000),
              },
              {
                activityType: 'TRANSPLANTING',
                title: 'Nursery Transplanting & Basal Dose',
                scheduledDate: new Date(Date.now() - 20 * 86400000),
                completedAt: new Date(Date.now() - 20 * 86400000),
              },
              {
                activityType: 'IRRIGATION',
                title: 'Critical Tillering Stage Irrigation',
                scheduledDate: new Date(Date.now() + 2 * 86400000),
              },
              {
                activityType: 'PEST_SCOUTING',
                title: 'Stem Borer & Leaf Folder Check',
                scheduledDate: new Date(Date.now() + 10 * 86400000),
              },
            ],
          },
          expenses: {
            create: [
              {
                category: 'SEED',
                amountPaise: 675000,
                incurredOn: new Date(Date.now() - 28 * 86400000),
                notes: '5 bags RNR 15048 certified seed',
              },
              {
                category: 'MACHINERY',
                amountPaise: 1100000,
                incurredOn: new Date(Date.now() - 27 * 86400000),
                notes: 'Tractor rotavator & cage wheel puddling',
              },
              {
                category: 'LABOUR',
                amountPaise: 1650000,
                incurredOn: new Date(Date.now() - 20 * 86400000),
                notes: 'Transplanting crew (5.5 acres)',
              },
            ],
          },
        },
      });

      if (defaultLabId) {
        await prisma.soilTestRequest.create({
          data: {
            sampleCode: 'RM-SOIL-2026-101',
            farmerId: farmerUser.id,
            farmId: farm.id,
            labId: defaultLabId,
            status: 'COMPLETED',
            report: {
              create: {
                ph: 7.4,
                nitrogenKgHa: 218.5,
                phosphorusKgHa: 24.0,
                potassiumKgHa: 285.0,
                organicCarbonPct: 0.48,
                recommendations: [
                  'Nitrogen is slightly low — split Urea/Nano Urea across tillering and panicle stages.',
                  'Organic Carbon is moderate-low (0.48%) — incorporate green manure or vermicompost before next crop.',
                  'Soil pH (7.4) is neutral-suitable for Paddy, Cotton, and Chilli.',
                ],
              },
            },
          },
        });
      }

      await prisma.irrigationRecord.create({
        data: {
          farmId: farm.id,
          method: 'DRIP',
          durationMins: 120,
          waterVolumeLiters: 24000,
          soilMoisturePct: 64.5,
        },
      });
    }

    // Seed Phase 4 AI Knowledge Base (en, te, hi), Drone Services & IoT Sensors
    const existingKb = await prisma.aiKnowledgeChunk.count();
    if (existingKb === 0) {
      await prisma.aiKnowledgeChunk.createMany({
        data: [
          {
            sourceName: 'PJTSAU Kharif Paddy Extension Manual',
            title: 'Paddy Tillering Irrigation & Nitrogen Management',
            crop: 'Paddy',
            locale: 'en',
            content:
              'Maintain 2–3 cm standing water during active tillering (15–40 days after transplanting). Split nitrogen application across basal, active tillering, and panicle initiation stages based on Soil Health Card values. Avoid foliar spraying during high wind or imminent rain.',
          },
          {
            sourceName: 'ICAR Integrated Pest Management (IPM)',
            title: 'Chilli Thrips & Mite Preventive Care',
            crop: 'Chilli',
            locale: 'en',
            content:
              'Monitor leaf curling early by inspecting the underside of tender leaves. Install blue/yellow sticky traps (10–12 per acre) and maintain field sanitation. For chemical intervention, always confirm pest threshold with a qualified agronomist and follow CIB&RC approved label dosage.',
          },
          {
            sourceName: 'ANGRAU Soil & Drip Guide',
            title: 'Cotton Drip Irrigation & Soil Organic Carbon',
            crop: 'Cotton',
            locale: 'en',
            content:
              'Schedule drip irrigation based on soil moisture tension; avoid waterlogging in black clay soils during boll formation. Incorporate green manure or farmyard manure when organic carbon falls below 0.5%.',
          },
          {
            sourceName: 'PJTSAU తెలుగు వ్యవసాయ సూచనలు',
            title: 'వరి సాగులో నీటి మరియు ఎరువుల యాజమాన్యం',
            crop: 'Paddy',
            locale: 'te',
            content:
              'వరి నాటిన 15 నుండి 40 రోజుల మధ్య పిలకలు వేసే దశలో పొలంలో 2–3 సెం.మీ నీరు నిల్వ ఉంచాలి. మట్టి పరీక్ష ఆధారంగా నత్రజని ఎరువులను విడతల వారీగా వేయాలి. పురుగుమందుల వాడకానికి ముందు వ్యవసాయ నిపుణుల సలహా తీసుకోండి.',
          },
          {
            sourceName: 'ICAR किसान सलाह (हिंदी)',
            title: 'धान और मिर्च में सिंचाई व कीट प्रबंधन',
            crop: 'Paddy',
            locale: 'hi',
            content:
              'रोपाई के 15–40 दिनों के बीच कल्ले निकलने की अवस्था में खेत में 2–3 सेमी पानी बनाए रखें। मिट्टी परीक्षण रिपोर्ट के अनुसार संतुलित उर्वरक का प्रयोग करें और किसी भी रासायनिक छिड़काव से पहले कृषि विशेषज्ञ से परामर्श लें।',
          },
          {
            sourceName: 'Ministry of Agriculture Official Portal Info',
            title: 'PMFBY Crop Insurance & Soil Health Card Guidance',
            crop: 'General',
            locale: 'en',
            content:
              'Farmers can check crop insurance eligibility under PMFBY through authorized banks or CSC centres before seasonal cut-off dates. Always retain sowing certificates and land passbook records.',
          },
        ],
      });
    }

    const existingDrones = await prisma.droneService.count();
    if (existingDrones === 0) {
      await prisma.droneService.createMany({
        data: [
          {
            providerId: providerProfile.id,
            title: 'DGCA Certified Precision Crop Health & Spraying Drone (10L)',
            dgcaLicenseNo: 'DGCA-RPC-TG-2026-4410',
            serviceTypes: ['CROP_MONITORING', 'FIELD_MAPPING', 'PERMITTED_SPRAYING'],
            ratePerAcrePaise: 55000,
            district: 'Rangareddy',
            isVerified: true,
          },
          {
            providerId: providerProfile.id,
            title: 'NDVI Field Mapping & Stand Count Survey Drone',
            dgcaLicenseNo: 'DGCA-RPC-TG-2026-5102',
            serviceTypes: ['CROP_MONITORING', 'FIELD_MAPPING'],
            ratePerAcrePaise: 40000,
            district: 'Rangareddy',
            isVerified: true,
          },
        ],
      });
    }

    const existingSensors = await prisma.iotSensorDevice.count();
    if (existingSensors === 0) {
      const firstFarm = await prisma.farm.findFirst({ where: { farmerId: farmerUser.id } });
      if (firstFarm) {
        const s1 = await prisma.iotSensorDevice.create({
          data: {
            farmId: firstFarm.id,
            deviceCode: 'RM-IOT-SM-01',
            sensorType: IotSensorType.SOIL_MOISTURE,
            label: 'East Plot Root-Zone Soil Moisture',
            unit: '%',
            alertThreshold: 35,
            telemetry: {
              create: [
                { value: 58.2, recordedAt: new Date(Date.now() - 3 * 3600000) },
                { value: 55.9, recordedAt: new Date(Date.now() - 2 * 3600000) },
                { value: 54.4, recordedAt: new Date(Date.now() - 1 * 3600000) },
              ],
            },
          },
        });
        await prisma.iotSensorDevice.create({
          data: {
            farmId: firstFarm.id,
            deviceCode: 'RM-IOT-TH-02',
            sensorType: IotSensorType.TEMPERATURE,
            label: 'Canopy Air Temperature',
            unit: '°C',
            alertThreshold: 40,
            telemetry: {
              create: [
                { value: 29.5, recordedAt: new Date(Date.now() - 2 * 3600000) },
                { value: 30.8, recordedAt: new Date(Date.now() - 1 * 3600000) },
              ],
            },
          },
        });
        await prisma.iotSensorDevice.create({
          data: {
            farmId: firstFarm.id,
            deviceCode: 'RM-IOT-WL-03',
            sensorType: IotSensorType.WATER_LEVEL,
            label: 'Farm Sump Water Level',
            unit: '%',
            alertThreshold: 20,
            telemetry: {
              create: [
                { value: 76.0, recordedAt: new Date(Date.now() - 2 * 3600000) },
                { value: 74.5, recordedAt: new Date(Date.now() - 1 * 3600000) },
              ],
            },
          },
        });
        void s1;
      }
    }

    // Seed Phase 5 Produce Listings, Processing, Warehouses, Market Intelligence & Traceability
    const existingProduce = await prisma.produceListing.count();
    if (existingProduce === 0) {
      const lot1 = 'RM-LOT-2026-101';
      await prisma.produceListing.createMany({
        data: [
          {
            lotCode: lot1,
            farmerId: farmerUser.id,
            cropName: 'Paddy',
            variety: 'RNR 15048 (Telangana Sona)',
            quantityKg: 4200,
            qualityGrade: ProduceQualityGrade.GRADE_A,
            expectedPricePerKgPaise: 2800,
            harvestDate: new Date(Date.now() - 4 * 86400000),
            district: 'Rangareddy',
          },
          {
            lotCode: 'RM-LOT-2026-102',
            farmerId: farmerUser.id,
            cropName: 'Chilli',
            variety: 'Teja Dry Red',
            quantityKg: 1500,
            qualityGrade: ProduceQualityGrade.GRADE_A,
            expectedPricePerKgPaise: 18500,
            harvestDate: new Date(Date.now() - 2 * 86400000),
            district: 'Guntur',
          },
        ],
      });

      const h1 = createHash('sha256').update(`${lot1}:FARM_CULTIVATION:GENESIS`).digest('hex');
      const h2 = createHash('sha256').update(`${lot1}:HARVEST:${h1}`).digest('hex');
      await prisma.traceabilityEvent.createMany({
        data: [
          {
            lotCode: lot1,
            stage: 'FARM_CULTIVATION',
            actorName: farmerUser.fullName,
            location: 'Shankarpally, Rangareddy',
            summary: 'Certified RNR 15048 seed sown on 5.5-acre mapped plot with Soil Health Card.',
            prevHash: 'GENESIS',
            eventHash: h1,
          },
          {
            lotCode: lot1,
            stage: 'HARVEST',
            actorName: farmerUser.fullName,
            location: 'Shankarpally, Rangareddy',
            summary: '4,200 kg Grade-A paddy harvested and listed for procurement/market bids.',
            prevHash: h1,
            eventHash: h2,
          },
        ],
      });
    }

    const existingFacilities = await prisma.processingFacility.count();
    if (existingFacilities === 0) {
      await prisma.processingFacility.createMany({
        data: [
          {
            name: 'RythuMithra Modern Rice Mill Unit 1',
            inputCrop: 'Paddy',
            outputProduct: 'Polished / Steam Rice',
            isCompanyOwned: true,
            district: 'Rangareddy',
            ratePerQuintalPaise: 18000,
            conversionYieldPct: 68,
          },
          {
            name: 'Guntur Spice Pulverizing & Cold Grinding Partner',
            inputCrop: 'Chilli',
            outputProduct: 'Chilli Powder',
            isCompanyOwned: false,
            district: 'Guntur',
            ratePerQuintalPaise: 45000,
            conversionYieldPct: 86,
          },
          {
            name: 'Nizamabad Turmeric Boiler & Polishing Plant',
            inputCrop: 'Turmeric',
            outputProduct: 'Turmeric Powder',
            isCompanyOwned: false,
            district: 'Nizamabad',
            ratePerQuintalPaise: 38000,
            conversionYieldPct: 84,
          },
        ],
      });
    }

    const existingWarehouses = await prisma.warehouse.count();
    if (existingWarehouses === 0) {
      await prisma.warehouse.createMany({
        data: [
          {
            name: 'Shankarpally Agri Dry Warehouse',
            storageType: StorageType.DRY_WAREHOUSE,
            district: 'Rangareddy',
            totalCapacityTons: 500,
            availableTons: 340,
            ratePerTonDayPaise: 4500,
            targetTempC: 24,
            targetHumidityPct: 55,
          },
          {
            name: 'Hyderabad Multi-Chamber Cold Storage',
            storageType: StorageType.COLD_STORAGE,
            district: 'Rangareddy',
            totalCapacityTons: 300,
            availableTons: 195,
            ratePerTonDayPaise: 11000,
            targetTempC: 4,
            targetHumidityPct: 85,
          },
        ],
      });
    }

    const existingPrices = await prisma.marketPrice.count();
    if (existingPrices === 0) {
      await prisma.marketPrice.createMany({
        data: [
          {
            cropName: 'Paddy',
            mandiName: 'Suryapet APMC',
            district: 'Suryapet',
            priceType: PriceDataType.HISTORICAL,
            minPaisePerQuintal: 225000,
            modalPaisePerQuintal: 248000,
            maxPaisePerQuintal: 262000,
            demandLevel: 'MEDIUM',
            recordedDate: new Date(Date.now() - 30 * 86400000),
          },
          {
            cropName: 'Paddy',
            mandiName: 'Bowenpally / Suryapet Mandi',
            district: 'Rangareddy',
            priceType: PriceDataType.CURRENT,
            minPaisePerQuintal: 245000,
            modalPaisePerQuintal: 272000,
            maxPaisePerQuintal: 288000,
            demandLevel: 'HIGH',
            recordedDate: new Date(),
          },
          {
            cropName: 'Paddy',
            mandiName: 'Regional Demand Model (Indicative)',
            district: 'Telangana',
            priceType: PriceDataType.FORECAST,
            minPaisePerQuintal: 260000,
            modalPaisePerQuintal: 285000,
            maxPaisePerQuintal: 305000,
            demandLevel: 'HIGH',
            recordedDate: new Date(Date.now() + 30 * 86400000),
          },
          {
            cropName: 'Chilli',
            mandiName: 'Guntur Mirchi Yard',
            district: 'Guntur',
            priceType: PriceDataType.CURRENT,
            minPaisePerQuintal: 1550000,
            modalPaisePerQuintal: 1820000,
            maxPaisePerQuintal: 2040000,
            demandLevel: 'HIGH',
            recordedDate: new Date(),
          },
        ],
      });
    }

    // Seed Phase 6 Govt Schemes, Authorized Insurance/Finance Offers, Village Meetings, Community, Learning
    const existingSchemes = await prisma.governmentScheme.count();
    if (existingSchemes === 0) {
      await prisma.governmentScheme.createMany({
        data: [
          {
            title: 'Pradhan Mantri Fasal Bima Yojana (PMFBY)',
            authority: 'Ministry of Agriculture & Farmers Welfare',
            state: 'All India',
            category: 'Crop Insurance',
            description: 'Comprehensive crop yield insurance against non-preventable natural risks from pre-sowing to post-harvest.',
            eligibility: 'All farmers including sharecroppers and tenant farmers growing notified crops.',
            requiredDocs: ['Aadhaar Card', 'Land Passbook / Lease Agreement', 'Bank Passbook', 'Sowing Certificate'],
            deadline: new Date(Date.now() + 45 * 86400000),
            officialUrl: 'https://pmfby.gov.in/',
          },
          {
            title: 'PM-KISAN Samman Nidhi',
            authority: 'Govt of India',
            state: 'All India',
            category: 'Income Support',
            description: 'Direct income support of ₹6,000 per year in three equal instalments to eligible landholding farmer families.',
            eligibility: 'Cultivable landholding farmer families with verified e-KYC.',
            requiredDocs: ['Aadhaar Card', 'Land Record (RoR)', 'Active Bank Account'],
            deadline: null,
            officialUrl: 'https://pmkisan.gov.in/',
          },
          {
            title: 'Telangana Micro-Irrigation & Drip Subsidy (PDMC)',
            authority: 'Dept of Horticulture, Telangana',
            state: 'Telangana',
            category: 'Irrigation Subsidy',
            description: 'Subsidy support up to 80–90% for SC/ST and small/marginal farmers installing drip or sprinkler systems.',
            eligibility: 'Farmers with valid Pattadar Passbook and functional water source.',
            requiredDocs: ['Pattadar Passbook', 'Aadhaar', 'Soil/Water Feasibility Note'],
            deadline: new Date(Date.now() + 60 * 86400000),
            officialUrl: 'https://horticulture.tg.nic.in/',
          },
        ],
      });
    }

    const existingOffers = await prisma.financialPartnerOffer.count();
    if (existingOffers === 0) {
      await prisma.financialPartnerOffer.createMany({
        data: [
          {
            offerType: 'INSURANCE',
            title: 'PMFBY Kharif & Rabi Crop Cover',
            institutionName: 'Agriculture Insurance Company of India (AIC)',
            regulatorTag: 'IRDAI Authorized Insurer',
            eligibility: 'Notified crop cultivators (2% Kharif / 1.5% Rabi farmer premium cap)',
            coverageOrLimit: 'Up to Sum Insured per Hectare',
            officialUrl: 'https://pmfby.gov.in/',
            disclaimer: 'RythuMithra facilitates discovery & document readiness only; policy issuance is solely by IRDAI-authorized insurers.',
          },
          {
            offerType: 'LOAN',
            title: 'Kisan Credit Card (KCC) Crop & Equipment Finance',
            institutionName: 'SBI / Regional Rural Banks (RBI Regulated)',
            regulatorTag: 'RBI Regulated Bank Partner',
            eligibility: 'Farmers, tenant cultivators, and FPOs with valid KYC & land/lease proof',
            coverageOrLimit: 'Up to ₹3,00,000 at subsidized 4% effective p.a. on timely repayment',
            officialUrl: 'https://www.jansamarth.in/',
            disclaimer: 'RythuMithra does not underwrite or disburse regulated credit directly; all loans are sanctioned by RBI-regulated banks.',
          },
        ],
      });
    }

    const existingMeetings = await prisma.villageMeeting.count();
    if (existingMeetings === 0) {
      await prisma.villageMeeting.createMany({
        data: [
          {
            title: 'Bi-Monthly Kharif IPM, Soil Health & PMFBY Awareness Camp',
            village: 'Shankarpally Rythu Vedika',
            district: 'Rangareddy',
            meetingDate: new Date(Date.now() + 9 * 86400000),
            villageRepName: 'Srinivas Goud (Village Coordinator)',
            agenda: 'Integrated pest management for Paddy & Chilli, Soil Health Card interpretation, and group tractor booking demo.',
          },
          {
            title: 'Drip Irrigation Subsidy & Residue Composting Workshop',
            village: 'Chevella Gram Panchayat',
            district: 'Rangareddy',
            meetingDate: new Date(Date.now() + 22 * 86400000),
            villageRepName: 'Lakshmi Narayana (Agri Coordinator)',
            agenda: 'Micro-irrigation subsidy documentation, crop rotation planning, and converting paddy straw into biofertilizer.',
          },
        ],
      });
    }

    const existingPosts = await prisma.communityPost.count();
    if (existingPosts === 0) {
      await prisma.communityPost.create({
        data: {
          authorId: farmerUser.id,
          category: 'SUSTAINABLE_PRACTICE',
          title: 'How alternating Paddy with Green Gram improved our soil nitrogen',
          body: 'Over the last two seasons in Shankarpally, sowing green gram right after Kharif paddy reduced our basal urea requirement by nearly 20% and kept moisture steady.',
          villageGroup: 'Rangareddy Progressive Farmers',
          comments: {
            create: {
              authorId: adminUser.id,
              body: 'Great sustainable rotation practice! Legume residues also improve soil organic carbon over time.',
            },
          },
        },
      });
    }

    const existingLearning = await prisma.learningResource.count();
    if (existingLearning === 0) {
      await prisma.learningResource.createMany({
        data: [
          {
            title: 'వరిలో సమగ్ర సస్యరక్షణ మరియు నీటి యాజమాన్యం (Telugu)',
            category: 'Sustainable Farming',
            locale: 'te',
            mediaType: 'VIDEO',
            durationLabel: '12 min tutorial',
            summary: 'Alternate wetting & drying (AWD), sticky traps, and avoiding unnecessary pesticide sprays.',
            contentUrl: 'https://icar.org.in/',
          },
          {
            title: 'Integrated Pest Management (IPM) & Safe Sprayer Calibration',
            category: 'Machinery & Safety',
            locale: 'en',
            mediaType: 'ARTICLE',
            durationLabel: '6 min read',
            summary: 'Step-by-step nozzle check, PPE precautions, and economic threshold scouting before spraying.',
            contentUrl: 'https://icar.org.in/',
          },
          {
            title: 'जैविक खाद और फसल अवशेष प्रबंधन (Hindi)',
            category: 'Waste Recycling',
            locale: 'hi',
            mediaType: 'VIDEO',
            durationLabel: '10 min tutorial',
            summary: 'Converting paddy straw and farm organic waste into nutrient-rich compost without burning.',
            contentUrl: 'https://icar.org.in/',
          },
        ],
      });
    }

    // Seed Phase 7 R&D Labs, Manufacturing Readiness Lines, Export Shipments & Farm-to-Home Boxes
    const existingTrials = await prisma.researchTrial.count();
    if (existingTrials === 0) {
      await prisma.researchTrial.createMany({
        data: [
          {
            trialCode: 'RND-2026-101',
            labName: 'RythuMithra Bio-Agri Research Lab (Future Flagship)',
            isCompanyOwned: true,
            trialCategory: 'BIOFERTILIZER_DEV',
            title: 'Rhizobium + Mycorrhiza Consortia Soil Conditioner Field Trial',
            targetCrop: 'Groundnut & Red Gram',
            regulatoryStage: 'FIELD_TRIAL',
            complianceNotes: 'Multi-season ICAR-aligned plot validation and FCO toxicity clearance under review.',
            leadScientist: 'Dr. Anand Kumar (Microbiology)',
          },
          {
            trialCode: 'RND-2026-102',
            labName: 'PJTSAU Partner Crop Diagnostics & Pathology Centre',
            isCompanyOwned: false,
            trialCategory: 'DISEASE_RESEARCH',
            title: 'Chilli Anthracnose & Thrips Botanical Bio-Control Validation',
            targetCrop: 'Chilli',
            regulatoryStage: 'COMPLIANCE_REVIEW',
            complianceNotes: 'CIB&RC residue compliance dossier under evaluation before commercial farmer release.',
            leadScientist: 'Dr. Sireesha Reddy',
          },
          {
            trialCode: 'RND-2026-103',
            labName: 'Deccan Soil & Micronutrient Partner Laboratory',
            isCompanyOwned: false,
            trialCategory: 'SOIL_RESEARCH',
            title: 'Chelated Zinc-Boron Micronutrient Granules for Black Cotton Soils',
            targetCrop: 'Cotton & Paddy',
            regulatoryStage: 'APPROVED',
            complianceNotes: 'Cleared FCO Grade-4 micronutrient testing and replicated 3-district field trials.',
            leadScientist: 'Dr. M. Venkatesh',
          },
        ],
      });
    }

    const existingLines = await prisma.manufacturingLine.count();
    if (existingLines === 0) {
      await prisma.manufacturingLine.createMany({
        data: [
          {
            lineCode: 'MFG-BIO-01',
            facilityName: 'RythuMithra Organic Biofertilizer & Compost Unit — Jadcherla',
            sector: 'FERTILIZER',
            currentCapacity: '25 Metric Tons / Day',
            plannedOutputUnit: '50 kg Enriched Compost Bags',
            readinessStage: 'PILOT_TOOLING',
            batchCount: 14,
          },
          {
            lineCode: 'MFG-IOT-02',
            facilityName: 'Smart Soil Moisture & Pump Automation Sensor Assembly',
            sector: 'DRONE_SENSORS',
            currentCapacity: '400 Sensor Nodes / Month',
            plannedOutputUnit: 'LoRaWAN Field Telemetry Kits',
            readinessStage: 'CERTIFICATION',
            batchCount: 6,
          },
          {
            lineCode: 'MFG-IMP-03',
            facilityName: 'Compact Power Weeder & Cold-Chain Crate Manufacturing Line',
            sector: 'MACHINERY',
            currentCapacity: 'Planning Phase (120 Units/Mo)',
            plannedOutputUnit: 'Mini-Tillers & Food-Grade Crates',
            readinessStage: 'BLUEPRINT',
            batchCount: 0,
          },
        ],
      });
    }

    const existingExports = await prisma.exportShipment.count();
    if (existingExports === 0) {
      await prisma.exportShipment.createMany({
        data: [
          {
            exportCode: 'EXP-2026-501',
            cropOrProduct: 'Nizamabad Curcumin-Rich Turmeric Powder (Traceable)',
            destinationCountry: 'United Arab Emirates (Dubai)',
            hsCode: '09103030',
            quantityTons: 12.5,
            fobValueUsd: 38500,
            phytosanitaryStatus: 'PHYTO_CERTIFIED',
            coldChainRequired: false,
            lotCode: 'LOT-TUR-2026-01',
          },
          {
            exportCode: 'EXP-2026-502',
            cropOrProduct: 'Banganapalle Export-Grade Fresh Mangoes (VHT Treated)',
            destinationCountry: 'United Kingdom (London)',
            hsCode: '08045020',
            quantityTons: 6.0,
            fobValueUsd: 24200,
            phytosanitaryStatus: 'PENDING_INSPECTION',
            coldChainRequired: true,
            lotCode: 'LOT-MNG-2026-02',
          },
        ],
      });
    }

    const existingBoxes = await prisma.farmToHomeBox.count();
    if (existingBoxes === 0) {
      await prisma.farmToHomeBox.createMany({
        data: [
          {
            skuCode: 'F2H-RICE-10KG',
            productName: 'Single-Origin Telangana Sona Paddy Rice (Aged 12 Mo)',
            farmerSource: 'Ramesh Rao & Shankarpally FPO',
            villageOrigin: 'Shankarpally, Rangareddy',
            grade: 'GRADE_A',
            weightKg: 10.0,
            pricePaise: 74000,
            coldChainRequired: false,
            lotCode: 'LOT-PAD-2026-01',
            stockQty: 45,
          },
          {
            skuCode: 'F2H-OIL-2L',
            productName: 'Cold-Pressed Wood-Ghani Groundnut Oil (2 Litre)',
            farmerSource: 'Mahabubnagar Groundnut Growers Co-op',
            villageOrigin: 'Jadcherla, Telangana',
            grade: 'GRADE_A',
            weightKg: 2.0,
            pricePaise: 58000,
            coldChainRequired: false,
            lotCode: 'LOT-GRD-2026-04',
            stockQty: 30,
          },
          {
            skuCode: 'F2H-MANGO-5KG',
            productName: 'Carbide-Free Direct Orchard Banganapalle Mango Box',
            farmerSource: 'Kollapur Horticulture Cluster',
            villageOrigin: 'Nagarkurnool, Telangana',
            grade: 'GRADE_A',
            weightKg: 5.0,
            pricePaise: 62000,
            coldChainRequired: true,
            lotCode: 'LOT-MNG-2026-02',
            stockQty: 20,
          },
        ],
      });
    }
  }

  console.log('Seed completed.');
}

main()
  .catch((error) => {
    console.error('Seed error:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
