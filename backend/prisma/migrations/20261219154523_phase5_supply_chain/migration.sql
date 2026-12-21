-- CreateEnum
CREATE TYPE "ProduceQualityGrade" AS ENUM ('GRADE_A', 'GRADE_B', 'GRADE_C');

-- CreateEnum
CREATE TYPE "StorageType" AS ENUM ('DRY_WAREHOUSE', 'COLD_STORAGE');

-- CreateEnum
CREATE TYPE "PriceDataType" AS ENUM ('HISTORICAL', 'CURRENT', 'FORECAST');

-- CreateTable
CREATE TABLE "produce_listings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "lot_code" VARCHAR(40) NOT NULL,
    "farmer_id" UUID NOT NULL,
    "crop_name" VARCHAR(80) NOT NULL,
    "variety" VARCHAR(80) NOT NULL,
    "quantity_kg" DECIMAL(12,2) NOT NULL,
    "quality_grade" "ProduceQualityGrade" NOT NULL DEFAULT 'GRADE_A',
    "expected_price_per_kg_paise" INTEGER NOT NULL,
    "harvest_date" DATE NOT NULL,
    "district" VARCHAR(120) NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "produce_listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "buyer_bids" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "listing_id" UUID NOT NULL,
    "buyer_id" UUID NOT NULL,
    "bid_price_per_kg_paise" INTEGER NOT NULL,
    "quantity_kg" DECIMAL(12,2) NOT NULL,
    "note" VARCHAR(300),
    "status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "buyer_bids_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "procurement_orders" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "procurement_code" VARCHAR(32) NOT NULL,
    "listing_id" UUID NOT NULL,
    "agreed_price_per_kg_paise" INTEGER NOT NULL,
    "total_paise" INTEGER NOT NULL,
    "moisture_pct" DECIMAL(5,2),
    "assigned_grade" VARCHAR(24),
    "stage" VARCHAR(32) NOT NULL DEFAULT 'INSPECTED',
    "channel" VARCHAR(32) NOT NULL DEFAULT 'WHOLESALE',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "procurement_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "processing_facilities" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(150) NOT NULL,
    "input_crop" VARCHAR(80) NOT NULL,
    "output_product" VARCHAR(80) NOT NULL,
    "is_company_owned" BOOLEAN NOT NULL DEFAULT false,
    "district" VARCHAR(120) NOT NULL,
    "rate_per_quintal_paise" INTEGER NOT NULL,
    "conversion_yield_pct" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "processing_facilities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "processing_orders" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "order_code" VARCHAR(32) NOT NULL,
    "facility_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "lot_code" VARCHAR(40) NOT NULL,
    "raw_quantity_kg" DECIMAL(12,2) NOT NULL,
    "est_output_kg" DECIMAL(12,2) NOT NULL,
    "fee_paise" INTEGER NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "processing_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warehouses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(150) NOT NULL,
    "storage_type" "StorageType" NOT NULL,
    "district" VARCHAR(120) NOT NULL,
    "total_capacity_tons" DECIMAL(10,2) NOT NULL,
    "available_tons" DECIMAL(10,2) NOT NULL,
    "rate_per_ton_day_paise" INTEGER NOT NULL,
    "target_temp_c" DOUBLE PRECISION,
    "target_humidity_pct" DOUBLE PRECISION,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "warehouses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "storage_bookings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "booking_code" VARCHAR(32) NOT NULL,
    "warehouse_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "lot_code" VARCHAR(40) NOT NULL,
    "tons" DECIMAL(8,2) NOT NULL,
    "duration_days" INTEGER NOT NULL,
    "total_paise" INTEGER NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'STORED',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "storage_bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transport_shipments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "shipment_code" VARCHAR(32) NOT NULL,
    "user_id" UUID NOT NULL,
    "lot_code" VARCHAR(40) NOT NULL,
    "pickup_village" VARCHAR(120) NOT NULL,
    "drop_location" VARCHAR(150) NOT NULL,
    "vehicle_type" VARCHAR(60) NOT NULL,
    "freight_paise" INTEGER NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_shipments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "market_prices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "crop_name" VARCHAR(80) NOT NULL,
    "mandi_name" VARCHAR(120) NOT NULL,
    "district" VARCHAR(120) NOT NULL,
    "price_type" "PriceDataType" NOT NULL,
    "min_paise_per_quintal" INTEGER NOT NULL,
    "modal_paise_per_quintal" INTEGER NOT NULL,
    "max_paise_per_quintal" INTEGER NOT NULL,
    "demand_level" VARCHAR(16) NOT NULL,
    "recorded_date" DATE NOT NULL,

    CONSTRAINT "market_prices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "traceability_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "lot_code" VARCHAR(40) NOT NULL,
    "stage" VARCHAR(40) NOT NULL,
    "actor_name" VARCHAR(120) NOT NULL,
    "location" VARCHAR(120) NOT NULL,
    "summary" VARCHAR(300) NOT NULL,
    "prev_hash" VARCHAR(128) NOT NULL,
    "event_hash" VARCHAR(128) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "traceability_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "produce_listings_lot_code_key" ON "produce_listings"("lot_code");

-- CreateIndex
CREATE INDEX "produce_listings_crop_name_district_status_idx" ON "produce_listings"("crop_name", "district", "status");

-- CreateIndex
CREATE INDEX "buyer_bids_listing_id_status_idx" ON "buyer_bids"("listing_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "procurement_orders_procurement_code_key" ON "procurement_orders"("procurement_code");

-- CreateIndex
CREATE UNIQUE INDEX "processing_orders_order_code_key" ON "processing_orders"("order_code");

-- CreateIndex
CREATE UNIQUE INDEX "storage_bookings_booking_code_key" ON "storage_bookings"("booking_code");

-- CreateIndex
CREATE UNIQUE INDEX "transport_shipments_shipment_code_key" ON "transport_shipments"("shipment_code");

-- CreateIndex
CREATE INDEX "market_prices_crop_name_price_type_idx" ON "market_prices"("crop_name", "price_type");

-- CreateIndex
CREATE INDEX "traceability_events_lot_code_created_at_idx" ON "traceability_events"("lot_code", "created_at");

-- AddForeignKey
ALTER TABLE "produce_listings" ADD CONSTRAINT "produce_listings_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "buyer_bids" ADD CONSTRAINT "buyer_bids_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "produce_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "buyer_bids" ADD CONSTRAINT "buyer_bids_buyer_id_fkey" FOREIGN KEY ("buyer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procurement_orders" ADD CONSTRAINT "procurement_orders_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "produce_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "processing_orders" ADD CONSTRAINT "processing_orders_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "processing_facilities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "processing_orders" ADD CONSTRAINT "processing_orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "storage_bookings" ADD CONSTRAINT "storage_bookings_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "storage_bookings" ADD CONSTRAINT "storage_bookings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_shipments" ADD CONSTRAINT "transport_shipments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
