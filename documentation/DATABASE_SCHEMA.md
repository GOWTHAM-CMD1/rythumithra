# Database Schema Specification — RythuMithra

## 1. Database Design Standards

- **Engine:** PostgreSQL 16 with `postgis` (spatial geometry/geography) and `vector` (`pgvector` for RAG knowledge embeddings).
- **Primary Keys:** `UUID` (`gen_random_uuid()` / UUIDv7 at app layer).
- **Timestamps:** `TIMESTAMPTZ` stored in UTC (`created_at`, `updated_at`, and `deleted_at` for soft-deletable business entities).
- **Financial & Measurement Precision:**
  - Money stored as `BIGINT` minor units (`*_paise`, e.g., `150000` = ₹1,500.00) + `currency CHAR(3) DEFAULT 'INR'`.
  - Land area / crop quantities stored as `DECIMAL(12, 4)`.
- **Spatial Indexing:** All `GEOGRAPHY(Point, 4326)` and `GEOGRAPHY(Polygon, 4326)` columns use `GIST` indexes for fast radius (`ST_DWithin`) and area (`ST_Area`) calculations.
- **Immutability:** `audit_logs`, `payment_transactions`, and `traceability_events` are append-only.

---

## 2. Phase 1 Core Tables (Immediate Migration)

### 2.1 Identity, Auth & RBAC
| Table | Key Columns | Constraints & Indexes |
| :--- | :--- | :--- |
| `users` | `id (PK)`, `phone (UNIQUE NULL)`, `email (UNIQUE NULL)`, `password_hash`, `full_name`, `preferred_locale ('en'\|'te'\|'hi')`, `avatar_key`, `status ('ACTIVE'\|'SUSPENDED'\|'PENDING')`, `phone_verified_at`, `email_verified_at`, `created_at`, `updated_at`, `deleted_at` | `CHECK (phone IS NOT NULL OR email IS NOT NULL)`, Index `(status, deleted_at)` |
| `roles` | `id (PK)`, `code (UNIQUE)`, `name`, `portal ('FARMER'\|'PROVIDER'\|'ADMIN')`, `description` | Unique `code` |
| `permissions` | `id (PK)`, `code (UNIQUE)` (e.g. `kyc:approve`), `module`, `description` | Unique `code` |
| `role_permissions` | `role_id (FK -> roles)`, `permission_id (FK -> permissions)` | Composite PK `(role_id, permission_id)` |
| `user_roles` | `id (PK)`, `user_id (FK -> users)`, `role_id (FK -> roles)`, `assigned_by (FK -> users)`, `created_at` | Unique `(user_id, role_id)` |
| `otp_verifications` | `id (PK)`, `phone`, `otp_hmac`, `purpose ('LOGIN'\|'VERIFY')`, `attempts`, `expires_at`, `consumed_at`, `created_at` | Index `(phone, purpose, expires_at)` |
| `refresh_tokens` | `id (PK)`, `user_id (FK -> users)`, `family_id`, `token_hash (UNIQUE)`, `parent_token_id`, `ip_address`, `user_agent`, `expires_at`, `revoked_at`, `created_at` | Index `(user_id, family_id)`, `(token_hash)` |
| `user_consents` | `id (PK)`, `user_id (FK -> users)`, `consent_type`, `policy_version`, `locale`, `granted`, `ip_address`, `created_at` | Index `(user_id, consent_type)` |

### 2.2 Profiles & Verification (KYC)
| Table | Key Columns | Constraints & Indexes |
| :--- | :--- | :--- |
| `farmer_profiles` | `id (PK)`, `user_id (UNIQUE FK -> users)`, `village`, `mandal`, `district`, `state`, `pincode`, `home_location GEOGRAPHY(Point,4326)`, `total_land_acres DECIMAL(10,2)`, `farming_experience_yrs`, `kyc_status`, `onboarding_pct`, `created_at`, `updated_at` | GiST index on `home_location`; Index `(state, district)` |
| `service_provider_profiles` | `id (PK)`, `user_id (UNIQUE FK -> users)`, `business_name`, `provider_types TEXT[]`, `service_radius_km`, `base_location GEOGRAPHY(Point,4326)`, `district`, `state`, `gst_number_enc`, `kyc_status ('UNSUBMITTED'\|'PENDING'\|'VERIFIED'\|'REJECTED')`, `verified_by (FK -> users)`, `verified_at`, `rating_avg DECIMAL(3,2)`, `rating_count INT`, `created_at`, `updated_at` | GiST index on `base_location`; GIN index on `provider_types` |
| `admin_staff_profiles` | `id (PK)`, `user_id (UNIQUE FK -> users)`, `employee_code (UNIQUE)`, `department`, `staff_scope ('OWNER'\|'MANAGER'\|'SUPPORT'\|'FINANCE'\|'AGRI_LEAD'\|'AUDITOR')`, `assigned_region`, `created_at`, `updated_at` | Unique `employee_code` |
| `kyc_documents` | `id (PK)`, `user_id (FK -> users)`, `doc_type ('AADHAAR_MASKED'\|'PAN'\|'LAND_PASSBOOK'\|'LAB_NABL'\|'DGCA_RPC'\|'DRIVING_LICENSE'\|'GST')`, `masked_number`, `s3_object_key`, `mime_type`, `status ('PENDING'\|'VERIFIED'\|'REJECTED')`, `rejection_reason`, `reviewed_by (FK -> users)`, `reviewed_at`, `expires_at`, `created_at` | Index `(user_id, status)` |

### 2.3 Notifications, Support & Audit
| Table | Key Columns | Constraints & Indexes |
| :--- | :--- | :--- |
| `notifications` | `id (PK)`, `user_id (FK -> users)`, `channel ('IN_APP'\|'SMS'\|'EMAIL'\|'PUSH')`, `category`, `title`, `body`, `action_url`, `metadata JSONB`, `read_at`, `sent_at`, `created_at` | Index `(user_id, read_at, created_at DESC)` |
| `notification_preferences` | `user_id (PK, FK -> users)`, `sms_enabled`, `push_enabled`, `email_enabled`, `weather_alerts`, `crop_reminders`, `marketing_enabled`, `updated_at` | - |
| `support_tickets` | `id (PK)`, `ticket_code (UNIQUE)`, `reporter_id (FK -> users)`, `category`, `priority ('LOW'\|'MEDIUM'\|'HIGH'\|'EMERGENCY')`, `status ('OPEN'\|'IN_PROGRESS'\|'RESOLVED'\|'CLOSED')`, `subject`, `description`, `attachment_keys TEXT[]`, `assigned_to (FK -> users NULL)`, `related_entity_type`, `related_entity_id`, `resolved_at`, `created_at`, `updated_at` | Index `(reporter_id, status)`, `(assigned_to, status)` |
| `audit_logs` | `id (PK)`, `actor_id (FK -> users NULL)`, `actor_role`, `request_id`, `action`, `entity_type`, `entity_id`, `before_state JSONB`, `after_state JSONB`, `ip_address`, `user_agent`, `created_at` | Append-only; Index `(entity_type, entity_id)`, `(actor_id, created_at DESC)` |

---

## 3. Phase 2–7 Domain Tables (Complete Blueprint)

### 3.1 Phase 2: Marketplaces, Bookings & Payments
- `machinery_listings` (`id`, `provider_id FK`, `category`, `brand_model`, `horsepower`, `specs JSONB`, `hourly_rate_paise`, `daily_rate_paise`, `weekly_rate_paise`, `seasonal_rate_paise`, `operator_included`, `delivery_per_km_paise`, `base_location GEOGRAPHY(Point,4326)`, `service_radius_km`, `condition_status`, `is_active`, `deleted_at`)
- `machinery_availability` (`id`, `machinery_id FK`, `start_at`, `end_at`, `slot_status ('BLOCKED'\|'BOOKED'\|'MAINTENANCE')`, `booking_id FK NULL`)
- `machinery_maintenance_logs` (`id`, `machinery_id FK`, `service_date`, `maintenance_type`, `description`, `cost_paise`, `next_due_date`, `technician_name`)
- `machinery_bookings` & `group_booking_clusters` (`cluster_id`, `lead_farmer_id`, `machinery_id`, `shared_delivery_paise`, `status`)
- `land_listings` (`id`, `owner_id FK`, `title`, `location GEOGRAPHY(Point,4326)`, `boundary GEOGRAPHY(Polygon,4326)`, `area_acres DECIMAL`, `soil_type`, `water_source`, `agreement_types TEXT[]`, `annual_rent_paise`, `crop_share_pct`, `min_lease_months`, `status`)
- `land_agreements` (`id`, `land_id FK`, `farmer_id FK`, `owner_id FK`, `agreement_type`, `start_date`, `end_date`, `terms_doc_key`, `compliance_state`, `status`)
- `labour_profiles` (`id`, `provider_id FK`, `skills TEXT[]`, `hourly_rate_paise`, `daily_rate_paise`, `weekly_rate_paise`, `is_available`, `base_location GEOGRAPHY(Point,4326)`)
- `labour_jobs` & `labour_applications` (`job_id`, `farmer_id`, `task_type`, `workers_needed`, `wage_paise`, `start_date`, `end_date`, `status`)
- `agri_products` (`id`, `supplier_id FK`, `category ('SEED'\|'FERTILIZER'\|'PESTICIDE'\|'IRRIGATION'\|'TOOL')`, `name`, `manufacturer`, `sku`, `specs JSONB`, `unit`, `price_paise`, `stock_qty`, `is_active`)
- `product_batches` (`id`, `product_id FK`, `batch_number`, `qr_code_hash UNIQUE`, `mfg_date`, `exp_date`, `certification_ref`, `verification_source`, `is_verified`)
- `orders`, `order_items`, `payments`, `refunds`, `reviews`, `membership_plans`, `user_subscriptions`, `discounts`

### 3.2 Phase 3: Farms, Cultivation, Soil, Irrigation, Weather & Experts
- `farms` (`id`, `farmer_id FK`, `name`, `village`, `district`, `boundary GEOGRAPHY(Polygon,4326)`, `centroid GEOGRAPHY(Point,4326)`, `calculated_area_acres DECIMAL`, `soil_type`, `irrigation_sources TEXT[]`)
- `crop_seasons` (`id`, `farm_id FK`, `crop_name`, `variety`, `season ('KHARIF'\|'RABI'\|'ZAID')`, `sowing_date`, `expected_harvest_date`, `actual_harvest_date`, `status`, `estimated_cost_paise`, `actual_yield_kg`)
- `cultivation_activities` (`id`, `crop_season_id FK`, `activity_type`, `scheduled_date`, `completed_at`, `reminder_sent`, `notes`, `cost_paise`)
- `farm_expenses` & `harvest_records` (`id`, `crop_season_id FK`, `expense_category`, `amount_paise`, `incurred_on`, `linked_order_id`)
- `soil_labs` (`id`, `provider_id FK`, `accreditation_no`, `is_company_owned`, `supported_tests TEXT[]`)
- `soil_test_requests` & `soil_reports` (`id`, `farm_id FK`, `lab_id FK`, `sample_code`, `ph DECIMAL(4,2)`, `nitrogen_kg_ha`, `phosphorus_kg_ha`, `potassium_kg_ha`, `organic_carbon_pct`, `micronutrients JSONB`, `report_pdf_key`, `recommendations JSONB`, `tested_at`)
- `irrigation_records` (`id`, `farm_id FK`, `method`, `duration_mins`, `water_volume_liters`, `soil_moisture_pct`, `recorded_at`)
- `weather_snapshots` (`id`, `grid_key`, `location GEOGRAPHY(Point,4326)`, `temp_c`, `humidity_pct`, `rainfall_mm`, `wind_kmph`, `alerts JSONB`, `fetched_at`)
- `expert_profiles`, `consultation_plans`, `consultations` (`id`, `farmer_id`, `expert_id`, `mode ('CHAT'\|'VIDEO'\|'FIELD_VISIT')`, `scheduled_at`, `status`, `notes`, `escalated_from_ai_id`)

### 3.3 Phase 4: AI, Knowledge Base & IoT/Drones
- `ai_knowledge_documents` & `ai_knowledge_chunks` (`id`, `doc_id`, `source_name`, `locale`, `content`, `embedding vector(768)`, `metadata JSONB`) — HNSW index on `embedding`
- `ai_conversations` & `ai_messages` (`id`, `conversation_id`, `role`, `locale`, `text_content`, `audio_key`, `citations JSONB`, `confidence DECIMAL(3,2)`, `escalated_to_expert`)
- `crop_disease_reports` (`id`, `farmer_id`, `crop_season_id`, `image_key`, `predicted_labels JSONB`, `top_confidence DECIMAL(3,2)`, `preventive_advice`, `disclaimer_shown`, `escalated_consultation_id`)
- `drone_services` & `iot_sensor_devices` & `iot_telemetry` (`device_id`, `farm_id`, `sensor_type`, `value`, `unit`, `recorded_at`)

### 3.4 Phase 5–7: Produce Supply Chain, Finance, Community & Future R&D
- `produce_listings`, `buyer_bids`, `procurement_orders`, `quality_inspections`
- `warehouses`, `storage_bookings`, `storage_telemetry_logs`
- `processing_facilities`, `processing_orders`
- `transport_vehicles`, `transport_shipments`
- `traceability_events` (`id`, `lot_code`, `stage`, `actor_id`, `location`, `payload JSONB`, `prev_hash`, `event_hash`, `created_at`)
- `market_prices` (`id`, `crop_name`, `mandi_name`, `district`, `min_paise`, `modal_paise`, `max_paise`, `price_type ('HISTORICAL'\|'LIVE'\|'FORECAST')`, `recorded_date`)
- `insurance_policies`, `insurance_claims`, `assistance_fund_applications`, `loan_referrals`, `government_schemes`
- `village_meetings`, `meeting_registrations`, `community_posts`, `community_comments`, `learning_resources`, `emergency_requests`
- `rd_lab_trials` & `manufacturing_batches` (Phase 7 placeholders).
