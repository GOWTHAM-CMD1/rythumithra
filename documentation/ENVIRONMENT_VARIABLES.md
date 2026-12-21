# Environment Variables Specification — RythuMithra

> Never commit real `.env` files with secrets to Git. Commit `.env.example` templates only. Never expose backend/secret keys with `NEXT_PUBLIC_` prefixes.

---

## 1. Backend (`backend/.env`)

| Variable | Required | Example / Format | Purpose |
| :--- | :---: | :--- | :--- |
| `NODE_ENV` | Yes | `development` \| `staging` \| `production` | Runtime mode |
| `PORT` | Yes | `4000` | NestJS HTTP port |
| `APP_URL` | Yes | `http://localhost:4000` | Canonical API URL |
| `CORS_ORIGINS` | Yes | `http://localhost:3000,http://localhost:3001,http://localhost:3002` | Allowed frontend origins |
| `DATABASE_URL` | Yes | `postgresql://postgres:pass@localhost:5432/rythumithra?schema=public` | Pooled PostgreSQL + PostGIS URL |
| `DIRECT_DATABASE_URL` | Yes | `postgresql://postgres:pass@localhost:5432/rythumithra` | Direct URL for Prisma migrations |
| `REDIS_URL` | Yes | `redis://localhost:6379` | Redis cache + BullMQ connection |
| `JWT_ACCESS_SECRET` | Yes | `<64-char-random-hex>` | Signs 15m access tokens |
| `JWT_ACCESS_EXPIRES_IN` | Yes | `15m` | Access token TTL |
| `REFRESH_TOKEN_TTL_DAYS` | Yes | `30` | Refresh token expiry |
| `OTP_HMAC_PEPPER` | Yes | `<64-char-random-hex>` | Pepper for OTP hashing |
| `PII_ENCRYPTION_KEY` | Yes | `<32-byte-base64-key>` | AES-256-GCM envelope key for sensitive PII |
| `COOKIE_DOMAIN` | Prod | `.rythumithra.in` | Shared cookie domain if needed |
| `S3_ENDPOINT` | Yes | `http://localhost:9000` (MinIO) or AWS | Object storage endpoint |
| `S3_REGION` | Yes | `ap-south-1` | Bucket region |
| `S3_BUCKET` | Yes | `rythumithra-media-dev` | Primary bucket name |
| `S3_ACCESS_KEY_ID` | Yes | `<key>` | S3 credentials (IAM role in ECS prod) |
| `S3_SECRET_ACCESS_KEY` | Yes | `<secret>` | S3 secret |
| `AI_SERVICE_URL` | Phase 4 | `http://localhost:8000` | Internal FastAPI URL |
| `AI_INTERNAL_SECRET` | Phase 4 | `<shared-hmac-secret>` | Authenticates NestJS -> FastAPI calls |
| `SMS_PROVIDER` | Phase 1+ | `console` \| `msg91` \| `twilio` | `console` in local dev |
| `SMS_API_KEY` | Prod | `<provider-key>` | SMS OTP gateway |
| `EMAIL_PROVIDER` | Phase 1+ | `console` \| `ses` \| `resend` | Transactional email |
| `FCM_PROJECT_ID` | Phase 1+ | `<firebase-project>` | Push notifications |
| `RAZORPAY_KEY_ID` | Phase 2 | `<rzp_key>` | Payments gateway |
| `RAZORPAY_KEY_SECRET` | Phase 2 | `<rzp_secret>` | Payments secret |
| `RAZORPAY_WEBHOOK_SECRET` | Phase 2 | `<rzp_webhook_secret>` | Webhook HMAC validation |
| `WEATHER_API_KEY` | Phase 3 | `<openweather-or-imd-key>` | Weather forecasts |
| `MAPS_API_KEY` | Phase 2 | `<google-or-mappls-key>` | Server-side geocoding |
| `SENTRY_DSN` | Staging/Prod | `https://...@sentry.io/...` | Error monitoring |

---

## 2. Frontend Apps (`frontend/*/.env.local`)

| Variable | Required | Example | Purpose |
| :--- | :---: | :--- | :--- |
| `NEXT_PUBLIC_API_BASE_URL` | Yes | `http://localhost:4000/api/v1` | Backend API base |
| `NEXT_PUBLIC_APP_PORTAL` | Yes | `farmer` \| `provider` \| `admin` | Active portal identifier |
| `NEXT_PUBLIC_DEFAULT_LOCALE` | Yes | `en` | Default UI language (`en`, `te`, `hi`) |
| `NEXT_PUBLIC_MAPS_PUBLIC_KEY` | Phase 2 | `<restricted-browser-key>` | Domain-restricted map tiles |
| `NEXT_PUBLIC_SENTRY_DSN` | Prod | `https://...` | Client error tracking |

---

## 3. AI Services (`ai-services/.env`)

| Variable | Required | Example | Purpose |
| :--- | :---: | :--- | :--- |
| `PORT` | Yes | `8000` | FastAPI port |
| `DATABASE_URL` | Yes | `postgresql://...` | PostgreSQL + `pgvector` connection |
| `GEMINI_API_KEY` | Phase 4 | `<google-gemini-key>` | Gemini LLM / Vision / Audio |
| `AI_INTERNAL_SECRET` | Phase 4 | `<shared-hmac-secret>` | Verifies NestJS internal caller |
| `CONFIDENCE_ESCALATION_THRESHOLD` | Phase 4 | `0.65` | Auto-escalation cutoff |
