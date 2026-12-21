-- CreateTable
CREATE TABLE "government_schemes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "title" VARCHAR(160) NOT NULL,
    "authority" VARCHAR(120) NOT NULL,
    "state" VARCHAR(80) NOT NULL,
    "category" VARCHAR(60) NOT NULL,
    "description" TEXT NOT NULL,
    "eligibility" VARCHAR(300) NOT NULL,
    "required_docs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "deadline" DATE,
    "official_url" VARCHAR(300) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "government_schemes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_partner_offers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "offer_type" VARCHAR(24) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "institution_name" VARCHAR(140) NOT NULL,
    "regulator_tag" VARCHAR(80) NOT NULL,
    "eligibility" VARCHAR(300) NOT NULL,
    "coverage_or_limit" VARCHAR(120) NOT NULL,
    "official_url" VARCHAR(300) NOT NULL,
    "disclaimer" VARCHAR(300) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "financial_partner_offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assistance_applications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "application_code" VARCHAR(32) NOT NULL,
    "user_id" UUID NOT NULL,
    "app_type" VARCHAR(32) NOT NULL,
    "title" VARCHAR(140) NOT NULL,
    "requested_amount_paise" INTEGER NOT NULL DEFAULT 0,
    "reason" VARCHAR(600) NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'SUBMITTED',
    "reviewed_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assistance_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "village_meetings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "title" VARCHAR(160) NOT NULL,
    "village" VARCHAR(120) NOT NULL,
    "district" VARCHAR(120) NOT NULL,
    "meeting_date" TIMESTAMPTZ NOT NULL,
    "village_rep_name" VARCHAR(120) NOT NULL,
    "agenda" VARCHAR(500) NOT NULL,

    CONSTRAINT "village_meetings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meeting_registrations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "meeting_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "feedback" VARCHAR(400),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "meeting_registrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "community_posts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "author_id" UUID NOT NULL,
    "category" VARCHAR(40) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "body" TEXT NOT NULL,
    "village_group" VARCHAR(100) NOT NULL,
    "reports_count" INTEGER NOT NULL DEFAULT 0,
    "is_hidden" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "community_posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "community_comments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "post_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "body" VARCHAR(1000) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "community_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_resources" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "title" VARCHAR(160) NOT NULL,
    "category" VARCHAR(60) NOT NULL,
    "locale" "LocaleCode" NOT NULL DEFAULT 'en',
    "media_type" VARCHAR(20) NOT NULL,
    "duration_label" VARCHAR(40) NOT NULL,
    "summary" VARCHAR(400) NOT NULL,
    "content_url" VARCHAR(300) NOT NULL,

    CONSTRAINT "learning_resources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "waste_recycling_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "request_code" VARCHAR(32) NOT NULL,
    "user_id" UUID NOT NULL,
    "residue_type" VARCHAR(100) NOT NULL,
    "estimated_tons" DECIMAL(8,2) NOT NULL,
    "service_preference" VARCHAR(40) NOT NULL,
    "district" VARCHAR(120) NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "waste_recycling_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "emergency_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sos_code" VARCHAR(32) NOT NULL,
    "farmer_id" UUID NOT NULL,
    "emergency_type" VARCHAR(40) NOT NULL,
    "district" VARCHAR(120) NOT NULL,
    "description" VARCHAR(1000) NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'DISPATCHED',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "emergency_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "assistance_applications_application_code_key" ON "assistance_applications"("application_code");

-- CreateIndex
CREATE INDEX "assistance_applications_user_id_status_idx" ON "assistance_applications"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "meeting_registrations_meeting_id_user_id_key" ON "meeting_registrations"("meeting_id", "user_id");

-- CreateIndex
CREATE INDEX "community_posts_is_hidden_created_at_idx" ON "community_posts"("is_hidden", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "waste_recycling_requests_request_code_key" ON "waste_recycling_requests"("request_code");

-- CreateIndex
CREATE UNIQUE INDEX "emergency_requests_sos_code_key" ON "emergency_requests"("sos_code");

-- CreateIndex
CREATE INDEX "emergency_requests_status_created_at_idx" ON "emergency_requests"("status", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "assistance_applications" ADD CONSTRAINT "assistance_applications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_registrations" ADD CONSTRAINT "meeting_registrations_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "village_meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_registrations" ADD CONSTRAINT "meeting_registrations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_posts" ADD CONSTRAINT "community_posts_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_comments" ADD CONSTRAINT "community_comments_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "community_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_comments" ADD CONSTRAINT "community_comments_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waste_recycling_requests" ADD CONSTRAINT "waste_recycling_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emergency_requests" ADD CONSTRAINT "emergency_requests_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
