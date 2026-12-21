-- CreateEnum
CREATE TYPE "MachineryCategory" AS ENUM ('TRACTOR', 'ROTAVATOR', 'CULTIVATOR', 'PLOUGH', 'SEED_DRILL', 'TRANSPLANTER', 'HARVESTER', 'THRESHER', 'SPRAYER', 'AGRICULTURAL_DRONE', 'WATER_PUMP', 'IRRIGATION_EQUIPMENT', 'OTHER');

-- CreateEnum
CREATE TYPE "RentalDurationUnit" AS ENUM ('HOURLY', 'DAILY', 'WEEKLY', 'MONTHLY', 'SEASONAL');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "LandAgreementType" AS ENUM ('FIXED_RENT', 'CROP_SHARING', 'CONTRACT_FARMING');

-- CreateEnum
CREATE TYPE "LabourTaskType" AS ENUM ('LAND_PREPARATION', 'SOWING', 'TRANSPLANTING', 'WEEDING', 'IRRIGATION', 'SPRAYING', 'HARVESTING', 'SORTING_PACKAGING');

-- CreateEnum
CREATE TYPE "ProductCategory" AS ENUM ('SEED', 'FERTILIZER', 'PESTICIDE', 'IRRIGATION', 'TOOL');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'REFUNDED');

-- CreateTable
CREATE TABLE "machinery_listings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "provider_id" UUID NOT NULL,
    "category" "MachineryCategory" NOT NULL,
    "title" VARCHAR(140) NOT NULL,
    "brand_model" VARCHAR(120) NOT NULL,
    "horsepower" INTEGER,
    "hourly_rate_paise" INTEGER NOT NULL,
    "daily_rate_paise" INTEGER NOT NULL,
    "weekly_rate_paise" INTEGER,
    "monthly_rate_paise" INTEGER,
    "seasonal_rate_paise" INTEGER,
    "operator_included" BOOLEAN NOT NULL DEFAULT true,
    "delivery_fee_paise" INTEGER NOT NULL DEFAULT 0,
    "district" VARCHAR(120) NOT NULL,
    "state" VARCHAR(80) NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "base_location" geography(Point, 4326),
    "condition_status" VARCHAR(32) NOT NULL DEFAULT 'GOOD',
    "rating_avg" DECIMAL(3,2) NOT NULL DEFAULT 0,
    "rating_count" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "machinery_listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "machinery_maintenance_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "machinery_id" UUID NOT NULL,
    "service_date" TIMESTAMPTZ NOT NULL,
    "maintenance_type" VARCHAR(80) NOT NULL,
    "description" VARCHAR(500) NOT NULL,
    "cost_paise" INTEGER NOT NULL,
    "technician_name" VARCHAR(100) NOT NULL,
    "next_due_date" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "machinery_maintenance_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "group_booking_clusters" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "machinery_id" UUID NOT NULL,
    "lead_farmer_id" UUID NOT NULL,
    "district" VARCHAR(120) NOT NULL,
    "target_date" TIMESTAMPTZ NOT NULL,
    "total_delivery_paise" INTEGER NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "group_booking_clusters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "machinery_bookings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "booking_code" VARCHAR(32) NOT NULL,
    "machinery_id" UUID NOT NULL,
    "farmer_id" UUID NOT NULL,
    "group_cluster_id" UUID,
    "duration_unit" "RentalDurationUnit" NOT NULL,
    "quantity_units" INTEGER NOT NULL,
    "start_date" TIMESTAMPTZ NOT NULL,
    "end_date" TIMESTAMPTZ NOT NULL,
    "base_amount_paise" INTEGER NOT NULL,
    "delivery_share_paise" INTEGER NOT NULL,
    "discount_paise" INTEGER NOT NULL DEFAULT 0,
    "total_amount_paise" INTEGER NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'PENDING',
    "payment_status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "notes" VARCHAR(500),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "machinery_bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "land_listings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "village" VARCHAR(120) NOT NULL,
    "district" VARCHAR(120) NOT NULL,
    "state" VARCHAR(80) NOT NULL,
    "area_acres" DECIMAL(10,2) NOT NULL,
    "soil_type" VARCHAR(80) NOT NULL,
    "water_source" VARCHAR(100) NOT NULL,
    "agreement_types" "LandAgreementType"[],
    "annual_rent_paise" INTEGER,
    "crop_share_pct" INTEGER,
    "min_lease_months" INTEGER NOT NULL DEFAULT 12,
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "land_listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "land_agreements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "agreement_code" VARCHAR(32) NOT NULL,
    "land_id" UUID NOT NULL,
    "farmer_id" UUID NOT NULL,
    "agreement_type" "LandAgreementType" NOT NULL,
    "lease_months" INTEGER NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'REQUESTED',
    "compliance_notes" VARCHAR(300) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "land_agreements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "labour_jobs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "farmer_id" UUID NOT NULL,
    "title" VARCHAR(140) NOT NULL,
    "task_type" "LabourTaskType" NOT NULL,
    "duration_unit" "RentalDurationUnit" NOT NULL,
    "wage_paise" INTEGER NOT NULL,
    "workers_needed" INTEGER NOT NULL,
    "district" VARCHAR(120) NOT NULL,
    "start_date" TIMESTAMPTZ NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "labour_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "labour_applications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "job_id" UUID NOT NULL,
    "worker_id" UUID NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'APPLIED',
    "note" VARCHAR(300),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "labour_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agri_products" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "supplier_id" UUID NOT NULL,
    "category" "ProductCategory" NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "manufacturer" VARCHAR(120) NOT NULL,
    "sku" VARCHAR(60) NOT NULL,
    "unit" VARCHAR(40) NOT NULL,
    "price_paise" INTEGER NOT NULL,
    "mrp_paise" INTEGER NOT NULL,
    "delivery_fee_paise" INTEGER NOT NULL DEFAULT 0,
    "stock_qty" INTEGER NOT NULL DEFAULT 0,
    "specs" JSONB NOT NULL DEFAULT '{}',
    "rating_avg" DECIMAL(3,2) NOT NULL DEFAULT 0,
    "rating_count" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agri_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_batches" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "product_id" UUID NOT NULL,
    "batch_number" VARCHAR(64) NOT NULL,
    "qr_code_hash" VARCHAR(120) NOT NULL,
    "mfg_date" DATE NOT NULL,
    "exp_date" DATE NOT NULL,
    "certification_ref" VARCHAR(120) NOT NULL,
    "verification_source" VARCHAR(120) NOT NULL,
    "is_verified" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "product_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "order_code" VARCHAR(32) NOT NULL,
    "buyer_id" UUID NOT NULL,
    "subtotal_paise" INTEGER NOT NULL,
    "delivery_paise" INTEGER NOT NULL,
    "discount_paise" INTEGER NOT NULL DEFAULT 0,
    "total_paise" INTEGER NOT NULL,
    "delivery_address" VARCHAR(300) NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'PLACED',
    "payment_status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "order_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price_paise" INTEGER NOT NULL,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership_plans" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "annual_fee_paise" INTEGER NOT NULL,
    "machinery_discount_pct" INTEGER NOT NULL,
    "input_discount_pct" INTEGER NOT NULL,
    "description" VARCHAR(300) NOT NULL,

    CONSTRAINT "membership_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_subscriptions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
    "expires_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "reference_type" VARCHAR(32) NOT NULL,
    "reference_id" UUID NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "gateway_provider" VARCHAR(32) NOT NULL DEFAULT 'DEV_SIMULATOR',
    "gateway_ref" VARCHAR(120),
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "author_id" UUID NOT NULL,
    "target_type" VARCHAR(32) NOT NULL,
    "target_id" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" VARCHAR(500) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "machinery_listings_category_district_is_active_idx" ON "machinery_listings"("category", "district", "is_active");

-- CreateIndex
CREATE INDEX "machinery_maintenance_logs_machinery_id_service_date_idx" ON "machinery_maintenance_logs"("machinery_id", "service_date" DESC);

-- CreateIndex
CREATE INDEX "group_booking_clusters_machinery_id_status_idx" ON "group_booking_clusters"("machinery_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "machinery_bookings_booking_code_key" ON "machinery_bookings"("booking_code");

-- CreateIndex
CREATE INDEX "machinery_bookings_farmer_id_status_idx" ON "machinery_bookings"("farmer_id", "status");

-- CreateIndex
CREATE INDEX "machinery_bookings_machinery_id_status_idx" ON "machinery_bookings"("machinery_id", "status");

-- CreateIndex
CREATE INDEX "land_listings_district_is_available_idx" ON "land_listings"("district", "is_available");

-- CreateIndex
CREATE UNIQUE INDEX "land_agreements_agreement_code_key" ON "land_agreements"("agreement_code");

-- CreateIndex
CREATE INDEX "labour_jobs_district_status_idx" ON "labour_jobs"("district", "status");

-- CreateIndex
CREATE UNIQUE INDEX "labour_applications_job_id_worker_id_key" ON "labour_applications"("job_id", "worker_id");

-- CreateIndex
CREATE INDEX "agri_products_category_is_active_idx" ON "agri_products"("category", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "product_batches_qr_code_hash_key" ON "product_batches"("qr_code_hash");

-- CreateIndex
CREATE UNIQUE INDEX "orders_order_code_key" ON "orders"("order_code");

-- CreateIndex
CREATE INDEX "orders_buyer_id_created_at_idx" ON "orders"("buyer_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "membership_plans_code_key" ON "membership_plans"("code");

-- CreateIndex
CREATE INDEX "user_subscriptions_user_id_status_idx" ON "user_subscriptions"("user_id", "status");

-- CreateIndex
CREATE INDEX "payments_reference_type_reference_id_idx" ON "payments"("reference_type", "reference_id");

-- CreateIndex
CREATE INDEX "reviews_target_type_target_id_idx" ON "reviews"("target_type", "target_id");

-- AddForeignKey
ALTER TABLE "machinery_listings" ADD CONSTRAINT "machinery_listings_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "service_provider_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "machinery_maintenance_logs" ADD CONSTRAINT "machinery_maintenance_logs_machinery_id_fkey" FOREIGN KEY ("machinery_id") REFERENCES "machinery_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_booking_clusters" ADD CONSTRAINT "group_booking_clusters_machinery_id_fkey" FOREIGN KEY ("machinery_id") REFERENCES "machinery_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_booking_clusters" ADD CONSTRAINT "group_booking_clusters_lead_farmer_id_fkey" FOREIGN KEY ("lead_farmer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "machinery_bookings" ADD CONSTRAINT "machinery_bookings_machinery_id_fkey" FOREIGN KEY ("machinery_id") REFERENCES "machinery_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "machinery_bookings" ADD CONSTRAINT "machinery_bookings_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "machinery_bookings" ADD CONSTRAINT "machinery_bookings_group_cluster_id_fkey" FOREIGN KEY ("group_cluster_id") REFERENCES "group_booking_clusters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "land_listings" ADD CONSTRAINT "land_listings_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "service_provider_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "land_agreements" ADD CONSTRAINT "land_agreements_land_id_fkey" FOREIGN KEY ("land_id") REFERENCES "land_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "land_agreements" ADD CONSTRAINT "land_agreements_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "labour_jobs" ADD CONSTRAINT "labour_jobs_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "labour_applications" ADD CONSTRAINT "labour_applications_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "labour_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "labour_applications" ADD CONSTRAINT "labour_applications_worker_id_fkey" FOREIGN KEY ("worker_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agri_products" ADD CONSTRAINT "agri_products_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "service_provider_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_batches" ADD CONSTRAINT "product_batches_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "agri_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_buyer_id_fkey" FOREIGN KEY ("buyer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "agri_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_subscriptions" ADD CONSTRAINT "user_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_subscriptions" ADD CONSTRAINT "user_subscriptions_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "membership_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
