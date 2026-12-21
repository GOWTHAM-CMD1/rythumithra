-- CreateEnum
CREATE TYPE "IotSensorType" AS ENUM ('SOIL_MOISTURE', 'TEMPERATURE', 'HUMIDITY', 'WATER_LEVEL');

-- CreateTable
CREATE TABLE "ai_knowledge_chunks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "source_name" VARCHAR(160) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "crop" VARCHAR(80) NOT NULL,
    "locale" "LocaleCode" NOT NULL DEFAULT 'en',
    "content" TEXT NOT NULL,
    "embedding" vector(768),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_knowledge_chunks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_conversations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "locale" "LocaleCode" NOT NULL DEFAULT 'en',
    "title" VARCHAR(160) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "conversation_id" UUID NOT NULL,
    "role" VARCHAR(20) NOT NULL,
    "locale" "LocaleCode" NOT NULL DEFAULT 'en',
    "text_content" TEXT NOT NULL,
    "citations" JSONB NOT NULL DEFAULT '[]',
    "confidence" DOUBLE PRECISION,
    "escalate_to_expert" BOOLEAN NOT NULL DEFAULT false,
    "provider_used" VARCHAR(60),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crop_disease_reports" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "farmer_id" UUID NOT NULL,
    "crop_name" VARCHAR(80) NOT NULL,
    "image_name" VARCHAR(150) NOT NULL,
    "predicted_conditions" JSONB NOT NULL DEFAULT '[]',
    "top_confidence" DOUBLE PRECISION NOT NULL,
    "preventive_advice" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "safety_disclaimer" VARCHAR(400) NOT NULL,
    "escalated_consultation_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crop_disease_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "drone_services" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "provider_id" UUID NOT NULL,
    "title" VARCHAR(140) NOT NULL,
    "dgca_license_no" VARCHAR(60) NOT NULL,
    "service_types" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "rate_per_acre_paise" INTEGER NOT NULL,
    "district" VARCHAR(120) NOT NULL,
    "is_verified" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "drone_services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "drone_bookings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "booking_code" VARCHAR(32) NOT NULL,
    "drone_service_id" UUID NOT NULL,
    "farmer_id" UUID NOT NULL,
    "farm_id" UUID NOT NULL,
    "service_type" VARCHAR(40) NOT NULL,
    "acres" DECIMAL(8,2) NOT NULL,
    "total_paise" INTEGER NOT NULL,
    "scheduled_date" DATE NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'REQUESTED',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "drone_bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "iot_sensor_devices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "farm_id" UUID NOT NULL,
    "device_code" VARCHAR(40) NOT NULL,
    "sensor_type" "IotSensorType" NOT NULL,
    "label" VARCHAR(100) NOT NULL,
    "unit" VARCHAR(20) NOT NULL,
    "alert_threshold" DOUBLE PRECISION,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "iot_sensor_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "iot_telemetry" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "device_id" UUID NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "recorded_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "iot_telemetry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_knowledge_chunks_crop_locale_idx" ON "ai_knowledge_chunks"("crop", "locale");

-- CreateIndex
CREATE INDEX "ai_conversations_user_id_created_at_idx" ON "ai_conversations"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "ai_messages_conversation_id_created_at_idx" ON "ai_messages"("conversation_id", "created_at");

-- CreateIndex
CREATE INDEX "crop_disease_reports_farmer_id_created_at_idx" ON "crop_disease_reports"("farmer_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "drone_services_district_is_verified_idx" ON "drone_services"("district", "is_verified");

-- CreateIndex
CREATE UNIQUE INDEX "drone_bookings_booking_code_key" ON "drone_bookings"("booking_code");

-- CreateIndex
CREATE UNIQUE INDEX "iot_sensor_devices_device_code_key" ON "iot_sensor_devices"("device_code");

-- CreateIndex
CREATE INDEX "iot_sensor_devices_farm_id_idx" ON "iot_sensor_devices"("farm_id");

-- CreateIndex
CREATE INDEX "iot_telemetry_device_id_recorded_at_idx" ON "iot_telemetry"("device_id", "recorded_at" DESC);

-- AddForeignKey
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "ai_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crop_disease_reports" ADD CONSTRAINT "crop_disease_reports_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drone_services" ADD CONSTRAINT "drone_services_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "service_provider_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drone_bookings" ADD CONSTRAINT "drone_bookings_drone_service_id_fkey" FOREIGN KEY ("drone_service_id") REFERENCES "drone_services"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drone_bookings" ADD CONSTRAINT "drone_bookings_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drone_bookings" ADD CONSTRAINT "drone_bookings_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "iot_sensor_devices" ADD CONSTRAINT "iot_sensor_devices_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "iot_telemetry" ADD CONSTRAINT "iot_telemetry_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "iot_sensor_devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;
