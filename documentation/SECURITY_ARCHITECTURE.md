# Security & Regulatory Architecture — RythuMithra

## 1. Threat Model & Core Principles

RythuMithra handles sensitive farmer identity/KYC documents, GPS farm boundaries, financial payment/payout flows, and agricultural advisories that directly affect crop livelihoods. Security follows **Zero Implicit Trust**, **Least Privilege**, and **Defense in Depth**.

---

## 2. Authentication Architecture

### 2.1 Dual Authentication Flows
1. **Phone OTP (Primary for Farmers & Field Workers):**
   - `POST /api/v1/auth/otp/request`: Generates cryptographically random 6-digit OTP (`crypto.randomInt`), stores `HMAC-SHA256(otp, serverPepper)` in `otp_verifications` with **5-minute TTL** and max **5 verification attempts**.
   - Rate Limits: Max **3 OTP requests per phone per 15 minutes** and **10 requests per IP per 15 minutes** (Redis sliding window).
   - `POST /api/v1/auth/otp/verify`: Constant-time hash comparison; auto-provisions or authenticates user; marks phone verified.
2. **Email + Password (Staff, Admins, Enterprise Providers):**
   - Passwords hashed with **Argon2id** (memory >= 64 MB, iterations >= 3) with strong password policy (min 10 chars).
   - Progressive account lockout after 5 failed attempts (15-minute cooldown + audit alert).

### 2.2 Token Lifecycle & Refresh-Token Rotation
- **Access Token:** Short-lived JWT (`15 minutes`), signed with `RS256` or `HS256` (256-bit+ secret), containing `{ sub: userId, roles, sessionId }`.
- **Refresh Token:** Opaque 256-bit random token stored in `HttpOnly; Secure; SameSite=Lax` cookie; only its **SHA-256 hash** is stored in `refresh_tokens` with a `family_id` and `parent_token_id`.
- **Reuse Detection:** Every `/auth/refresh` call rotates to a new token and marks the old token `revoked_at`. If an already-revoked refresh token is ever presented again (indicating theft/replay), the **entire token family is immediately revoked**, forcing re-authentication and logging a `SECURITY_TOKEN_REUSE` alert.

---

## 3. Authorization: Hybrid RBAC + Resource Ownership

### 3.1 Role Hierarchy
- **Farmer (`FARMER`)**
- **Service Provider (`PROVIDER`)** + sub-capabilities (`MACHINERY_OWNER`, `OPERATOR`, `LABOURER`, `LANDOWNER`, `AGRI_EXPERT`, `INPUT_SUPPLIER`, `CROP_BUYER`, `TRANSPORTER`, `WAREHOUSE_OPERATOR`, `PROCESSOR`, `SOIL_LAB`)
- **Admin Scopes:** `ADMIN_OWNER`, `ADMIN_MANAGER`, `ADMIN_SUPPORT`, `ADMIN_FINANCE`, `ADMIN_AGRI_LEAD`, `ADMIN_AUDITOR`

### 3.2 Permission Enforcement
- Granular `resource:action` permissions (e.g., `kyc:approve`, `payments:refund`, `machinery:create`, `audit:read`).
- Every protected NestJS endpoint requires explicit `@RequirePermissions(...)` (deny-by-default).
- **IDOR Prevention (Resource Ownership Guard):** Farmers/Providers can only read/mutate resources where `ownerId === currentUser.id` unless the caller holds an explicit admin override permission.
- **KYC Gate:** Service providers cannot publish commercial listings (machinery, land, lab, drone) until `provider.kycStatus === 'VERIFIED'`.

---

## 4. API, Input & File Upload Security

- **Input Validation:** Strict Zod / class-validator DTO schemas on every endpoint; reject unknown fields; enforce bounded numeric ranges and string lengths.
- **SQL & Geo Injection Protection:** Prisma parameterized queries everywhere; PostGIS GeoJSON polygons validated by Zod for valid coordinate rings (`[-180..180, -90..90]`) and max vertex count before parameterized `ST_GeomFromGeoJSON`.
- **HTTP Hardening:** `helmet` (CSP, HSTS, X-Content-Type-Options, frame-ancestors `'none'`), strict CORS allowlist (only known frontend origins), payload size caps (`1MB` JSON limit).
- **Secure File Uploads (Presigned S3):**
  1. Client requests presigned upload URL specifying `purpose` (`KYC_DOC`, `CROP_IMAGE`, `SOIL_REPORT`, `AVATAR`), `mimeType`, and `sizeBytes`.
  2. Server allows only strict MIME types (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`) and size caps (e.g., `5MB` images, `10MB` PDFs).
  3. Server returns randomized UUID object key (never user-supplied filename) + short-lived (`120s`) S3 PUT URL.
  4. Async BullMQ worker verifies magic-bytes header (prevents spoofed `.exe` renamed `.jpg`), strips EXIF GPS from public community images, and marks file `CLEAN`.
  5. Private documents (KYC, land agreements, loan docs) are **never public**: accessed only via short-lived (`60s`) authenticated presigned GET URLs after ownership/admin check.

---

## 5. Data Privacy (India DPDP Act 2023) & Encryption

- **In Transit:** TLS 1.2+ / 1.3 enforced across CDN, Load Balancers, ECS inter-service calls, and RDS (`sslmode=require`).
- **At Rest:** AES-256 encryption on RDS volumes, S3 buckets (SSE-S3/KMS), and Redis; application-level AES-256-GCM envelope encryption for ultra-sensitive PII columns (govt ID numbers, bank account numbers).
- **DPDP Act Compliance:**
  - `user_consents` table logs timestamped, versioned, multilingual consent (`te`, `hi`, `en`) before collecting farm GPS or KYC data.
  - Data minimization: mask Aadhaar/PAN numbers (`XXXX-XXXX-1234`), store only verification status and encrypted reference token.
  - Self-service data export and account deletion/anonymization workflows preserving legally required financial/audit records.

---

## 6. Immutable Audit Logging

The `audit_logs` table is **append-only** (DB role revokes `UPDATE` and `DELETE` on `audit_logs`). Every sensitive action logs:
- `actor_id`, `actor_role`, `ip_address`, `user_agent`, `request_id`
- `action` (e.g., `KYC_APPROVED`, `PAYMENT_REFUNDED`, `ROLE_GRANTED`, `SCHEME_UPDATED`)
- `entity_type`, `entity_id`, `before_state` (redacted JSON), `after_state` (redacted JSON), `created_at`

---

## 7. Regulatory & Domain Safety Boundaries

1. **No Unauthorized Insurance or Lending:** Modules 18 & 39 integrate with IRDAI-licensed insurers and RBI-regulated lenders as referral/tracking tools only; no underwriting or direct deposit/loan balance sheets inside RythuMithra.
2. **DGCA Drone Compliance:** Drone operator profiles require valid DGCA Remote Pilot Certificate + UIN upload & expiry tracking before spraying listings become bookable.
3. **Agronomic & Chemical Safety:** AI Assistant and Disease Triage never output unapproved pesticide mixes or lethal chemical dosages; low-confidence results trigger mandatory expert referral.
4. **Land Tenancy Compliance:** Land lease templates include state-specific metadata (e.g., Telangana/AP/Maharashtra agricultural tenancy rules) and clear legal disclaimers.
