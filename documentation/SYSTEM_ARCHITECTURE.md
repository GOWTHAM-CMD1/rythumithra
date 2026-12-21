# System Architecture Specification — RythuMithra

## 1. High-Level System Architecture

RythuMithra follows a **Modular Monolith + Dedicated AI Service** architecture. Core transactional business logic lives inside a strongly modularized NestJS backend backed by PostgreSQL + PostGIS, while compute-heavy AI/ML workloads (LLM RAG, voice STT/TTS, crop vision inference) live in an isolated Python FastAPI service.

```mermaid
flowchart TB
    subgraph Clients["Unified Web Application (Next.js PWA)"]
        FA["Farmer Portal (/farmer/*)<br/>(Mobile-First PWA, te/hi/en)"]
        PA["Service Provider Portal (/provider/*)<br/>(11 Partner Roles)"]
        AD["Company Admin Console (/admin/*)<br/>(RBAC Operations Console)"]
    end

    subgraph Edge["Edge & CDN"]
        CF["Vercel Edge / CloudFront CDN<br/>(TLS 1.3, WAF, Static Assets)"]
    end

    subgraph CoreBackend["Core Platform (AWS ECS Fargate)"]
        API["NestJS Modular Monolith API<br/>(REST + Swagger + RBAC + Validation)"]
        WRK["BullMQ Background Workers<br/>(Notifications, Reminders, Reports, Sync)"]
    end

    subgraph AIService["AI & ML Plane (AWS ECS Fargate)"]
        AI["FastAPI AI Service<br/>(RAG Assistant, Disease Triage, Voice)"]
    end

    subgraph DataLayer["Managed Data & Storage"]
        PG[("PostgreSQL 16 + PostGIS + pgvector<br/>(Primary Relational, Geo & Embeddings)")]
        RD[("Redis<br/>(Cache, Rate Limits, BullMQ Queues)")]
        S3[("S3-Compatible Object Storage<br/>(Crop Photos, KYC, Soil Reports)")]
    end

    subgraph External["External Integrations"]
        GEM["Google Gemini API"]
        PAY["Razorpay Payments & Payouts"]
        MSG["SMS / WhatsApp / Email / FCM"]
        MAP["Google Maps / Mappls + Weather APIs"]
        GOV["Official Govt / Mandi / Insurer APIs"]
    end

    FA & PA & AD --> CF --> API
    API --> PG
    API --> RD
    API --> S3
    API <--> AI
    RD <--> WRK
    WRK --> PG
    WRK --> MSG
    WRK --> AI
    AI --> PG
    AI --> GEM
    API --> PAY
    API --> MAP
    API --> GOV
```

### Architectural Rationale
1. **Why Modular Monolith First (not Microservices)?**
   - Cross-module transactions (e.g., Machinery Booking + Operator Assignment + Payment + Ledger Entry + Audit Log) require **ACID database transactions**. Microservices prematurely introduce distributed saga complexity, network latency, and DevOps overhead.
   - Strict NestJS module boundaries (`src/modules/<domain>`) communicate via exported Service interfaces or internal NestJS EventEmitter/BullMQ events—never cross-module raw Prisma queries on another domain's private tables—making future service extraction (e.g., Procurement or Logistics) straightforward when scale demands it.
2. **Why Separate FastAPI AI Service?**
   - Python provides native ecosystems for `google-genai`, PyTorch, OpenCV, YOLO, and audio preprocessing (`ffmpeg`), avoiding heavy ML runtime coupling in Node.js.
   - Isolated scaling (CPU/GPU autoscaling independent of transactional API).

---

## 2. Frontend Architecture (`frontend/` + `packages/`)

### 2.1 Application Structure (Unified Next.js App)
A single unified Next.js (App Router) application (`frontend/`) serves all three portals through strict route-group isolation and capability-based navigation, sharing types, Zod schemas, and i18n dictionaries via `npm` workspace packages:

- `frontend/src/app/(farmer)/farmer/*`: Mobile-first Progressive Web App (`Serwist` / offline-capable) for Farmers.
- `frontend/src/app/(provider)/provider/*`: Role-adaptive partner portal covering all 11 service provider categories; users who are both farmers and equipment owners can switch portals in one click.
- `frontend/src/app/(admin)/admin/*`: Desktop-first enterprise operations console with dense data tables, KYC review queues, financial ledgers, and audit log explorers (protected by strict RBAC + admin scope guards).
- `packages/types`: Shared TypeScript interfaces, role/permission enums, API response envelopes.
- `packages/validators`: Shared Zod schemas used by both React Hook Form (client) and NestJS validation (server).
- `packages/i18n`: Structured JSON translation namespaces (`common`, `auth`, `farmer`, `provider`, `admin`, `errors`) supporting `en`, `te`, `hi` with fallback rules.

### 2.2 State Management, Routing & API Layer
- **Server State:** `@tanstack/react-query` with typed query key factories, optimistic updates where safe, and automatic token-refresh retry interceptors.
- **Client UI State:** React Context / lightweight Zustand store only for ephemeral UI state (active locale, sidebar state, active farm context).
- **Forms & Validation:** `react-hook-form` + `@hookform/resolvers/zod`.
- **Auth & Role-Based Navigation:**
  - Next.js Middleware inspects session cookies (`rm_has_session`) to guard private routes before SSR/CSR render.
  - Access tokens live in memory (or short-lived HTTP-only cookie); Refresh tokens live strictly in `HttpOnly; Secure; SameSite=Lax` cookies—never in `localStorage`.
  - Navigation menus are derived declaratively from `user.roles` and `user.permissions`.
- **Error Handling & Resilience:** Route-level `error.tsx` boundaries, global React Query error toast handler mapping backend `errorCode`s to localized Telugu/Hindi/English messages, and offline banner detection.

---

## 3. Backend Architecture (`backend/`)

### 3.1 Modular Monolith Layout
```text
backend/src/
├── main.ts                      # Bootstrap, Helmet, CORS, Global Pipes/Filters, Swagger
├── app.module.ts
├── common/
│   ├── config/                  # Typed Zod-validated env config
│   ├── database/                # PrismaService + PostGIS raw query helper
│   ├── decorators/              # @CurrentUser, @RequirePermissions, @AuditAction
│   ├── guards/                  # JwtAuthGuard, PermissionsGuard, ResourceOwnerGuard
│   ├── interceptors/            # AuditLogInterceptor, RequestIdInterceptor
│   ├── filters/                 # GlobalHttpExceptionFilter (standard error envelope)
│   └── queues/                  # BullMQ queue registration
└── modules/
    ├── authentication/          # OTP, Email login, JWT, refresh-token family rotation
    ├── users/                   # Core user identity, preferences, DPDP consent
    ├── farmers/                 # Farmer profiles, onboarding
    ├── providers/               # 11 provider profiles, verification workflows
    ├── land/                    # Farms, GPS polygons, land rental listings & leases
    ├── machinery/               # Fleet, availability, bookings, group bookings, maintenance
    ├── labour/                  # Worker profiles, job postings, bookings
    ├── products/                # Inputs catalog, QR authenticity, price comparison
    ├── cultivation/             # Crop seasons, calendars, schedules, expenses, P&L
    ├── soil/                    # Labs, test requests, structured reports
    ├── irrigation/              # Water plans, equipment, moisture logs
    ├── weather/                 # Weather sync, caching, extreme alerts
    ├── experts/                 # Agronomists, consultation slots, sessions
    ├── ai-bridge/               # Internal signed client to FastAPI AI service
    ├── marketplace/             # Produce listings, buyer bids, orders
    ├── procurement/             # Company procurement, grading, packaging, distribution
    ├── processing/              # Processing units, batch conversion
    ├── transportation/          # Logistics & fleet dispatch
    ├── storage/                 # Warehouses, cold storage, inventory, S3 presigned URLs
    ├── payments/                # Razorpay orders, webhooks, payouts, refunds, subscriptions
    ├── insurance/               # Insurer info, claim tracking, farmer assistance fund
    ├── notifications/           # In-app inbox + BullMQ SMS/Email/Push dispatcher
    ├── complaints/              # Tickets, SLA, emergency SOS
    ├── community/               # Village meetings, Q&A forum, learning centre
    ├── analytics/               # Farmer P&L, mandi intelligence, admin KPIs
    └── administration/          # Staff RBAC, KYC approvals, schemes, discounts, audit logs
```

### 3.2 Layered Request Lifecycle
1. **Middleware:** Assign `X-Request-Id`, apply Helmet security headers, rate limiting (`@nestjs/throttler` backed by Redis).
2. **Guards:** `JwtAuthGuard` verifies signature & expiry -> `PermissionsGuard` verifies required permission strings -> `ResourceOwnerGuard` verifies tenant/owner scope (`farmerId === currentUser.id`).
3. **Validation Pipe:** Validates DTOs via Zod/class-validator and strips unknown properties (`whitelist: true`).
4. **Controller:** Thin HTTP adapter; maps DTO to Service call; decorated with Swagger `@ApiOperation` & `@ApiResponse`.
5. **Service:** Pure business logic, Prisma `$transaction` orchestration, domain event emission.
6. **Repository / Prisma + PostGIS:** Parameterized queries; spatial operations (`ST_DWithin`, `ST_Area`) isolated in typed repository methods.
7. **Audit Interceptor:** Automatically records state-changing mutations (`CREATE`, `UPDATE`, `APPROVE`, `REJECT`, `REFUND`) into `audit_logs`.

---

## 4. Scalability & Performance Strategy

| Area | Strategy |
| :--- | :--- |
| **Database** | Composite B-Tree indexes on `(tenant/user_id, status, created_at)`, GiST spatial indexes on PostGIS `geography` columns, PgBouncer/RDS Proxy connection pooling. |
| **Pagination** | Cursor-based pagination for infinite feeds (marketplace, notifications, audit logs); offset pagination capped at `limit <= 100` for admin tables. |
| **Caching (Redis)** | Cache weather forecasts (TTL 30m), market prices (TTL 15m), government schemes (TTL 6h), and user permission sets (invalidated on role change). |
| **Async Offloading** | BullMQ queues handle SMS/OTP/Push, crop calendar batch reminders, PDF soil/invoice generation, and image thumbnailing so HTTP requests stay `< 150ms`. |
| **Media Optimization** | Client-side compression before direct browser-to-S3 upload via presigned PUT URLs; CloudFront CDN + Next.js `<Image>` WebP/AVIF resizing. |
| **Horizontal Scaling** | Stateless NestJS & FastAPI containers behind ALB on ECS Fargate auto-scaling on CPU/request count; read replicas for heavy analytics queries later. |

---

## 5. Backup & Disaster Recovery

- **PostgreSQL (AWS RDS):** Automated daily snapshots (35-day retention) + continuous WAL Point-in-Time Recovery (PITR) to any second within retention. Multi-AZ synchronous standby in production.
- **Object Storage (S3):** Versioning enabled; Lifecycle rules transition old logs/archives to Glacier; Cross-Region Replication (CRR) for critical legal/KYC/financial documents.
- **Targets:** Production **RPO <= 5 minutes**, **RTO <= 30 minutes**.
- **Verification:** Automated quarterly restore drill restoring an RDS snapshot into an isolated staging VPC and running schema + checksum validation scripts.

---

## 6. Monitoring, Logging & Observability

- **Structured Logging:** JSON logs (`pino`) with `requestId`, `userId` (never PII like phone/OTP/tokens), `module`, `latencyMs`, `statusCode`.
- **Error Tracking:** **Sentry** SDK in Next.js, NestJS, and FastAPI capturing stack traces, release SHA, and breadcrumbs.
- **Distributed Tracing & Metrics:** **OpenTelemetry** exporting HTTP/DB/Redis/BullMQ spans to CloudWatch / Grafana Tempo / Prometheus.
- **Queue & DB Health:** BullMQ failed-job dead-letter alerts, RDS slow-query log monitoring (`> 500ms`), Redis memory/eviction alerts, and `/health/ready` readiness probes.
