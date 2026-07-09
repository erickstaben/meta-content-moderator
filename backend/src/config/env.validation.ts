import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1),
  DEFAULT_TENANT_SLUG: z.string().min(1).default('default'),
  REDIS_URL: z.string().min(1).default('redis://localhost:6380'),
  S3_ENDPOINT: z.string().url().default('http://localhost:9000'),
  S3_BUCKET: z.string().min(1).default('meta-media'),
  S3_ACCESS_KEY: z.string().min(1).default('minioadmin'),
  S3_SECRET_KEY: z.string().min(1).default('minioadmin'),
  S3_REGION: z.string().default('us-east-1'),
  FRONTEND_URL: z.string().url(),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  JWT_SECRET: z.string().min(16),
  JWT_EXPIRES_IN: z.string().default('1d'),
  INSTAGRAM_CLIENT_ID: z.string().min(1),
  INSTAGRAM_CLIENT_SECRET: z.string().min(1),
  INSTAGRAM_REDIRECT_URI: z.string().url(),
  META_WEBHOOK_VERIFY_TOKEN: z.string().min(1).optional(),
  INGESTION_SYNC_ENABLED: z.enum(['true', 'false']).default('true'),
  MOCK_ANALYZER_ENABLED: z.enum(['true', 'false']).default('true'),
  TOKEN_REFRESH_ENABLED: z.enum(['true', 'false']).default('true'),
  ANALYZER_API_KEY: z.string().min(8).optional(),
});

export type EnvConfig = z.infer<typeof envSchema>;
