import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  APP_URL: z.string().url().default('http://localhost:4000'),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  OTP_HMAC_PEPPER: z.string().min(16),
  PII_ENCRYPTION_KEY: z.string().min(16),
  S3_ENDPOINT: z.string().default('http://localhost:9000'),
  S3_REGION: z.string().default('ap-south-1'),
  S3_BUCKET: z.string().default('rythumithra-media-dev'),
  S3_ACCESS_KEY_ID: z.string().default('rythumithra_minio'),
  S3_SECRET_ACCESS_KEY: z.string().default('rythumithra_minio_secret'),
  SMS_PROVIDER: z.enum(['console', 'msg91', 'twilio']).default('console'),
  EMAIL_PROVIDER: z.enum(['console', 'ses', 'resend']).default('console'),
  AI_SERVICE_URL: z.string().url().default('http://localhost:8000'),
  AI_INTERNAL_SECRET: z.string().default('dev_internal_ai_secret_change_in_prod'),
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cachedEnv) return cachedEnv;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}
