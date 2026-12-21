-- CreateEnum
CREATE TYPE "CropSeasonType" AS ENUM ('KHARIF', 'RABI', 'ZAID');

-- CreateEnum
CREATE TYPE "ExpenseCategory" AS ENUM ('SEED', 'FERTILIZER', 'PESTICIDE', 'LABOUR', 'MACHINERY', 'IRRIGATION', 'HARVESTING', 'TRANSPORT', 'STORAGE', 'PROCESSING');

-- CreateEnum
CREATE TYPE "ConsultationMode" AS ENUM ('CHAT', 'VIDEO', 'FIELD_VISIT');

-- CreateEnum
CREATE TYPE "ServicePlanTier" AS ENUM ('BASIC', 'STANDARD', 'PREMIUM');

-- CreateTable
CREATE TABLE "farms" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "farmer_id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "village" VARCHAR(120) NOT NULL,
    "district" VARCHAR(120) NOT NULL,
    "soil_type" VARCHAR(80) NOT NULL,
    "irrigation_sources" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "polygon_coords" JSONB NOT NULL DEFAULT '[]',
    "boundary" geography(Polygon, 4326),
    "centroid" geography(Point, 4326),
    "centroid_lat" DOUBLE PRECISION,
    "centroid_lng" DOUBLE PRECISION,
    "calculated_area_acres" DECIMAL(10,2) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "farms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crop_seasons" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "farm_id" UUID NOT NULL,
    "crop_name" VARCHAR(80) NOT NULL,
    "variety" VARCHAR(80) NOT NULL,
    "season" "CropSeasonType" NOT NULL,
    "sowing_date" DATE NOT NULL,
    "expected_harvest_date" DATE NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
    "estimated_cost_paise" INTEGER NOT NULL DEFAULT 0,
    "actual_yield_kg" DECIMAL(12,2),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crop_seasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cultivation_activities" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "crop_season_id" UUID NOT NULL,
    "activity_type" VARCHAR(50) NOT NULL,
    "title" VARCHAR(140) NOT NULL,
    "scheduled_date" DATE NOT NULL,
    "completed_at" TIMESTAMPTZ,
    "notes" VARCHAR(300),

    CONSTRAINT "cultivation_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farm_expenses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "crop_season_id" UUID NOT NULL,
    "category" "ExpenseCategory" NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "incurred_on" DATE NOT NULL,
    "notes" VARCHAR(300),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "farm_expenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "harvest_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "crop_season_id" UUID NOT NULL,
    "yield_kg" DECIMAL(12,2) NOT NULL,
    "sale_revenue_paise" INTEGER NOT NULL,
    "harvested_on" DATE NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "harvest_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "soil_labs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(150) NOT NULL,
    "accreditation_no" VARCHAR(64) NOT NULL,
    "district" VARCHAR(120) NOT NULL,
    "state" VARCHAR(80) NOT NULL,
    "is_company_owned" BOOLEAN NOT NULL DEFAULT false,
    "fee_paise" INTEGER NOT NULL DEFAULT 35000,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "soil_labs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "soil_test_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sample_code" VARCHAR(32) NOT NULL,
    "farmer_id" UUID NOT NULL,
    "farm_id" UUID NOT NULL,
    "lab_id" UUID NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'REQUESTED',
    "requested_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "soil_test_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "soil_reports" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "request_id" UUID NOT NULL,
    "ph" DECIMAL(4,2) NOT NULL,
    "nitrogen_kg_ha" DECIMAL(7,2) NOT NULL,
    "phosphorus_kg_ha" DECIMAL(7,2) NOT NULL,
    "potassium_kg_ha" DECIMAL(7,2) NOT NULL,
    "organic_carbon_pct" DECIMAL(4,2) NOT NULL,
    "recommendations" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "tested_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "soil_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "irrigation_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "farm_id" UUID NOT NULL,
    "method" VARCHAR(40) NOT NULL,
    "duration_mins" INTEGER NOT NULL,
    "water_volume_liters" INTEGER NOT NULL,
    "soil_moisture_pct" DOUBLE PRECISION,
    "recorded_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "irrigation_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expert_profiles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "specialization" VARCHAR(120) NOT NULL,
    "experience_yrs" INTEGER NOT NULL,
    "languages" TEXT[] DEFAULT ARRAY['en', 'te']::TEXT[],
    "basic_fee_paise" INTEGER NOT NULL DEFAULT 19900,
    "standard_fee_paise" INTEGER NOT NULL DEFAULT 49900,
    "premium_fee_paise" INTEGER NOT NULL DEFAULT 99900,
    "rating_avg" DECIMAL(3,2) NOT NULL DEFAULT 4.8,

    CONSTRAINT "expert_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consultations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "consultation_code" VARCHAR(32) NOT NULL,
    "farmer_id" UUID NOT NULL,
    "expert_id" UUID NOT NULL,
    "mode" "ConsultationMode" NOT NULL,
    "plan_tier" "ServicePlanTier" NOT NULL,
    "scheduled_at" TIMESTAMPTZ NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED',
    "fee_paise" INTEGER NOT NULL,
    "notes" VARCHAR(500),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consultations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "farms_farmer_id_district_idx" ON "farms"("farmer_id", "district");

-- CreateIndex
CREATE INDEX "crop_seasons_farm_id_season_idx" ON "crop_seasons"("farm_id", "season");

-- CreateIndex
CREATE INDEX "cultivation_activities_crop_season_id_scheduled_date_idx" ON "cultivation_activities"("crop_season_id", "scheduled_date");

-- CreateIndex
CREATE INDEX "farm_expenses_crop_season_id_category_idx" ON "farm_expenses"("crop_season_id", "category");

-- CreateIndex
CREATE UNIQUE INDEX "soil_labs_accreditation_no_key" ON "soil_labs"("accreditation_no");

-- CreateIndex
CREATE UNIQUE INDEX "soil_test_requests_sample_code_key" ON "soil_test_requests"("sample_code");

-- CreateIndex
CREATE INDEX "soil_test_requests_farmer_id_status_idx" ON "soil_test_requests"("farmer_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "soil_reports_request_id_key" ON "soil_reports"("request_id");

-- CreateIndex
CREATE INDEX "irrigation_records_farm_id_recorded_at_idx" ON "irrigation_records"("farm_id", "recorded_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "expert_profiles_user_id_key" ON "expert_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "consultations_consultation_code_key" ON "consultations"("consultation_code");

-- CreateIndex
CREATE INDEX "consultations_farmer_id_scheduled_at_idx" ON "consultations"("farmer_id", "scheduled_at" DESC);

-- AddForeignKey
ALTER TABLE "farms" ADD CONSTRAINT "farms_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crop_seasons" ADD CONSTRAINT "crop_seasons_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cultivation_activities" ADD CONSTRAINT "cultivation_activities_crop_season_id_fkey" FOREIGN KEY ("crop_season_id") REFERENCES "crop_seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_expenses" ADD CONSTRAINT "farm_expenses_crop_season_id_fkey" FOREIGN KEY ("crop_season_id") REFERENCES "crop_seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "harvest_records" ADD CONSTRAINT "harvest_records_crop_season_id_fkey" FOREIGN KEY ("crop_season_id") REFERENCES "crop_seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "soil_test_requests" ADD CONSTRAINT "soil_test_requests_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "soil_test_requests" ADD CONSTRAINT "soil_test_requests_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "soil_test_requests" ADD CONSTRAINT "soil_test_requests_lab_id_fkey" FOREIGN KEY ("lab_id") REFERENCES "soil_labs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "soil_reports" ADD CONSTRAINT "soil_reports_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "soil_test_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "irrigation_records" ADD CONSTRAINT "irrigation_records_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expert_profiles" ADD CONSTRAINT "expert_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consultations" ADD CONSTRAINT "consultations_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consultations" ADD CONSTRAINT "consultations_expert_id_fkey" FOREIGN KEY ("expert_id") REFERENCES "expert_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
