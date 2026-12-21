export type Locale = 'en' | 'te' | 'hi';

export type UserStatus = 'ACTIVE' | 'SUSPENDED' | 'PENDING';

export type PortalType = 'FARMER' | 'PROVIDER' | 'ADMIN';

export type RoleCode =
  | 'FARMER'
  | 'PROVIDER'
  | 'ADMIN_OWNER'
  | 'ADMIN_MANAGER'
  | 'ADMIN_SUPPORT'
  | 'ADMIN_FINANCE'
  | 'ADMIN_AGRI_LEAD'
  | 'ADMIN_AUDITOR';

export type ProviderCategory =
  | 'MACHINERY_OWNER'
  | 'EQUIPMENT_OPERATOR'
  | 'AGRICULTURAL_LABOURER'
  | 'LANDOWNER'
  | 'AGRICULTURAL_EXPERT'
  | 'INPUT_SUPPLIER'
  | 'CROP_BUYER'
  | 'TRANSPORT_PROVIDER'
  | 'WAREHOUSE_OPERATOR'
  | 'PROCESSING_FACILITY'
  | 'SOIL_TESTING_LAB';

export type AdminStaffScope =
  | 'OWNER'
  | 'MANAGER'
  | 'SUPPORT'
  | 'FINANCE'
  | 'AGRI_LEAD'
  | 'AUDITOR';

export type KycStatus = 'UNSUBMITTED' | 'PENDING' | 'VERIFIED' | 'REJECTED';

export type KycDocType =
  | 'AADHAAR_MASKED'
  | 'PAN'
  | 'LAND_PASSBOOK'
  | 'LAB_NABL'
  | 'DGCA_RPC'
  | 'DRIVING_LICENSE'
  | 'GST';

export type NotificationChannel = 'IN_APP' | 'SMS' | 'EMAIL' | 'PUSH';

export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'EMERGENCY';

export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

// --- Phase 2 Enums ---
export type MachineryCategory =
  | 'TRACTOR'
  | 'ROTAVATOR'
  | 'CULTIVATOR'
  | 'PLOUGH'
  | 'SEED_DRILL'
  | 'TRANSPLANTER'
  | 'HARVESTER'
  | 'THRESHER'
  | 'SPRAYER'
  | 'AGRICULTURAL_DRONE'
  | 'WATER_PUMP'
  | 'IRRIGATION_EQUIPMENT'
  | 'OTHER';

export type RentalDurationUnit = 'HOURLY' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'SEASONAL';

export type BookingStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export type LandAgreementType = 'FIXED_RENT' | 'CROP_SHARING' | 'CONTRACT_FARMING';

export type LabourTaskType =
  | 'LAND_PREPARATION'
  | 'SOWING'
  | 'TRANSPLANTING'
  | 'WEEDING'
  | 'IRRIGATION'
  | 'SPRAYING'
  | 'HARVESTING'
  | 'SORTING_PACKAGING';

export type ProductCategory = 'SEED' | 'FERTILIZER' | 'PESTICIDE' | 'IRRIGATION' | 'TOOL';

export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface ApiMeta {
  requestId: string;
  pagination?: {
    cursor?: string | null;
    hasNext: boolean;
    limit: number;
    total?: number;
  };
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: ApiMeta;
}

export interface ApiErrorDetail {
  field?: string;
  issue: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
    requestId?: string;
  };
}

export interface AuthUserDto {
  id: string;
  phone: string | null;
  email: string | null;
  fullName: string;
  preferredLocale: Locale;
  avatarKey: string | null;
  status: UserStatus;
  roles: RoleCode[];
  permissions: string[];
  hasFarmerProfile: boolean;
  hasProviderProfile: boolean;
  hasAdminProfile: boolean;
}

export interface FarmerProfileDto {
  id: string;
  userId: string;
  village: string;
  mandal: string;
  district: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  totalLandAcres: string;
  farmingExperienceYrs: number;
  primaryCrops: string[];
  kycStatus: KycStatus;
  onboardingPct: number;
}

export interface ServiceProviderProfileDto {
  id: string;
  userId: string;
  businessName: string;
  providerTypes: ProviderCategory[];
  serviceRadiusKm: number;
  district: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  kycStatus: KycStatus;
  ratingAvg: string;
  ratingCount: number;
}

export interface KycDocumentDto {
  id: string;
  userId: string;
  docType: KycDocType;
  maskedNumber: string;
  s3ObjectKey: string;
  mimeType: string;
  status: KycStatus;
  rejectionReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
  user?: {
    id: string;
    fullName: string;
    phone: string | null;
    email: string | null;
  };
}

export interface NotificationDto {
  id: string;
  channel: NotificationChannel;
  category: string;
  title: string;
  body: string;
  actionUrl: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface SupportTicketDto {
  id: string;
  ticketCode: string;
  category: string;
  priority: TicketPriority;
  status: TicketStatus;
  subject: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogDto {
  id: string;
  actorId: string | null;
  actorRole: string | null;
  requestId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeState: Record<string, unknown> | null;
  afterState: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface MachineryListingDto {
  id: string;
  providerId: string;
  providerName: string;
  providerKycStatus: KycStatus;
  category: MachineryCategory;
  title: string;
  brandModel: string;
  horsepower: number | null;
  hourlyRatePaise: number;
  dailyRatePaise: number;
  weeklyRatePaise: number | null;
  monthlyRatePaise: number | null;
  seasonalRatePaise: number | null;
  operatorIncluded: boolean;
  deliveryFeePaise: number;
  district: string;
  state: string;
  conditionStatus: string;
  ratingAvg: string;
  ratingCount: number;
  distanceKm?: number | null;
}

export interface MachineryBookingDto {
  id: string;
  bookingCode: string;
  machineryId: string;
  machineryTitle: string;
  farmerName: string;
  durationUnit: RentalDurationUnit;
  quantityUnits: number;
  startDate: string;
  endDate: string;
  baseAmountPaise: number;
  deliverySharePaise: number;
  discountPaise: number;
  totalAmountPaise: number;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  groupClusterId: string | null;
  createdAt: string;
}

export interface LandListingDto {
  id: string;
  ownerId: string;
  ownerName: string;
  title: string;
  village: string;
  district: string;
  state: string;
  areaAcres: string;
  soilType: string;
  waterSource: string;
  agreementTypes: LandAgreementType[];
  annualRentPaise: number | null;
  cropSharePct: number | null;
  minLeaseMonths: number;
  isAvailable: boolean;
}

export interface LabourJobDto {
  id: string;
  farmerId: string;
  farmerName: string;
  title: string;
  taskType: LabourTaskType;
  durationUnit: RentalDurationUnit;
  wagePaise: number;
  workersNeeded: number;
  district: string;
  startDate: string;
  status: string;
  applicationsCount: number;
}

export interface AgriProductDto {
  id: string;
  supplierId: string;
  supplierName: string;
  category: ProductCategory;
  name: string;
  manufacturer: string;
  sku: string;
  unit: string;
  pricePaise: number;
  mrpPaise: number;
  deliveryFeePaise: number;
  stockQty: number;
  specs: Record<string, string>;
  ratingAvg: string;
  ratingCount: number;
}

export interface ProductQrVerificationDto {
  verified: boolean;
  qrCode: string;
  productName?: string;
  manufacturer?: string;
  supplierName?: string;
  batchNumber?: string;
  mfgDate?: string;
  expDate?: string;
  certificationRef?: string;
  verificationSource?: string;
  notice: string;
}

// --- Phase 3 Types ---
export type CropSeasonType = 'KHARIF' | 'RABI' | 'ZAID';

export type ExpenseCategory =
  | 'SEED'
  | 'FERTILIZER'
  | 'PESTICIDE'
  | 'LABOUR'
  | 'MACHINERY'
  | 'IRRIGATION'
  | 'HARVESTING'
  | 'TRANSPORT'
  | 'STORAGE'
  | 'PROCESSING';

export type ConsultationMode = 'CHAT' | 'VIDEO' | 'FIELD_VISIT';
export type ServicePlanTier = 'BASIC' | 'STANDARD' | 'PREMIUM';

export interface FarmDto {
  id: string;
  farmerId: string;
  name: string;
  village: string;
  district: string;
  soilType: string;
  irrigationSources: string[];
  calculatedAreaAcres: string;
  polygonCoords: Array<[number, number]>;
  centroidLat: number | null;
  centroidLng: number | null;
}

export interface CultivationActivityDto {
  id: string;
  cropSeasonId: string;
  activityType: string;
  title: string;
  scheduledDate: string;
  completedAt: string | null;
  notes: string | null;
}

export interface CropSeasonDto {
  id: string;
  farmId: string;
  farmName: string;
  cropName: string;
  variety: string;
  season: CropSeasonType;
  sowingDate: string;
  expectedHarvestDate: string;
  status: string;
  estimatedCostPaise: number;
  actualYieldKg: string | null;
  activities: CultivationActivityDto[];
}

export interface FarmPnlSummaryDto {
  cropSeasonId: string;
  cropName: string;
  totalExpensesPaise: number;
  totalRevenuePaise: number;
  netProfitPaise: number;
  expensesByCategory: Array<{ category: string; amountPaise: number }>;
}

export interface SoilReportDto {
  id: string;
  ph: string;
  nitrogenKgHa: string;
  phosphorusKgHa: string;
  potassiumKgHa: string;
  organicCarbonPct: string;
  recommendations: string[];
  testedAt: string;
}

export interface SoilTestRequestDto {
  id: string;
  sampleCode: string;
  farmName: string;
  labName: string;
  status: string;
  requestedAt: string;
  report: SoilReportDto | null;
}

export interface WeatherForecastDto {
  district: string;
  source: 'OPEN_METEO_LIVE' | 'CACHED_ADVISORY';
  temperatureC: number;
  humidityPct: number;
  rainfallMm: number;
  windKmph: number;
  advisory: string;
  dailyForecast: Array<{
    date: string;
    tempMaxC: number;
    tempMinC: number;
    rainMm: number;
  }>;
}

export interface ExpertProfileDto {
  id: string;
  fullName: string;
  specialization: string;
  experienceYrs: number;
  languages: string[];
  basicFeePaise: number;
  standardFeePaise: number;
  premiumFeePaise: number;
  ratingAvg: string;
}

export interface ConsultationDto {
  id: string;
  consultationCode: string;
  expertName: string;
  specialization: string;
  mode: ConsultationMode;
  planTier: ServicePlanTier;
  scheduledAt: string;
  status: string;
  feePaise: number;
  notes: string | null;
}

// --- Phase 4 Types (AI, Disease Triage, Drones & IoT) ---
export interface AiCitationDto {
  sourceName: string;
  title: string;
  crop: string;
  snippet: string;
}

export interface AiChatMessageDto {
  id: string;
  role: 'USER' | 'ASSISTANT';
  locale: Locale;
  textContent: string;
  citations: AiCitationDto[];
  confidence: number | null;
  escalateToExpert: boolean;
  providerUsed: string | null;
  createdAt: string;
}

export interface CropDiseaseReportDto {
  id: string;
  cropName: string;
  imageName: string;
  predictedConditions: Array<{ name: string; confidence: number }>;
  topConfidence: number;
  preventiveAdvice: string[];
  safetyDisclaimer: string;
  escalateRecommended: boolean;
  escalatedConsultationId: string | null;
  createdAt: string;
}

export interface DroneServiceDto {
  id: string;
  providerName: string;
  title: string;
  dgcaLicenseNo: string;
  serviceTypes: string[];
  ratePerAcrePaise: number;
  district: string;
  isVerified: boolean;
}

export type IotSensorType = 'SOIL_MOISTURE' | 'TEMPERATURE' | 'HUMIDITY' | 'WATER_LEVEL';

export interface IotTelemetryPointDto {
  id: string;
  value: number;
  unit: string;
  recordedAt: string;
}

export interface IotSensorDeviceDto {
  id: string;
  deviceCode: string;
  farmId: string;
  farmName: string;
  sensorType: IotSensorType;
  label: string;
  latestValue: number | null;
  unit: string;
  alertThreshold: number | null;
  isAlertActive: boolean;
  telemetry: IotTelemetryPointDto[];
}

// --- Phase 5 Types (Crop Marketplace, Procurement, Processing, Storage, Transport, Market Intel, Traceability) ---
export type ProduceQualityGrade = 'GRADE_A' | 'GRADE_B' | 'GRADE_C';
export type PriceDataType = 'HISTORICAL' | 'CURRENT' | 'FORECAST';

export interface ProduceListingDto {
  id: string;
  lotCode: string;
  farmerId: string;
  farmerName: string;
  cropName: string;
  variety: string;
  quantityKg: string;
  qualityGrade: ProduceQualityGrade;
  expectedPricePerKgPaise: number;
  harvestDate: string;
  district: string;
  status: string;
  bidsCount: number;
}

export interface BuyerBidDto {
  id: string;
  listingId: string;
  listingCrop: string;
  lotCode: string;
  buyerName: string;
  bidPricePerKgPaise: number;
  quantityKg: string;
  note: string | null;
  status: string;
  createdAt: string;
}

export interface ProcurementOrderDto {
  id: string;
  procurementCode: string;
  lotCode: string;
  cropName: string;
  farmerName: string;
  quantityKg: string;
  agreedPricePerKgPaise: number;
  totalPaise: number;
  stage: string;
  channel: string;
  moisturePct: string | null;
  assignedGrade: string | null;
}

export interface ProcessingFacilityDto {
  id: string;
  name: string;
  inputCrop: string;
  outputProduct: string;
  isCompanyOwned: boolean;
  district: string;
  ratePerQuintalPaise: number;
  conversionYieldPct: number;
}

export interface WarehouseDto {
  id: string;
  name: string;
  storageType: 'DRY_WAREHOUSE' | 'COLD_STORAGE';
  district: string;
  totalCapacityTons: string;
  availableTons: string;
  ratePerTonDayPaise: number;
  targetTempC: number | null;
  targetHumidityPct: number | null;
}

export interface MarketPriceDto {
  id: string;
  cropName: string;
  mandiName: string;
  district: string;
  priceType: PriceDataType;
  minPaisePerQuintal: number;
  modalPaisePerQuintal: number;
  maxPaisePerQuintal: number;
  demandLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  recordedDate: string;
}

export interface TraceabilityEventDto {
  id: string;
  lotCode: string;
  stage: string;
  actorName: string;
  location: string;
  summary: string;
  eventHash: string;
  createdAt: string;
}

// --- Phase 6 Types (Schemes, Insurance/Finance, Village Meetings, Community, Learning, Waste, Emergency) ---
export interface GovernmentSchemeDto {
  id: string;
  title: string;
  authority: string;
  state: string;
  category: string;
  description: string;
  eligibility: string;
  requiredDocs: string[];
  deadline: string | null;
  officialUrl: string;
}

export interface FinancialPartnerOfferDto {
  id: string;
  offerType: 'INSURANCE' | 'LOAN';
  title: string;
  institutionName: string;
  regulatorTag: string;
  eligibility: string;
  coverageOrLimit: string;
  officialUrl: string;
  disclaimer: string;
}

export interface AssistanceApplicationDto {
  id: string;
  applicationCode: string;
  appType: 'INSURANCE_ASSIST' | 'LOAN_REFERRAL' | 'FARMER_ASSISTANCE_FUND';
  applicantName: string;
  title: string;
  requestedAmountPaise: number;
  reason: string;
  status: string;
  createdAt: string;
}

export interface VillageMeetingDto {
  id: string;
  title: string;
  village: string;
  district: string;
  meetingDate: string;
  villageRepName: string;
  agenda: string;
  registrationsCount: number;
  isRegistered: boolean;
}

export interface CommunityPostDto {
  id: string;
  authorName: string;
  category: string;
  title: string;
  body: string;
  villageGroup: string;
  reportsCount: number;
  isHidden: boolean;
  commentsCount: number;
  createdAt: string;
}

export interface LearningResourceDto {
  id: string;
  title: string;
  category: string;
  locale: Locale;
  mediaType: 'VIDEO' | 'ARTICLE';
  durationLabel: string;
  summary: string;
  contentUrl: string;
}

export interface EmergencyRequestDto {
  id: string;
  sosCode: string;
  farmerName: string;
  emergencyType: string;
  district: string;
  description: string;
  status: string;
  createdAt: string;
}

// --- Phase 7 Types (R&D Labs, Manufacturing ERP, Farm-to-Home Delivery & Exports) ---
export interface ResearchTrialDto {
  id: string;
  trialCode: string;
  labName: string;
  isCompanyOwned: boolean;
  trialCategory: string;
  title: string;
  targetCrop: string;
  regulatoryStage: string;
  complianceNotes: string;
  leadScientist: string;
  createdAt: string;
}

export interface ManufacturingLineDto {
  id: string;
  lineCode: string;
  facilityName: string;
  sector: string;
  currentCapacity: string;
  plannedOutputUnit: string;
  readinessStage: string;
  batchCount: number;
  createdAt: string;
}

export interface ExportShipmentDto {
  id: string;
  exportCode: string;
  cropOrProduct: string;
  destinationCountry: string;
  hsCode: string;
  quantityTons: string;
  fobValueUsd: number;
  phytosanitaryStatus: string;
  coldChainRequired: boolean;
  lotCode: string;
  createdAt: string;
}

export interface FarmToHomeBoxDto {
  id: string;
  skuCode: string;
  productName: string;
  farmerSource: string;
  villageOrigin: string;
  grade: string;
  weightKg: string;
  pricePaise: number;
  coldChainRequired: boolean;
  lotCode: string;
  stockQty: number;
}

export interface ConsumerDeliveryOrderDto {
  id: string;
  orderCode: string;
  boxId: string;
  productName: string;
  lotCode: string;
  quantity: number;
  totalPaise: number;
  deliveryAddress: string;
  deliveryCity: string;
  coldChainTempC: number | null;
  status: string;
  createdAt: string;
}




