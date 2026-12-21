# Development Roadmap & Phase 1 Plan — RythuMithra

## 1. Phase-Wise Delivery Strategy

Building a 40-module agricultural ecosystem requires strict incremental phasing so each milestone is independently testable, deployable, and delivers real end-to-end database → API → UI functionality.

```mermaid
flowchart LR
    P1["Phase 1: Foundation & Identity"] --> P2["Phase 2: Core Marketplaces"]
    P1 --> P3["Phase 3: Farm & Crop Management"]
    P2 --> P4["Phase 4: AI & Smart Agri"]
    P3 --> P4
    P2 --> P5["Phase 5: Produce Commerce & Supply Chain"]
    P3 --> P5
    P1 --> P6["Phase 6: Finance, Schemes & Community"]
    P5 --> P7["Phase 7: R&D, Manufacturing & Export"]
```

---

## 2. Full 7-Phase Roadmap

### Phase 1: Foundation (Current Priority)
- Monorepo setup (`frontend/`, `packages/`, `backend/`, `ai-services/` skeleton, `infrastructure/`).
- PostgreSQL + PostGIS + Prisma schema & initial migrations; Redis + BullMQ job queues; S3/MinIO object storage adapter.
- Phone OTP + Email/Password authentication, JWT + refresh-token rotation, Argon2id hashing.
- Hybrid RBAC + permission system (`FARMER`, 11 `PROVIDER` subtypes, 6 `ADMIN` staff scopes).
- User profiles, KYC document upload & admin verification workflow.
- Role-based dashboards & core navigation shells for **Farmer App**, **Service Provider App**, and **Admin Dashboard**.
- Multilingual i18n framework (**English, Telugu, Hindi**) + Light/Dark theme + PWA manifest.
- In-app notification center + BullMQ notification dispatcher + immutable `audit_logs` + basic complaint ticket foundation.

### Phase 2: Core Agricultural Services (Modules 1, 2, 3, 19, 23, 29, 30, 38)
- Machinery Rental Marketplace (13+ categories, availability calendar, operator pairing, maintenance logs, group geo-clustered bookings).
- Agricultural Land Rental (GPS parcels, lease terms, compliance document workflows).
- Agricultural Labour Marketplace (job postings, worker profiles, multi-duration bookings, payout ledgers).
- Agricultural Input Storefront (seeds, fertilizers, pesticides), Price Comparison, and QR Product Authenticity verification.
- Booking state machine, Razorpay payment & refund integration, ratings/reviews, basic membership discounts.

### Phase 3: Crop Cultivation & Farm Intelligence (Modules 4, 5, 8, 10, 12, 21, 27, 28, 37)
- GPS Farm & Field Polygon Mapping (`PostGIS ST_Area`), multi-season crop records.
- Cultivation lifecycle planner, automated BullMQ Crop Calendar & reminders.
- Soil Testing request workflow, partner lab onboarding, structured soil health reports & crop recommendations.
- Water & Irrigation equipment/schedules (with non-guarantee hydrogeology guardrails).
- Weather API integration (forecasts, storm/drought alerts, advisories).
- Expense & Profit/Loss calculator + unified Farm Management Dashboard.
- Agricultural Expert Consultation booking (chat, video, field visits, Basic/Standard/Premium plans).

### Phase 4: AI & Smart Agriculture (Modules 6, 7, 11, 40)
- Separate Python FastAPI AI service (`ai-services/`).
- RAG Agricultural Knowledge Base (`pgvector` + ICAR/extension documents) + Gemini API assistant in Telugu, Hindi, English.
- Voice navigation + Speech-to-Text / Text-to-Speech integration.
- Crop Disease & Pest photo analysis with confidence scoring, safety filters, and one-tap Expert escalation.
- Drone service booking (DGCA operator verification) & IoT sensor ingestion pipeline (MQTT/HTTP webhooks).

### Phase 5: Business Operations & Produce Supply Chain (Modules 13, 14, 15, 16, 22, 34)
- Crop Marketplace (farmer produce listings, buyer bids, order management).
- Company Crop Procurement, quality grading, cleaning/packaging, inventory & distribution.
- Processing facility booking & batch conversion (paddy, chilli, turmeric, groundnut, tomato, mango).
- Warehousing & Cold Storage booking, temp/humidity telemetry, stock movement.
- Transportation logistics & Crop Traceability ledger (`Farm → Buyer` QR lineage).
- Crop Demand & Market Intelligence (strictly separating historical, live mandi, and forecast estimates).

### Phase 6: Financial, Schemes, Sustainability & Community (Modules 17, 18, 20, 24, 31, 32, 33, 35, 36, 39)
- Authorized Crop Insurance & Loan facilitation portals (no unlicensed underwriting/lending).
- Transparent Company Farmer Assistance Fund workflow with multi-level admin approval.
- Government Schemes & Subsidies directory with official links and eligibility filter.
- Village-Level Bi-Monthly Meetings module, Farmer Community (moderated Q&A), Agricultural Learning Centre.
- Sustainable Agriculture & Agricultural Waste Management workflows.
- Full Complaint SLA & Emergency Agricultural SOS dispatch system.

### Phase 7: Advanced & Future Expansion (Modules 9, 11-adv, 25, 26)
- Company-owned Soil/Seed/Fertilizer R&D Laboratory LIMS & field trial tracking.
- Manufacturing ERP hooks (machinery, biofertilizers, smart sensors, packaging).
- Farm-to-Home D2C cold-chain delivery platform.
- International Export compliance, phytosanitary documentation, and multi-currency settlement.

---

## 3. Dependency, External API, Partnership & Regulatory Matrix

| Category | Items Required | Phase | Mitigation / Abstraction |
| :--- | :--- | :---: | :--- |
| **External APIs** | SMS/OTP gateway (MSG91/Twilio), Email (SES/Resend), FCM Push | Phase 1 | `NotificationProvider` interface; console/sandbox logger in local dev |
| **Payments** | Razorpay (UPI, NetBanking, Payouts/Route) | Phase 2 | `PaymentGateway` interface with signed webhook verification |
| **Maps & Weather** | Google Maps / Mappls, OpenWeather / IMD | Phase 2–3 | Provider adapter + Redis caching |
| **AI & Voice** | Google Gemini API, Bhashini / Sarvam / Google STT-TTS | Phase 4 | `AIProviderInterface` + pluggable FastAPI adapters |
| **Partnerships** | Accredited soil labs, DGCA drone operators, cold storages, processing mills, mandi price feeds | Phase 3–5 | Admin-verified partner onboarding & KYC state machine |
| **Regulatory** | DPDP Act 2023 consent (Phase 1), State Land Tenancy rules (Phase 2), CIB&RC pesticide rules (Phase 4), DGCA drone rules (Phase 4), IRDAI/RBI partner-only referrals (Phase 6), FSSAI/Export (Phase 5–7) | Continuous | Compliance flags on listings; explicit disclaimers; partner license expiry tracking |

---

## 4. Detailed Phase 1 Implementation Plan

### 4.1 Phase 1 Scope (Deliverables)
Phase 1 delivers a **fully working, tested, end-to-end foundation** (no fake/dead buttons) across Backend, Database, and all 3 Frontend portals:

1. **Workspace & Infrastructure Foundation**
   - `npm` workspaces monorepo (`frontend/`, `packages/types`, `packages/validators`, `packages/i18n`, `backend/`, `ai-services/` skeleton, `infrastructure/`).
   - Docker Compose (`infrastructure/docker-compose.yml`) for local PostgreSQL 16 + PostGIS + pgvector, Redis 7, and MinIO (S3-compatible).

2. **Database Foundation (Prisma + PostGIS)**
   - Core tables: `users`, `roles`, `permissions`, `role_permissions`, `user_roles`, `refresh_tokens`, `otp_verifications`, `farmer_profiles`, `service_provider_profiles`, `admin_staff_profiles`, `kyc_documents`, `notifications`, `notification_preferences`, `support_tickets` (basic foundation), `audit_logs`, `user_consents`.
   - Seed script creating default roles, granular permissions, and development demo accounts (`farmer`, `provider`, `admin` — clearly marked dev-only).

3. **Backend Modules (`backend/src/modules/`)**
   - `authentication`: Phone OTP request/verify, Email register/login, JWT access + rotating refresh token cookies, logout/revoke all, password reset.
   - `users`: Current user `/me`, language preference (`te`/`hi`/`en`), consent records, account update.
   - `farmers`: Farmer profile CRUD, primary village/district/mandal metadata, onboarding completion score.
   - `providers`: Service provider onboarding across 11 provider types, KYC submission, service category selection.
   - `notifications`: In-app notification inbox, unread count, mark-as-read, BullMQ async dispatch queue.
   - `administration`: User directory, KYC approval/rejection workflow with audit logging, role/permission inspection, basic platform health & metrics, audit log viewer.
   - `storage`: Presigned URL generation for S3/MinIO secure file uploads (KYC docs, avatars).
   - `health`: `/health/live` and `/health/ready` (checks PostgreSQL + Redis).
   - Global cross-cutting: Zod/class-validator validation pipe, standardized error filter, Helmet, CORS, rate-limiting (`@nestjs/throttler`), Swagger `/api/docs`.

4. **Unified Frontend Application (`frontend/` — Single Next.js App)**
   - **Shared Shell:** Unified login/registration (Phone OTP & Email), Role/Portal Switcher, Language switcher (`English / తెలుగు / हिन्दी`), Light/Dark mode toggle, PWA manifest.
   - **Farmer Portal (`/farmer/*`):** Mobile-first layout (bottom nav on mobile, sidebar on desktop), Farmer Profile & Onboarding Wizard, Overview Dashboard (live profile completion, KYC status, quick-action cards, live notifications drawer, basic support ticket submission).
   - **Service Provider Portal (`/provider/*`):** Provider Type selector (11 categories), KYC document uploader, Provider Dashboard tailored to selected type, notifications, profile management.
   - **Admin Console (`/admin/*`):** Enterprise layout, KPI summary (live counts from PostgreSQL), User & Provider Management table, KYC Review & Approve/Reject modal, Audit Log explorer, Staff Permissions matrix view.

5. **Phase 1 Testing & Verification**
   - Backend unit & integration tests (Jest + Supertest against test DB): Auth flows, refresh-token reuse detection, RBAC permission denials (`403`), KYC approval audit log creation.
   - Frontend component/unit tests (Vitest / Testing Library) + responsive/functional E2E verification via **Chrome DevTools MCP / Playwright** across mobile (`375x812`) and desktop (`1440x900`) viewports, testing Light/Dark mode and `en`/`te`/`hi` switching.

### 4.2 Phase 1 Execution Order
1. **Step 1.1:** Initialize monorepo, shared packages (`types`, `validators`, `i18n`, `ui`), and `infrastructure/docker-compose.yml`.
2. **Step 1.2:** Initialize NestJS backend, Prisma + PostGIS schema, migrations, and seed data.
3. **Step 1.3:** Implement `authentication`, `users`, `storage`, `notifications`, and global RBAC/audit middleware + Swagger docs.
4. **Step 1.4:** Implement `farmers`, `providers`, and `administration` APIs + backend integration tests.
5. **Step 1.5:** Build `farmer-app`, `provider-app`, and `admin-dashboard` UIs wired to real NestJS APIs via TanStack Query + React Hook Form + Zod.
6. **Step 1.6:** Run full test suite, build verification, and Chrome DevTools live UI/API inspection; update `FEATURE_STATUS.md`.
