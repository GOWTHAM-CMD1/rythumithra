import { z } from 'zod';

export const localeSchema = z.enum(['en', 'te', 'hi']);

export const indianPhoneSchema = z
  .string()
  .trim()
  .regex(/^(\+91)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number');

export const providerCategorySchema = z.enum([
  'MACHINERY_OWNER',
  'EQUIPMENT_OPERATOR',
  'AGRICULTURAL_LABOURER',
  'LANDOWNER',
  'AGRICULTURAL_EXPERT',
  'INPUT_SUPPLIER',
  'CROP_BUYER',
  'TRANSPORT_PROVIDER',
  'WAREHOUSE_OPERATOR',
  'PROCESSING_FACILITY',
  'SOIL_TESTING_LAB',
]);

export const kycDocTypeSchema = z.enum([
  'AADHAAR_MASKED',
  'PAN',
  'LAND_PASSBOOK',
  'LAB_NABL',
  'DGCA_RPC',
  'DRIVING_LICENSE',
  'GST',
]);

export const otpRequestSchema = z.object({
  phone: indianPhoneSchema,
  purpose: z.enum(['LOGIN', 'VERIFY']).default('LOGIN'),
});

export const otpVerifySchema = z.object({
  phone: indianPhoneSchema,
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits'),
  fullName: z.string().trim().min(2).max(120).optional(),
  preferredLocale: localeSchema.optional(),
  portalPreference: z.enum(['FARMER', 'PROVIDER']).optional(),
  dpdpConsentAccepted: z.boolean().optional(),
});

export const emailRegisterSchema = z.object({
  email: z.string().trim().email(),
  password: z
    .string()
    .min(10, 'Password must be at least 10 characters')
    .max(128)
    .regex(/[A-Z]/, 'Include at least one uppercase letter')
    .regex(/[a-z]/, 'Include at least one lowercase letter')
    .regex(/\d/, 'Include at least one digit'),
  fullName: z.string().trim().min(2).max(120),
  phone: indianPhoneSchema.optional(),
  preferredLocale: localeSchema.default('en'),
  portalRole: z.enum(['FARMER', 'PROVIDER']).default('FARMER'),
  dpdpConsentAccepted: z.literal(true, {
    errorMap: () => ({ message: 'Privacy consent is required' }),
  }),
});

export const emailLoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1, 'Password is required'),
});

export const updateMeSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  preferredLocale: localeSchema.optional(),
  avatarKey: z.string().trim().max(255).nullable().optional(),
});

export const consentSchema = z.object({
  consentType: z.enum(['DPDP_CORE', 'LOCATION_GPS', 'MARKETING']),
  policyVersion: z.string().trim().min(1).max(32),
  locale: localeSchema,
  granted: z.boolean(),
});

export const farmerProfileSchema = z.object({
  village: z.string().trim().min(2).max(120),
  mandal: z.string().trim().min(2).max(120),
  district: z.string().trim().min(2).max(120),
  state: z.string().trim().min(2).max(80),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit PIN code'),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  totalLandAcres: z.coerce.number().min(0).max(50000),
  farmingExperienceYrs: z.coerce.number().int().min(0).max(90),
  primaryCrops: z.array(z.string().trim().min(1).max(60)).min(1).max(20),
});

export const providerProfileSchema = z.object({
  businessName: z.string().trim().min(2).max(150),
  providerTypes: z.array(providerCategorySchema).min(1, 'Select at least one service category'),
  serviceRadiusKm: z.coerce.number().int().min(1).max(1000),
  district: z.string().trim().min(2).max(120),
  state: z.string().trim().min(2).max(80),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  gstNumber: z.string().trim().max(20).optional(),
});

export const submitKycDocSchema = z.object({
  docType: kycDocTypeSchema,
  maskedNumber: z.string().trim().min(4).max(32),
  s3ObjectKey: z.string().trim().min(5).max(300),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
});

export const kycDecisionSchema = z
  .object({
    decision: z.enum(['VERIFIED', 'REJECTED']),
    rejectionReason: z.string().trim().max(500).optional(),
  })
  .refine(
    (data) => data.decision !== 'REJECTED' || (data.rejectionReason && data.rejectionReason.length >= 5),
    {
      message: 'Rejection reason (min 5 characters) is required when rejecting KYC',
      path: ['rejectionReason'],
    },
  );

export const presignUploadSchema = z.object({
  purpose: z.enum(['KYC_DOC', 'AVATAR', 'TICKET_ATTACHMENT']),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  sizeBytes: z.number().int().min(1).max(10 * 1024 * 1024),
});

export const createTicketSchema = z.object({
  category: z.enum([
    'MACHINERY',
    'PRODUCTS',
    'PAYMENTS',
    'TRANSPORTATION',
    'BOOKINGS',
    'PROVIDER',
    'ACCOUNT',
    'OTHER',
  ]),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'EMERGENCY']).default('MEDIUM'),
  subject: z.string().trim().min(4).max(160),
  description: z.string().trim().min(10).max(3000),
  attachmentKeys: z.array(z.string().trim().max(300)).max(5).optional(),
});

export const notificationPreferencesSchema = z.object({
  smsEnabled: z.boolean().optional(),
  pushEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
  weatherAlerts: z.boolean().optional(),
  cropReminders: z.boolean().optional(),
  marketingEnabled: z.boolean().optional(),
});

// --- Phase 2 Validators ---
export const machineryCategorySchema = z.enum([
  'TRACTOR',
  'ROTAVATOR',
  'CULTIVATOR',
  'PLOUGH',
  'SEED_DRILL',
  'TRANSPLANTER',
  'HARVESTER',
  'THRESHER',
  'SPRAYER',
  'AGRICULTURAL_DRONE',
  'WATER_PUMP',
  'IRRIGATION_EQUIPMENT',
  'OTHER',
]);

export const rentalDurationUnitSchema = z.enum([
  'HOURLY',
  'DAILY',
  'WEEKLY',
  'MONTHLY',
  'SEASONAL',
]);

export const createMachinerySchema = z.object({
  category: machineryCategorySchema,
  title: z.string().trim().min(3).max(140),
  brandModel: z.string().trim().min(2).max(120),
  horsepower: z.coerce.number().int().min(1).max(500).nullable().optional(),
  hourlyRateInr: z.coerce.number().min(50).max(500000),
  dailyRateInr: z.coerce.number().min(100).max(1000000),
  weeklyRateInr: z.coerce.number().min(100).max(5000000).nullable().optional(),
  seasonalRateInr: z.coerce.number().min(500).max(10000000).nullable().optional(),
  operatorIncluded: z.boolean().default(true),
  deliveryFeeInr: z.coerce.number().min(0).max(100000).default(0),
  district: z.string().trim().min(2).max(120),
  state: z.string().trim().min(2).max(80),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
});

export const createMachineryBookingSchema = z.object({
  machineryId: z.string().uuid(),
  durationUnit: rentalDurationUnitSchema,
  quantityUnits: z.coerce.number().int().min(1).max(180),
  startDate: z.string().min(8),
  endDate: z.string().min(8),
  joinGroupClusterId: z.string().uuid().optional(),
  openForGroupShare: z.boolean().default(false),
  notes: z.string().trim().max(500).optional(),
});

export const createMaintenanceLogSchema = z.object({
  serviceDate: z.string().min(8),
  maintenanceType: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(500),
  costInr: z.coerce.number().min(0).max(1000000),
  technicianName: z.string().trim().min(2).max(100),
  nextDueDate: z.string().optional(),
});

export const createLandListingSchema = z.object({
  title: z.string().trim().min(4).max(160),
  village: z.string().trim().min(2).max(120),
  district: z.string().trim().min(2).max(120),
  state: z.string().trim().min(2).max(80),
  areaAcres: z.coerce.number().min(0.1).max(10000),
  soilType: z.string().trim().min(2).max(80),
  waterSource: z.string().trim().min(2).max(100),
  agreementTypes: z
    .array(z.enum(['FIXED_RENT', 'CROP_SHARING', 'CONTRACT_FARMING']))
    .min(1),
  annualRentInr: z.coerce.number().min(1000).max(50000000).nullable().optional(),
  cropSharePct: z.coerce.number().int().min(5).max(80).nullable().optional(),
  minLeaseMonths: z.coerce.number().int().min(3).max(120).default(12),
});

export const createLandAgreementSchema = z.object({
  landId: z.string().uuid(),
  agreementType: z.enum(['FIXED_RENT', 'CROP_SHARING', 'CONTRACT_FARMING']),
  leaseMonths: z.coerce.number().int().min(3).max(120),
  complianceAcknowledged: z.literal(true, {
    errorMap: () => ({ message: 'Tenancy compliance acknowledgement is required' }),
  }),
});

export const labourTaskSchema = z.enum([
  'LAND_PREPARATION',
  'SOWING',
  'TRANSPLANTING',
  'WEEDING',
  'IRRIGATION',
  'SPRAYING',
  'HARVESTING',
  'SORTING_PACKAGING',
]);

export const createLabourJobSchema = z.object({
  title: z.string().trim().min(4).max(140),
  taskType: labourTaskSchema,
  durationUnit: rentalDurationUnitSchema,
  wageInr: z.coerce.number().min(50).max(500000),
  workersNeeded: z.coerce.number().int().min(1).max(200),
  district: z.string().trim().min(2).max(120),
  startDate: z.string().min(8),
});

export const createProductSchema = z.object({
  category: z.enum(['SEED', 'FERTILIZER', 'PESTICIDE', 'IRRIGATION', 'TOOL']),
  name: z.string().trim().min(2).max(150),
  manufacturer: z.string().trim().min(2).max(120),
  sku: z.string().trim().min(2).max(60),
  unit: z.string().trim().min(1).max(40),
  priceInr: z.coerce.number().min(1).max(1000000),
  mrpInr: z.coerce.number().min(1).max(1000000),
  deliveryFeeInr: z.coerce.number().min(0).max(50000).default(0),
  stockQty: z.coerce.number().int().min(0).max(1000000),
  specs: z.record(z.string()).default({}),
});

export const createProductOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.coerce.number().int().min(1).max(500),
      }),
    )
    .min(1),
  deliveryAddress: z.string().trim().min(6).max(300),
});

export const createReviewSchema = z.object({
  targetType: z.enum(['MACHINERY', 'PRODUCT', 'PROVIDER']),
  targetId: z.string().uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(3).max(500),
});

export type OtpRequestInput = z.infer<typeof otpRequestSchema>;
export type OtpVerifyInput = z.infer<typeof otpVerifySchema>;
export type EmailRegisterInput = z.infer<typeof emailRegisterSchema>;
export type EmailLoginInput = z.infer<typeof emailLoginSchema>;
export type FarmerProfileInput = z.infer<typeof farmerProfileSchema>;
export type ProviderProfileInput = z.infer<typeof providerProfileSchema>;
export type SubmitKycDocInput = z.infer<typeof submitKycDocSchema>;
export type KycDecisionInput = z.infer<typeof kycDecisionSchema>;
export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type CreateMachineryInput = z.infer<typeof createMachinerySchema>;
export type CreateMachineryBookingInput = z.infer<typeof createMachineryBookingSchema>;
export type CreateLandListingInput = z.infer<typeof createLandListingSchema>;
export type CreateLabourJobInput = z.infer<typeof createLabourJobSchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type CreateProductOrderInput = z.infer<typeof createProductOrderSchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;

// --- Phase 3 Validators ---
export const createFarmSchema = z.object({
  name: z.string().trim().min(2).max(120),
  village: z.string().trim().min(2).max(120),
  district: z.string().trim().min(2).max(120),
  soilType: z.string().trim().min(2).max(80),
  irrigationSources: z.array(z.string().trim().min(1)).min(1),
  areaAcresFallback: z.coerce.number().min(0.1).max(10000).optional(),
  polygonCoords: z
    .array(z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]))
    .min(3)
    .max(50)
    .optional(),
});

export const createCropSeasonSchema = z.object({
  farmId: z.string().uuid(),
  cropName: z.string().trim().min(2).max(80),
  variety: z.string().trim().min(1).max(80),
  season: z.enum(['KHARIF', 'RABI', 'ZAID']),
  sowingDate: z.string().min(8),
  expectedHarvestDate: z.string().min(8),
  estimatedCostInr: z.coerce.number().min(0).max(50000000),
});

export const createExpenseSchema = z.object({
  cropSeasonId: z.string().uuid(),
  category: z.enum([
    'SEED',
    'FERTILIZER',
    'PESTICIDE',
    'LABOUR',
    'MACHINERY',
    'IRRIGATION',
    'HARVESTING',
    'TRANSPORT',
    'STORAGE',
    'PROCESSING',
  ]),
  amountInr: z.coerce.number().min(1).max(50000000),
  incurredOn: z.string().min(8),
  notes: z.string().trim().max(300).optional(),
});

export const createHarvestSchema = z.object({
  cropSeasonId: z.string().uuid(),
  yieldKg: z.coerce.number().min(1).max(10000000),
  saleRevenueInr: z.coerce.number().min(0).max(100000000),
  harvestedOn: z.string().min(8),
});

export const createSoilRequestSchema = z.object({
  farmId: z.string().uuid(),
  labId: z.string().uuid(),
});

export const submitSoilReportSchema = z.object({
  ph: z.coerce.number().min(3).max(10.5),
  nitrogenKgHa: z.coerce.number().min(0).max(2000),
  phosphorusKgHa: z.coerce.number().min(0).max(1000),
  potassiumKgHa: z.coerce.number().min(0).max(2000),
  organicCarbonPct: z.coerce.number().min(0).max(15),
});

export const createIrrigationLogSchema = z.object({
  farmId: z.string().uuid(),
  method: z.enum(['DRIP', 'SPRINKLER', 'CANAL', 'BOREWELL', 'RAINWATER_HARVEST']),
  durationMins: z.coerce.number().int().min(5).max(1440),
  waterVolumeLiters: z.coerce.number().int().min(10).max(10000000),
  soilMoisturePct: z.coerce.number().min(0).max(100).optional(),
});

export const createConsultationSchema = z.object({
  expertId: z.string().uuid(),
  mode: z.enum(['CHAT', 'VIDEO', 'FIELD_VISIT']),
  planTier: z.enum(['BASIC', 'STANDARD', 'PREMIUM']),
  scheduledAt: z.string().min(8),
  notes: z.string().trim().max(500).optional(),
});

export type CreateFarmInput = z.infer<typeof createFarmSchema>;
export type CreateCropSeasonInput = z.infer<typeof createCropSeasonSchema>;
export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type CreateHarvestInput = z.infer<typeof createHarvestSchema>;
export type CreateIrrigationLogInput = z.infer<typeof createIrrigationLogSchema>;
export type CreateConsultationInput = z.infer<typeof createConsultationSchema>;

// --- Phase 4 Validators ---
export const aiChatSchema = z.object({
  conversationId: z.string().uuid().optional(),
  locale: localeSchema.default('en'),
  crop: z.string().trim().max(80).optional(),
  question: z.string().trim().min(3).max(1500),
});

export const diseaseTriageSchema = z.object({
  cropName: z.string().trim().min(2).max(80),
  symptomsNote: z.string().trim().max(400).optional(),
  imageBase64: z.string().min(20).max(8_000_000),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  imageName: z.string().trim().min(1).max(150),
});

export const createDroneServiceSchema = z.object({
  title: z.string().trim().min(4).max(140),
  dgcaLicenseNo: z.string().trim().min(5).max(60),
  serviceTypes: z.array(z.enum(['CROP_MONITORING', 'FIELD_MAPPING', 'PERMITTED_SPRAYING'])).min(1),
  ratePerAcreInr: z.coerce.number().min(100).max(50000),
  district: z.string().trim().min(2).max(120),
});

export const bookDroneSchema = z.object({
  droneServiceId: z.string().uuid(),
  farmId: z.string().uuid(),
  serviceType: z.enum(['CROP_MONITORING', 'FIELD_MAPPING', 'PERMITTED_SPRAYING']),
  acres: z.coerce.number().min(0.5).max(1000),
  scheduledDate: z.string().min(8),
});

export const createIotSensorSchema = z.object({
  farmId: z.string().uuid(),
  deviceCode: z.string().trim().min(3).max(40),
  sensorType: z.enum(['SOIL_MOISTURE', 'TEMPERATURE', 'HUMIDITY', 'WATER_LEVEL']),
  label: z.string().trim().min(2).max(100),
  alertThreshold: z.coerce.number().optional(),
});

export const ingestTelemetrySchema = z.object({
  value: z.coerce.number().min(-50).max(100000),
});

export type AiChatInput = z.infer<typeof aiChatSchema>;
export type DiseaseTriageInput = z.infer<typeof diseaseTriageSchema>;
export type CreateDroneServiceInput = z.infer<typeof createDroneServiceSchema>;
export type BookDroneInput = z.infer<typeof bookDroneSchema>;
export type CreateIotSensorInput = z.infer<typeof createIotSensorSchema>;

// --- Phase 5 Validators ---
export const createProduceListingSchema = z.object({
  cropName: z.string().trim().min(2).max(80),
  variety: z.string().trim().min(1).max(80),
  quantityKg: z.coerce.number().min(10).max(5000000),
  qualityGrade: z.enum(['GRADE_A', 'GRADE_B', 'GRADE_C']).default('GRADE_A'),
  expectedPricePerKgInr: z.coerce.number().min(1).max(50000),
  harvestDate: z.string().min(8),
  district: z.string().trim().min(2).max(120),
});

export const createBuyerBidSchema = z.object({
  bidPricePerKgInr: z.coerce.number().min(1).max(50000),
  quantityKg: z.coerce.number().min(10).max(5000000),
  note: z.string().trim().max(300).optional(),
});

export const createProcurementSchema = z.object({
  listingId: z.string().uuid(),
  agreedPricePerKgInr: z.coerce.number().min(1).max(50000),
  moisturePct: z.coerce.number().min(1).max(60),
  assignedGrade: z.enum(['GRADE_A', 'GRADE_B', 'GRADE_C']),
  channel: z.enum(['WHOLESALE', 'RETAIL', 'DIRECT_CONSUMER']).default('WHOLESALE'),
});

export const createProcessingOrderSchema = z.object({
  facilityId: z.string().uuid(),
  lotCode: z.string().trim().min(4).max(40),
  rawQuantityKg: z.coerce.number().min(50).max(1000000),
});

export const createStorageBookingSchema = z.object({
  warehouseId: z.string().uuid(),
  lotCode: z.string().trim().min(4).max(40),
  tons: z.coerce.number().min(0.5).max(5000),
  durationDays: z.coerce.number().int().min(1).max(365),
  requestTransport: z.boolean().default(false),
  pickupVillage: z.string().trim().max(120).optional(),
});

export type CreateProduceListingInput = z.infer<typeof createProduceListingSchema>;
export type CreateBuyerBidInput = z.infer<typeof createBuyerBidSchema>;
export type CreateProcurementInput = z.infer<typeof createProcurementSchema>;
export type CreateProcessingOrderInput = z.infer<typeof createProcessingOrderSchema>;
export type CreateStorageBookingInput = z.infer<typeof createStorageBookingSchema>;

// --- Phase 6 Validators ---
export const createAssistanceAppSchema = z.object({
  appType: z.enum(['INSURANCE_ASSIST', 'LOAN_REFERRAL', 'FARMER_ASSISTANCE_FUND']),
  title: z.string().trim().min(4).max(140),
  requestedAmountInr: z.coerce.number().min(0).max(5000000).default(0),
  reason: z.string().trim().min(10).max(600),
});

export const decideAssistanceSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
});

export const createCommunityPostSchema = z.object({
  category: z.enum(['QUESTION', 'EXPERIENCE', 'DISEASE_DISCUSSION', 'SUSTAINABLE_PRACTICE']),
  title: z.string().trim().min(4).max(160),
  body: z.string().trim().min(10).max(2000),
  villageGroup: z.string().trim().min(2).max(100).default('General Farmers'),
});

export const createCommunityCommentSchema = z.object({
  body: z.string().trim().min(2).max(1000),
});

export const createWasteRequestSchema = z.object({
  farmId: z.string().uuid().optional(),
  residueType: z.string().trim().min(2).max(100),
  estimatedTons: z.coerce.number().min(0.2).max(500),
  servicePreference: z.enum(['COMPOSTING', 'BIOFERTILIZER', 'BIOMASS_COLLECTION']),
  district: z.string().trim().min(2).max(120),
});

export const createEmergencySosSchema = z.object({
  emergencyType: z.enum([
    'CROP_DISEASE_OUTBREAK',
    'MACHINERY_BREAKDOWN',
    'PUMP_FAILURE',
    'EMERGENCY_LABOUR',
    'WEATHER_DAMAGE',
  ]),
  district: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(1000),
});

export type CreateAssistanceAppInput = z.infer<typeof createAssistanceAppSchema>;
export type CreateCommunityPostInput = z.infer<typeof createCommunityPostSchema>;
export type CreateWasteRequestInput = z.infer<typeof createWasteRequestSchema>;
export type CreateEmergencySosInput = z.infer<typeof createEmergencySosSchema>;

// --- Phase 7 Validators ---
export const createResearchTrialSchema = z.object({
  labName: z.string().trim().min(3).max(160),
  isCompanyOwned: z.boolean().default(false),
  trialCategory: z.enum([
    'SOIL_RESEARCH',
    'FERTILIZER_TEST',
    'SEED_TRIAL',
    'DISEASE_RESEARCH',
    'BIOFERTILIZER_DEV',
  ]),
  title: z.string().trim().min(4).max(180),
  targetCrop: z.string().trim().min(2).max(80),
  complianceNotes: z.string().trim().min(8).max(500),
  leadScientist: z.string().trim().min(2).max(120),
});

export const advanceResearchStageSchema = z.object({
  regulatoryStage: z.enum(['PROPOSED', 'FIELD_TRIAL', 'COMPLIANCE_REVIEW', 'APPROVED']),
});

export const createManufacturingLineSchema = z.object({
  facilityName: z.string().trim().min(4).max(160),
  sector: z.enum([
    'MACHINERY',
    'FERTILIZER',
    'DRONE_SENSORS',
    'PROCESSING_EQUIPMENT',
    'PACKAGING',
  ]),
  currentCapacity: z.string().trim().min(2).max(80),
  plannedOutputUnit: z.string().trim().min(2).max(60),
  readinessStage: z.enum(['BLUEPRINT', 'PILOT_TOOLING', 'CERTIFICATION', 'ACTIVE']).default('BLUEPRINT'),
});

export const createExportShipmentSchema = z.object({
  cropOrProduct: z.string().trim().min(3).max(140),
  destinationCountry: z.string().trim().min(2).max(80),
  hsCode: z.string().trim().min(4).max(20),
  quantityTons: z.coerce.number().min(0.5).max(10000),
  fobValueUsd: z.coerce.number().int().min(100).max(50000000),
  coldChainRequired: z.boolean().default(true),
  lotCode: z.string().trim().min(4).max(40),
});

export const advanceExportStageSchema = z.object({
  phytosanitaryStatus: z.enum([
    'PENDING_INSPECTION',
    'PHYTO_CERTIFIED',
    'CUSTOMS_CLEARED',
    'DISPATCHED',
  ]),
});

export const createFarmToHomeBoxSchema = z.object({
  productName: z.string().trim().min(3).max(140),
  farmerSource: z.string().trim().min(2).max(120),
  villageOrigin: z.string().trim().min(2).max(120),
  grade: z.enum(['GRADE_A', 'GRADE_B']).default('GRADE_A'),
  weightKg: z.coerce.number().min(0.5).max(50),
  priceInr: z.coerce.number().min(20).max(50000),
  coldChainRequired: z.boolean().default(true),
  lotCode: z.string().trim().min(4).max(40),
  stockQty: z.coerce.number().int().min(1).max(10000),
});

export const createDeliveryOrderSchema = z.object({
  boxId: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(25),
  deliveryAddress: z.string().trim().min(8).max(300),
  deliveryCity: z.string().trim().min(2).max(100),
});

export const advanceDeliveryStatusSchema = z.object({
  status: z.enum(['PACKING', 'COLD_CHAIN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED']),
});

export type CreateResearchTrialInput = z.infer<typeof createResearchTrialSchema>;
export type CreateManufacturingLineInput = z.infer<typeof createManufacturingLineSchema>;
export type CreateExportShipmentInput = z.infer<typeof createExportShipmentSchema>;
export type CreateFarmToHomeBoxInput = z.infer<typeof createFarmToHomeBoxSchema>;
export type CreateDeliveryOrderInput = z.infer<typeof createDeliveryOrderSchema>;




