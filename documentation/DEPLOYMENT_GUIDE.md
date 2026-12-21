# Deployment & Infrastructure Guide — RythuMithra

## 1. Environments

| Environment | Purpose | Hosting |
| :--- | :--- | :--- |
| **Local Development** | Feature dev & testing | Local Node/Python + Docker Compose (PostgreSQL/PostGIS, Redis, MinIO) or managed dev DB |
| **Staging** | QA, UAT, restore drills | Vercel Preview + AWS ECS Fargate (single task) + RDS Small + Upstash/ElastiCache |
| **Production** | Live farmer & partner traffic | Vercel Pro (Frontends) + AWS ECS Fargate Auto-Scaling + Multi-AZ RDS PostGIS + ElastiCache Redis + S3 + CloudFront |

---

## 2. Production Cloud Architecture (AWS + Vercel)

```mermaid
flowchart TB
    USR["Users (Mobile / Desktop / Rural 4G)"] --> VERCEL["Vercel Edge Network<br/>(farmer-app, provider-app, admin-dashboard)"]
    USR --> CDN["AWS CloudFront CDN<br/>(Public Media & Static Assets)"]
    VERCEL -->|"HTTPS TLS 1.3"| ALB["AWS Application Load Balancer + WAF"]
    ALB --> ECS_API["ECS Fargate: NestJS API & BullMQ Workers"]
    ALB --> ECS_AI["ECS Fargate: FastAPI AI Service"]
    ECS_API --> RDS[("AWS RDS PostgreSQL 16 + PostGIS<br/>(Multi-AZ + RDS Proxy)")]
    ECS_API --> REDIS[("AWS ElastiCache Redis")]
    ECS_API --> S3[("AWS S3 Private + Media Buckets")]
    ECS_AI --> RDS
    CDN --> S3
```

### MVP Cost-Conscious Alternative (Phase 1–2)
Before high traffic justifies AWS ECS + Multi-AZ RDS baseline fees:
- **Frontend:** Vercel Hobby/Pro.
- **Backend + AI:** Railway / Render / Fly.io (or single AWS Lightsail/EC2 container with Docker Compose).
- **Database:** Neon or Supabase PostgreSQL (with `postgis` & `pgvector` enabled).
- **Redis:** Upstash Serverless Redis.
- **Storage:** Cloudflare R2 (zero egress fees) or AWS S3.
Because everything is containerized (`Dockerfile`) and uses standard PostgreSQL/Redis/S3 protocols, migrating from MVP hosting to full AWS ECS Fargate requires **zero application code rewrites**.

---

## 3. Local Windows Setup Notes (Verified Environment)

- **Detected Installed Tools:** `Node.js v26.13.1`, `npm 11.20.0`, `Python 3.15.2`, `Git 2.56.1`.
- **Note on PowerShell:** Script execution policy blocks `npm.ps1`; use `npm.cmd` / `npx.cmd` in PowerShell.
- **Database & Redis Locally:** Docker Desktop, PostgreSQL, and Redis are not currently installed in PATH. For Phase 1 local execution, either:
  1. Install **Docker Desktop** and run `docker compose -f infrastructure/docker-compose.yml up -d` (recommended—provisions PostgreSQL 16 + PostGIS + pgvector, Redis 7, and MinIO in one command), **OR**
  2. Install PostgreSQL 16 (+ PostGIS StackBuilder) & Memurai/Redis natively on Windows, or connect `.env` to a free Neon/Supabase PostGIS + Upstash Redis dev instance.

---

## 4. CI/CD Pipeline (GitHub Actions)

1. **On Pull Request:**
   - Lint (`eslint`), Typecheck (`tsc --noEmit`), Prisma schema validate (`prisma validate`).
   - Run Backend unit & integration tests (ephemeral PostGIS + Redis service containers).
   - Run Frontend unit tests & Next.js production build check.
   - Security scan (`npm audit`, secret scanning via Gitleaks).
2. **On Merge to `main` (Staging) / Release Tag (Production):**
   - Build & push Docker images (`backend`, `ai-services`) to AWS ECR.
   - Run `npx prisma migrate deploy` as a pre-deploy ECS one-off task.
   - Rolling blue/green deploy on ECS Fargate + Vercel deploy hook.
   - Post-deploy smoke test against `/api/v1/health/ready`.

---

## 5. Domain, TLS & Production Readiness Checklist

- Subdomains: `app.rythumithra.in` (Farmer), `partner.rythumithra.in` (Provider), `admin.rythumithra.in` (Admin), `api.rythumithra.in` (API), `cdn.rythumithra.in` (Media).
- ACM TLS 1.3 certificates enforced with HTTP -> HTTPS 301 redirect and HSTS preload.
- Secrets stored in AWS Secrets Manager / Vercel Encrypted Env Vars (never committed to Git).
- Automated RDS daily snapshots + PITR enabled and verified.

---

## 6. Full-Stack Docker & Git Auto-Deploy Workflow (Vercel + Render)

### A. Run 100% Inside Docker Locally
To run **Postgres + PostGIS + Redis + MinIO + FastAPI AI + NestJS Backend + Next.js Frontend** completely inside Docker containers (without keeping separate terminal prompts open):

```powershell
npm.cmd run docker:up
```
To stop the full Docker stack:
```powershell
npm.cmd run docker:down
```

### B. Push Updates & Auto-Deploy Live (`git push`)
1. **GitHub:** Push the repository to your GitHub repo (`git push -u origin main`). Every push triggers `.github/workflows/ci-cd.yml` to verify packages, Prisma, Jest, Vitest, Next.js build, and `pytest`.
2. **Database & Object Storage:** Create a PostgreSQL 16 database with `postgis` + `vector` (`pgvector`) enabled (e.g., Neon or Supabase), and an S3/Cloudflare R2 bucket.
3. **Backend + AI + Redis (Render Blueprint):** In Render Dashboard → **New → Blueprint**, select your GitHub repository. `render.yaml` provisions `rythumithra-backend`, `rythumithra-ai`, and `rythumithra-redis` with `autoDeploy: true`. Fill in `DATABASE_URL`, `DIRECT_DATABASE_URL`, `S3_*`, `CORS_ORIGINS`, and `APP_URL`.
4. **Frontend (Vercel):** Import the GitHub repository in Vercel, set **Root Directory** to `frontend` (uses `frontend/vercel.json`), and add environment variable `NEXT_PUBLIC_API_BASE_URL=https://<your-render-backend-url>/api/v1`.
5. **Continuous Updates:** After any future code edit, run `git add .`, `git commit -m "..."`, and `git push` — both Vercel and Render automatically build and roll out your changes live.
