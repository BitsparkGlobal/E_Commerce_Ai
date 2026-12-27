import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  HOST: z.string().default('127.0.0.1'),
  API_PREFIX: z.string().default('api/v1'),
  APP_URL: z.string().url().default('http://localhost:3000'),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001'),

  DATABASE_URL: z.string().min(1),
  DATABASE_MIGRATION_URL: z.string().optional(),
  DATABASE_POOL_SIZE: z.coerce.number().int().positive().default(10),

  REDIS_HOST: z.string().default('127.0.0.1'),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_DB: z.coerce.number().int().min(0).default(0),
  REDIS_ENABLED: z
    .string()
    .default('false')
    .transform((v) => v === 'true' || v === '1'),

  // Auth & Cryptography
  JWT_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_ISSUER: z.string().default('forme-auth'),
  JWT_AUDIENCE: z.string().default('forme-platform'),
  JWT_EXPIRES_IN: z.string().default('15m'),
  SESSION_SECRET: z.string().min(32),
  OTP_SECRET: z.string().min(32),
  MFA_ENCRYPTION_KEY: z.string().min(32),
  CSRF_SECRET: z.string().min(32).optional(),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),

  // Session & OTP Policies
  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(24),
  REMEMBER_ME_TTL_DAYS: z.coerce.number().int().positive().default(30),
  ADMIN_SESSION_TTL_HOURS: z.coerce.number().int().positive().default(8),
  ADMIN_IDLE_TIMEOUT_MINUTES: z.coerce.number().int().positive().default(30),
  OTP_TTL_MINUTES: z.coerce.number().int().positive().default(5),
  OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().positive().default(60),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  RESET_GRANT_TTL_MINUTES: z.coerce.number().int().positive().default(10),

  // Admin Seed (used by prisma/seed.ts)
  ADMIN_NAME: z.string().optional(),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().optional(),

  // Google OAuth (optional until configured)
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_CALLBACK_URL: z.string().optional(),

  // Email / Hostinger SMTP (Mailpit locally)
  MAIL_PROVIDER: z.enum(['hostinger', 'mailpit', 'smtp']).default('mailpit'),
  SMTP_HOST: z.string().default('127.0.0.1'),
  SMTP_PORT: z.coerce.number().int().positive().default(1025),
  SMTP_SECURE: z
    .string()
    .default('false')
    .transform((v) => v === 'true' || v === '1'),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  MAIL_FROM_NAME: z.string().default('FORME'),
  MAIL_FROM_ADDRESS: z.string().default('no-reply@forme.local'),

  // AI Service Integration
  AI_SERVICE_URL: z.string().url().default('http://127.0.0.1:8000/api/v1'),
  AI_SERVICE_TOKEN: z.string().optional(),

  // Storage (MinIO / S3)
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().default('ecommerce-media'),
  S3_ACCESS_KEY: z.string().optional(),
  S3_SECRET_KEY: z.string().optional(),

  // Search (Meilisearch)
  MEILI_HOST: z.string().optional(),
  MEILI_API_KEY: z.string().optional(),
});

export type EnvConfig = z.infer<typeof envSchema>;
