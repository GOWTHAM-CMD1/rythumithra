# Testing & Quality Assurance Strategy — RythuMithra

## 1. Testing Pyramid & Principles

No module may be marked `Tested` until automated checks pass across database constraints, API authorization, business logic, and live UI flows.

| Layer | Tools | Scope & Targets |
| :--- | :--- | :--- |
| **Unit Tests** | Jest (Backend), Vitest (Frontend/Packages), `pytest` (AI) | Pure services, Zod validators, P&L paise math, RBAC permission logic (`>= 80%` coverage on core domain services) |
| **Integration & API Tests** | Supertest + NestJS TestingModule + Test PostgreSQL/Redis | Real SQL/PostGIS queries, Prisma transactions, OTP expiry, refresh-token reuse detection, `401`/`403` RBAC matrices |
| **Database & Migration Tests** | `prisma migrate deploy` + SQL constraint tests | FK integrity, append-only `audit_logs` enforcement, PostGIS `ST_Area` & `ST_DWithin` accuracy |
| **Security Tests** | Automated IDOR, rate-limit, MIME-spoof, and OWASP checks | Cross-user access denial, brute-force OTP throttling, invalid JWT rejection |
| **UI, Responsive & E2E Tests** | **Chrome DevTools MCP** + Playwright + React Testing Library | Real browser rendering, mobile (`375x812`) & desktop (`1440x900`) viewports, Telugu/Hindi/English text overflow, Dark/Light contrast, zero console/network errors |

---

## 2. Mandatory Phase 1 Verification Suite

1. **Auth & Security Suite:**
   - OTP request throttling (4th request in 15m returns `429`).
   - Invalid OTP increments attempt counter; 6th attempt locks OTP.
   - Refresh token rotation succeeds once; replaying old token revokes entire family and returns `401`.
2. **RBAC & Ownership Suite:**
   - Farmer calling `/api/v1/admin/overview` returns `403`.
   - `SUPPORT` admin calling `PATCH /api/v1/admin/kyc/:docId/decision` returns `403` (`kyc:approve` missing).
   - `MANAGER` admin approving KYC creates an immutable `audit_logs` row and dispatches notification.
3. **Browser & Visual Verification (via Chrome DevTools MCP):**
   - Inspect live pages across `farmer-app`, `provider-app`, and `admin-dashboard` using `take_snapshot`, `take_screenshot`, and `get_css_styles`.
   - Verify no horizontal overflow on `375px` mobile screens, Telugu/Hindi glyph rendering, accessible focus states, and real API round-trips (login -> profile update -> KYC upload -> admin approval).
