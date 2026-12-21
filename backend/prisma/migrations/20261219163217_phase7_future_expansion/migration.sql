-- CreateTable
CREATE TABLE "research_trials" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "trial_code" VARCHAR(32) NOT NULL,
    "lab_name" VARCHAR(160) NOT NULL,
    "is_company_owned" BOOLEAN NOT NULL DEFAULT false,
    "trial_category" VARCHAR(40) NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "target_crop" VARCHAR(80) NOT NULL,
    "regulatory_stage" VARCHAR(32) NOT NULL DEFAULT 'PROPOSED',
    "compliance_notes" VARCHAR(500) NOT NULL,
    "lead_scientist" VARCHAR(120) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "research_trials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "manufacturing_lines" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "line_code" VARCHAR(32) NOT NULL,
    "facility_name" VARCHAR(160) NOT NULL,
    "sector" VARCHAR(40) NOT NULL,
    "current_capacity" VARCHAR(80) NOT NULL,
    "planned_output_unit" VARCHAR(60) NOT NULL,
    "readiness_stage" VARCHAR(32) NOT NULL DEFAULT 'BLUEPRINT',
    "batch_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "manufacturing_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "export_shipments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "export_code" VARCHAR(32) NOT NULL,
    "crop_or_product" VARCHAR(140) NOT NULL,
    "destination_country" VARCHAR(80) NOT NULL,
    "hs_code" VARCHAR(20) NOT NULL,
    "quantity_tons" DECIMAL(10,2) NOT NULL,
    "fob_value_usd" INTEGER NOT NULL,
    "phytosanitary_status" VARCHAR(32) NOT NULL DEFAULT 'PENDING_INSPECTION',
    "cold_chain_required" BOOLEAN NOT NULL DEFAULT true,
    "lot_code" VARCHAR(40) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "export_shipments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farm_to_home_boxes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sku_code" VARCHAR(32) NOT NULL,
    "product_name" VARCHAR(140) NOT NULL,
    "farmer_source" VARCHAR(120) NOT NULL,
    "village_origin" VARCHAR(120) NOT NULL,
    "grade" VARCHAR(16) NOT NULL DEFAULT 'GRADE_A',
    "weight_kg" DECIMAL(6,2) NOT NULL,
    "price_paise" INTEGER NOT NULL,
    "cold_chain_required" BOOLEAN NOT NULL DEFAULT true,
    "lot_code" VARCHAR(40) NOT NULL,
    "stock_qty" INTEGER NOT NULL DEFAULT 25,

    CONSTRAINT "farm_to_home_boxes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consumer_delivery_orders" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "order_code" VARCHAR(32) NOT NULL,
    "box_id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "total_paise" INTEGER NOT NULL,
    "delivery_address" VARCHAR(300) NOT NULL,
    "delivery_city" VARCHAR(100) NOT NULL,
    "cold_chain_temp_c" DOUBLE PRECISION,
    "status" VARCHAR(32) NOT NULL DEFAULT 'PACKING',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consumer_delivery_orders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "research_trials_trial_code_key" ON "research_trials"("trial_code");

-- CreateIndex
CREATE INDEX "research_trials_regulatory_stage_created_at_idx" ON "research_trials"("regulatory_stage", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "manufacturing_lines_line_code_key" ON "manufacturing_lines"("line_code");

-- CreateIndex
CREATE UNIQUE INDEX "export_shipments_export_code_key" ON "export_shipments"("export_code");

-- CreateIndex
CREATE INDEX "export_shipments_phytosanitary_status_created_at_idx" ON "export_shipments"("phytosanitary_status", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "farm_to_home_boxes_sku_code_key" ON "farm_to_home_boxes"("sku_code");

-- CreateIndex
CREATE UNIQUE INDEX "consumer_delivery_orders_order_code_key" ON "consumer_delivery_orders"("order_code");

-- CreateIndex
CREATE INDEX "consumer_delivery_orders_customer_id_created_at_idx" ON "consumer_delivery_orders"("customer_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "consumer_delivery_orders" ADD CONSTRAINT "consumer_delivery_orders_box_id_fkey" FOREIGN KEY ("box_id") REFERENCES "farm_to_home_boxes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consumer_delivery_orders" ADD CONSTRAINT "consumer_delivery_orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
