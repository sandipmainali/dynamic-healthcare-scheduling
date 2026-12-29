import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  DIRECT_URL: z.string().min(1).optional(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  IDEMPOTENCY_HASH_SECRET: z.string().min(32).optional(),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  BREVO_API_KEY: z.string().min(1).optional(),
  BREVO_SENDER_EMAIL: z.string().email().optional(),
  BREVO_SENDER_NAME: z.string().min(1).optional(),
  ESEWA_MERCHANT_CODE: z.string().optional(),
  ESEWA_SECRET: z.string().optional(),
  CRON_SECRET: z.string().optional(),
  HOLD_TTL_SECONDS: z.coerce.number().int().positive().default(600),
  CASH_PAYMENT_GRACE_MINUTES: z.coerce.number().int().min(0).max(1440).default(30),
  REMINDER_LEAD_MINUTES: z.coerce.number().int().positive().default(60),
  NO_SHOW_GRACE_MINUTES: z.coerce.number().int().min(0).max(1440).default(15),
  DEFAULT_TIMEZONE: z.string().default("Asia/Kathmandu"),
});

export type AppEnv = z.infer<typeof schema>;

export function getEnv(): AppEnv {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid environment: ${parsed.error.flatten().fieldErrors.DATABASE_URL ?? "check .env"}`);
  }
  return parsed.data;
}
