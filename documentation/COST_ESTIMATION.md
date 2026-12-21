# Infrastructure Cost Estimation — RythuMithra

> **Disclaimer:** All figures below are **indicative engineering estimates** (USD/month and approximate INR equivalents at ~₹85/USD) based on standard public cloud list pricing. They are **not official vendor quotations**. Actual spend varies with media volume, SMS/OTP traffic, AI token volume, and reserved-instance commitments.

---

## Stage-by-Stage Monthly Cost Breakdown

| Component | 1. Development | 2. Initial MVP (0–5K users) | 3. Small Production (5K–25K users) | 4. Growing Base (25K–150K users) | 5. Large Scale (150K–1M+ users) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Frontend Hosting (Vercel)** | \$0 (Hobby/Local) | \$20 (Pro) | \$40–\$60 | \$100–\$200 | \$400–\$1,000+ |
| **Backend & Workers (Compute)** | \$0 (Local) | \$15–\$30 (Railway/Fly/1 container) | \$90–\$160 (AWS ECS Fargate 2 tasks) | \$350–\$700 (Auto-scaled ECS) | \$1,500–\$3,500+ |
| **AI Service & LLM/Voice APIs** | \$0–\$5 (Free tier) | \$20–\$50 (Gemini API pay-as-you-go) | \$100–\$250 (FastAPI + Gemini) | \$450–\$1,200 | \$2,000–\$6,000+ |
| **PostgreSQL + PostGIS** | \$0 (Docker/Neon Free) | \$19–\$35 (Managed Neon/RDS Micro) | \$90–\$160 (RDS `db.t4g.medium`) | \$350–\$650 (Multi-AZ + Read Replica) | \$1,400–\$3,000+ |
| **Redis (Cache + BullMQ)** | \$0 (Docker/Upstash) | \$0–\$10 (Upstash/Small) | \$25–\$50 (ElastiCache) | \$90–\$180 | \$300–\$700 |
| **Object Storage + CDN** | \$0 (MinIO local) | \$5–\$15 (R2/S3) | \$20–\$45 (S3 + CloudFront) | \$80–\$200 | \$400–\$1,000+ |
| **SMS OTP / Maps / Weather / Sentry** | \$0 (Console/Free) | \$25–\$60 | \$120–\$300 (SMS scales w/ logins) | \$400–\$950 | \$1,500–\$4,000+ |
| **Estimated Total (USD / mo)** | **\$0 – \$5** | **\$104 – \$220** | **\$485 – \$1,025** | **\$1,820 – \$4,080** | **\$7,500 – \$19,200+** |
| **Approx. INR / mo** | **₹0 – ₹425** | **₹8,800 – ₹18,700** | **₹41,000 – ₹87,000** | **₹1.55L – ₹3.47L** | **₹6.37L – ₹16.3L+** |

---

## Cost Optimization Controls

1. **SMS OTP Optimization:** Long-lived refresh tokens (30 days) minimize daily OTP SMS costs (often the #1 hidden MVP expense in India).
2. **Storage & Bandwidth:** Client-side image compression before S3 upload + Cloudflare R2 / CloudFront caching cuts storage & egress costs by 60%+.
3. **AI Token Governance:** Cache common regional crop FAQs in Redis before hitting Gemini; compress crop photos to max `1024px` before vision inference.
4. **Weather & Market Polling:** Fetch weather per 10km spatial grid cell (shared by all farmers in that grid) rather than per-user API calls.
