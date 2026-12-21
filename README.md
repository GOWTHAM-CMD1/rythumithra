# RythuMithra — Integrated Agricultural Technology Ecosystem

> **Status:** Phase 0 (Architecture & Phase 1 Planning)  
> **Project Root:** `C:\STACK\RYTHUMITHRA`  
> **Platform Scope:** End-to-end agricultural lifecycle ecosystem connecting Farmers, Service Providers, Buyers, Agricultural Experts, and Operations Administrators.

---

## 1. Vision

RythuMithra is the digital operating foundation for an integrated agricultural services and technology company supporting farmers **before cultivation, during cultivation, after cultivation, and during produce sale**—with architectural readiness for physical service centres, laboratories, processing units, warehousing, manufacturing, and export operations.

### Unified Web Application Portals (Single Next.js App)
All experiences live inside **one unified Next.js web application (`frontend/`)** with strict role-based access and seamless role switching:
1. **Farmer Portal (`/farmer/*`)** — Mobile-first, offline-capable PWA with simple iconography and multilingual/voice support (**Telugu, Hindi, English**).
2. **Service Provider Portal (`/provider/*`)** — Role-adaptive partner portal for Machinery Owners, Equipment Operators, Labourers, Landowners, Agricultural Experts, Input Suppliers, Crop Buyers, Transporters, Warehouse Operators, Processing Facilities, and Soil Testing Labs.
3. **Company Administration Console (`/admin/*`)** — Enterprise operations console with granular staff permissions (`Owner`, `Manager`, `Support`, `Finance`, `Operations`, `Compliance`), KYC verification, dispute resolution, procurement, and immutable audit logs.

---

## 2. Technology Stack Summary

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui, Framer Motion, TanStack Query, React Hook Form, Zod, Recharts, `next-intl`, Serwist PWA | Responsive web apps, offline-first rural resilience, Telugu/Hindi/English i18n |
| **Backend** | Node.js, NestJS, TypeScript, Prisma ORM, Swagger/OpenAPI | Modular monolith REST API with strict RBAC & domain boundaries |
| **Database** | PostgreSQL 16 + PostGIS + `pgvector` | Relational integrity, GPS farm/radius queries, RAG embeddings |
| **Cache & Queues** | Redis + BullMQ | Rate limiting, OTP/session state, async notifications, reminders, media jobs |
| **AI Services** | Python 3.12+, FastAPI, Google Gemini API (`google-genai`), PyTorch/OpenCV/YOLO (future) | Multilingual agri-assistant (RAG), crop disease triage, voice STT/TTS |
| **Storage** | S3-Compatible Object Storage (AWS S3 / Cloudflare R2 / MinIO local) | Presigned uploads for crop photos, KYC docs, soil reports, invoices |
| **CI/CD & Observability** | GitHub Actions, Docker, Sentry, OpenTelemetry, Chrome DevTools / Playwright | Automated testing, error tracing, telemetry |

---

## 3. Documentation Index

All architectural specifications required before Phase 1 implementation live in [`documentation/`](./documentation/):

| Document | Description |
| :--- | :--- |
| [BUSINESS_REQUIREMENTS.md](./documentation/BUSINESS_REQUIREMENTS.md) | Complete 40-module functional catalog, user personas, compliance guardrails |
| [SYSTEM_ARCHITECTURE.md](./documentation/SYSTEM_ARCHITECTURE.md) | High-level system, frontend, backend modular monolith, scalability, backup & DR, monitoring |
| [DATABASE_SCHEMA.md](./documentation/DATABASE_SCHEMA.md) | Normalized PostgreSQL + PostGIS schema design across all domains |
| [DATABASE_ERD.md](./documentation/DATABASE_ERD.md) | Mermaid Entity-Relationship Diagrams across core, marketplace, cultivation, and ops |
| [API_DOCUMENTATION.md](./documentation/API_DOCUMENTATION.md) | REST API conventions, auth flows, module endpoints, validation, error envelope |
| [SECURITY_ARCHITECTURE.md](./documentation/SECURITY_ARCHITECTURE.md) | Auth, refresh-token rotation, RBAC/ABAC, DPDP Act compliance, regulatory boundaries |
| [AI_ARCHITECTURE.md](./documentation/AI_ARCHITECTURE.md) | FastAPI AI service, Gemini RAG pipeline, image triage confidence & expert escalation |
| [DEPLOYMENT_GUIDE.md](./documentation/DEPLOYMENT_GUIDE.md) | Local setup, AWS ECS Fargate + RDS + Vercel production topology, CI/CD, HTTPS |
| [ENVIRONMENT_VARIABLES.md](./documentation/ENVIRONMENT_VARIABLES.md) | Complete environment variable matrix for Frontend, Backend, and AI services |
| [TESTING_STRATEGY.md](./documentation/TESTING_STRATEGY.md) | Unit, integration, API, DB, RBAC security, responsive, and Chrome DevTools E2E plan |
| [DEVELOPMENT_ROADMAP.md](./documentation/DEVELOPMENT_ROADMAP.md) | 7-Phase roadmap, dependency graph, external APIs/partnerships, detailed Phase 1 plan |
| [FEATURE_STATUS.md](./documentation/FEATURE_STATUS.md) | Live status tracker for all 40 modules (`Not Started` → `Production Ready`) |
| [COST_ESTIMATION.md](./documentation/COST_ESTIMATION.md) | Indicative infrastructure costs from Development through Large-Scale Production |

---

## 4. Target Monorepo Structure

```text
RYTHUMITHRA/
├── frontend/                # Unified Next.js PWA (Farmer, Provider & Admin portals)
│   └── src/app/
│       ├── (auth)/          # Phone OTP & Email login, registration
│       ├── (farmer)/farmer/ # Mobile-first Farmer Portal
│       ├── (provider)/provider/ # 11-Category Service Provider Portal
│       └── (admin)/admin/   # Enterprise Admin Console
├── packages/                # Shared npm workspace packages (types, validators, i18n)
├── backend/                 # NestJS Modular Monolith + Prisma + BullMQ
├── ai-services/             # FastAPI AI Assistant, Disease Vision & Knowledge Base
├── infrastructure/          # Docker Compose (PostGIS, Redis, MinIO), IaC, CI workflows
├── documentation/           # Complete architecture & engineering specifications
├── tests/                   # Cross-system E2E & load test suites
└── README.md
```

---

## 5. Implementation Status

Architecture approved: **Single Unified Next.js App** + **NestJS Modular Monolith** + **Docker Compose (PostgreSQL/PostGIS, Redis, MinIO)** + **npm workspaces**. Currently executing **Phase 1**.
