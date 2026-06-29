import 'dotenv/config';
import { z } from 'zod';

const booleanEnv = z.preprocess((value) => {
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true') return true;
    if (normalized === 'false') return false;
  }
  return value;
}, z.boolean());

const commaSeparatedUrlsEnv = z
  .string()
  .optional()
  .transform((value, ctx) => {
    if (!value?.trim()) {
      return [];
    }

    const origins = value
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);

    for (const origin of origins) {
      if (!z.string().url().safeParse(origin).success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Invalid URL in CORS_EXTRA_ORIGINS: ${origin}`,
        });
        return z.NEVER;
      }
    }

    return origins;
  });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  API_VERSION: z.string().default('v1'),
  MONGODB_URI: z.string().min(1),
  CORS_ORIGIN: z.string().url().default('http://localhost:5173'),
  CORS_EXTRA_ORIGINS: commaSeparatedUrlsEnv,
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(1),

  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  COOKIE_SECRET: z.string().min(32, 'COOKIE_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRES_IN_SECONDS: z.coerce.number().int().positive().default(900),
  JWT_REFRESH_EXPIRES_IN_SECONDS: z
    .coerce.number()
    .int()
    .positive()
    .default(604800),

  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
  GOOGLE_CALLBACK_URL: z.string().url(),
  FRONTEND_URL: z.string().url(),

  TWILIO_ACCOUNT_SID: z.string().min(1),
  TWILIO_AUTH_TOKEN: z.string().min(1),
  TWILIO_PHONE_NUMBER: z.string().min(8),

  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().positive(),
  SMTP_USER: z.string().min(1),
  SMTP_PASS: z.string().min(1),
  SMTP_SECURE: booleanEnv,
  SMTP_FROM: z.string().min(1),

  RAZORPAY_KEY_ID: z.string().min(1),
  RAZORPAY_KEY_SECRET: z.string().min(1),
  RAZORPAY_WEBHOOK_SECRET: z.string().min(1),

  SHIPROCKET_BASE_URL: z.string().url(),
  SHIPROCKET_EMAIL: z.string().min(1),
  SHIPROCKET_PASSWORD: z.string().min(1),
  SHIPROCKET_WEBHOOK_SECRET: z.string().min(1).optional(),
  SHIPROCKET_WEBHOOK_API_KEY: z.string().min(1).optional(),

  CLOUDINARY_CLOUD_NAME: z.string().min(1).optional(),
  CLOUDINARY_API_KEY: z.string().min(1).optional(),
  CLOUDINARY_API_SECRET: z.string().min(1).optional(),

  ORDER_TAX_RATE: z.coerce.number().min(0).max(1).default(0.18),
  ORDER_FREE_SHIPPING_THRESHOLD: z
    .coerce.number()
    .nonnegative()
    .default(500)
    .transform((value) => Math.round(value * 100)),
  ORDER_FLAT_SHIPPING_FEE: z
    .coerce.number()
    .nonnegative()
    .default(100)
    .transform((value) => Math.round(value * 100)),
  WEBHOOK_MAX_AGE_SECONDS: z.coerce.number().int().positive().default(900),
  IDEMPOTENCY_RECORD_TTL_SECONDS: z.coerce.number().int().positive().default(86400),
}).superRefine((value, ctx) => {
  if (!value.SHIPROCKET_WEBHOOK_SECRET && !value.SHIPROCKET_WEBHOOK_API_KEY) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['SHIPROCKET_WEBHOOK_API_KEY'],
      message:
        'Provide SHIPROCKET_WEBHOOK_API_KEY or SHIPROCKET_WEBHOOK_SECRET for Shiprocket webhook verification',
    });
  }
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid environment configuration:\n${issues}`);
}

export const env = parsed.data;
