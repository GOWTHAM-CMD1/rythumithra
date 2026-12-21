# API Architecture & Specification — RythuMithra

## 1. REST API Conventions

- **Base URL:** `/api/v1`
- **Documentation:** Interactive Swagger/OpenAPI 3.1 served at `/api/docs` (disabled or auth-gated in production).
- **Content-Type:** `application/json` (binary uploads go directly to S3 via presigned URLs).
- **Authentication:** `Authorization: Bearer <jwt_access_token>` header + `HttpOnly` refresh cookie (`/api/v1/auth/refresh`).
- **Standard Success Envelope:**
```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "requestId": "req_01J...",
    "pagination": { "cursor": "...", "hasNext": true, "limit": 20 }
  }
}
```
- **Standard Error Envelope:**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable message",
    "details": [{ "field": "phone", "issue": "Invalid Indian mobile number" }],
    "requestId": "req_01J..."
  }
}
```
- **Common Status Codes:** `200`, `201`, `400` (Validation), `401` (Unauthenticated), `403` (Forbidden / Missing Permission / Non-owner), `404`, `409` (Conflict / Double booking), `422` (Business rule violation), `429` (Rate limited), `500`.

---

## 2. Phase 1 Implemented API Specification

### 2.1 Authentication (`/api/v1/auth`)
| Method | Endpoint | Purpose | Auth | Validation & Rules |
| :---: | :--- | :--- | :---: | :--- |
| `POST` | `/auth/otp/request` | Request 6-digit SMS OTP | Public | Valid E.164 phone; rate limit 3/15m per phone |
| `POST` | `/auth/otp/verify` | Verify OTP & issue JWT + Refresh cookie | Public | `otp` 6 digits; max 5 tries; sets `HttpOnly` refresh cookie |
| `POST` | `/auth/register` | Email/password registration (Staff/Providers) | Public | Password >= 10 chars, Argon2id hashed; records DPDP consent |
| `POST` | `/auth/login` | Email/password login | Public | Lockout after 5 failures |
| `POST` | `/auth/refresh` | Rotate refresh token & issue new access JWT | Cookie | Reuse detection revokes entire token family (`401`) |
| `POST` | `/auth/logout` | Revoke current refresh token & clear cookie | JWT | Audits logout |

### 2.2 Users & Consent (`/api/v1/users`)
| Method | Endpoint | Purpose | Permissions |
| :---: | :--- | :--- | :--- |
| `GET` | `/users/me` | Fetch authenticated user, roles, permissions, profile summary | Authenticated |
| `PATCH` | `/users/me` | Update `fullName`, `preferredLocale` (`en`\|`te`\|`hi`), `avatarKey` | Authenticated |
| `POST` | `/users/me/consents` | Record DPDP consent acceptance | Authenticated |

### 2.3 Farmers (`/api/v1/farmers`)
| Method | Endpoint | Purpose | Permissions |
| :---: | :--- | :--- | :--- |
| `GET` | `/farmers/profile` | Get farmer profile & onboarding completion % | `farmer:profile:read` |
| `PUT` | `/farmers/profile` | Create/update village, mandal, district, state, GPS point | `farmer:profile:write` |

### 2.4 Service Providers (`/api/v1/providers`)
| Method | Endpoint | Purpose | Permissions |
| :---: | :--- | :--- | :--- |
| `GET` | `/providers/profile` | Get provider business profile & KYC status | `provider:profile:read` |
| `PUT` | `/providers/profile` | Create/update provider types (11 enum options), radius, base point | `provider:profile:write` |
| `POST` | `/providers/kyc` | Submit uploaded KYC doc metadata (`docType`, `s3ObjectKey`) | `provider:kyc:submit` |
| `GET` | `/providers/kyc` | List own submitted KYC documents & statuses | `provider:kyc:submit` |

### 2.5 Storage (`/api/v1/storage`)
| Method | Endpoint | Purpose | Permissions |
| :---: | :--- | :--- | :--- |
| `POST` | `/storage/presign-upload` | Generate S3/MinIO PUT URL with MIME & byte-size bounds | Authenticated |
| `POST` | `/storage/presign-download` | Generate short-lived GET URL after ownership/admin check | Authenticated |

### 2.6 Notifications & Support (`/api/v1/notifications`, `/api/v1/tickets`)
| Method | Endpoint | Purpose | Permissions |
| :---: | :--- | :--- | :--- |
| `GET` | `/notifications` | Cursor-paginated inbox + unread count | Authenticated |
| `PATCH` | `/notifications/:id/read` | Mark single notification read | Owner |
| `PATCH` | `/notifications/preferences` | Toggle SMS/Push/Email preferences | Authenticated |
| `POST` | `/tickets` | Create complaint/support ticket | `tickets:create` |
| `GET` | `/tickets` | List own tickets (or all for Support Admin) | `tickets:read` |

### 2.7 Administration (`/api/v1/admin`)
| Method | Endpoint | Purpose | Permissions |
| :---: | :--- | :--- | :--- |
| `GET` | `/admin/overview` | Live counts (users, farmers, providers, pending KYC, tickets) | `admin:dashboard:read` |
| `GET` | `/admin/users` | Filterable/paginated user directory | `admin:users:read` |
| `GET` | `/admin/kyc-queue` | Pending KYC submissions with doc preview URLs | `kyc:review` |
| `PATCH` | `/admin/kyc/:docId/decision` | Approve or reject KYC doc (writes `audit_logs` + notifies user) | `kyc:approve` |
| `GET` | `/admin/roles` | Inspect roles & permission matrix | `roles:read` |
| `GET` | `/admin/audit-logs` | Filterable immutable audit log viewer | `audit:read` |

---

## 3. Phase 2–6 Module Endpoint Blueprint

| Module Group | Key Endpoints |
| :--- | :--- |
| **Machinery & Group Bookings** | `GET /machinery` (PostGIS radius search), `POST /machinery`, `GET /machinery/:id/availability`, `POST /machinery/bookings`, `POST /machinery/group-bookings` |
| **Land & Labour** | `GET/POST /land/listings`, `POST /land/agreements`, `GET/POST /labour/jobs`, `POST /labour/jobs/:id/apply` |
| **Inputs, Price Compare & QR** | `GET /products`, `GET /products/compare?ids=...`, `GET /products/verify-qr/:code`, `POST /orders` |
| **Farms, Crops, Soil, Weather** | `GET/POST /farms` (GeoJSON polygon), `GET/POST /crops/seasons`, `GET /crops/:id/calendar`, `POST /soil/requests`, `GET /weather/forecast`, `GET /farms/:id/pnl` |
| **Experts & AI** | `GET /experts`, `POST /consultations`, `POST /ai/assistant/chat`, `POST /ai/assistant/voice`, `POST /ai/disease-triage` |
| **Produce, Storage, Processing** | `GET/POST /produce/listings`, `POST /produce/:id/bids`, `GET/POST /warehouses/bookings`, `POST /processing/orders`, `GET /traceability/:lotCode`, `GET /market-intelligence/prices` |
| **Finance, Schemes, Community** | `GET /schemes`, `GET /insurance/policies`, `POST /assistance-fund/apply`, `GET/POST /community/posts`, `GET /meetings`, `POST /emergency` |
