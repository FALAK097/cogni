import { z } from "zod";

import { readWorkerEnv } from "@/lib/cloudflare/bindings";

const serverEnvShape = {
  ENV: z.enum(["development", "production"]).default("development"),
  DATABASE_URL: z.string().min(1).optional(),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
  APP_ROOT_DOMAIN: z.string().min(1).default("cogni.morrowoodstudio.dev"),
  ADMIN_ALLOWLIST_EMAILS: z.string().min(1).default("galafalak09@gmail.com"),
  ALLOW_INVITED_CLIENT_LOGIN: z.enum(["true", "false"]).default("false"),
  SELF_HOSTED: z.enum(["true", "false"]).default("false"),
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  AUTH_EMAIL_FROM: z.string().trim().min(3).default("Cogni <no-reply@cogni.morrowoodstudio.dev>"),
  PLATFORM_EMAIL_REPLY_TO: z.email().default("hello@morrowoodstudio.dev"),
  DODO_PAYMENTS_API_KEY: z.string().min(1).optional(),
  DODO_PAYMENTS_WEBHOOK_KEY: z.string().min(1).optional(),
  DODO_PAYMENTS_ENVIRONMENT: z.enum(["test_mode", "live_mode"]).default("test_mode"),
  DODO_STARTER_MONTHLY_PRODUCT_ID: z.string().min(1).optional(),
  DODO_STARTER_ANNUAL_PRODUCT_ID: z.string().min(1).optional(),
  DODO_GROWTH_MONTHLY_PRODUCT_ID: z.string().min(1).optional(),
  DODO_GROWTH_ANNUAL_PRODUCT_ID: z.string().min(1).optional(),
  LOCAL_DEV_EMAIL_PASSWORD_AUTH: z.string().optional(),
  UPLOAD_STORAGE: z.enum(["local", "r2"]).optional(),
  CLOUDFLARE_ACCOUNT_ID: z.string().min(1).optional(),
  CLOUDFLARE_API_TOKEN: z.string().min(1).optional(),
  INGESTION_SHARED_SECRET: z.string().min(32).optional(),
  INGESTION_RECLAIM_STALE: z.enum(["true", "false"]).default("true"),
  R2_BUCKET_NAME: z.string().min(1).optional(),
  R2_ACCESS_KEY_ID: z.string().min(1).optional(),
  R2_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  OPENAI_API_KEY: z.string().min(1).optional(),
  OPENROUTER_API_KEY: z.string().min(1).optional(),
  OPENROUTER_FREE_MODEL: z.string().min(1).default("openrouter/free"),
  FIRECRAWL_API_KEY: z.string().min(1).optional(),
  CONTEXT_DEV_API_KEY: z.string().min(1).optional(),
  COMPOSIO_API_KEY: z.string().min(1).optional(),
  COMPOSIO_CONSUMER_API_KEY: z.string().min(1).optional(),
  COMPOSIO_WEBHOOK_SECRET: z.string().min(16).optional(),
  CRON_SECRET: z.string().min(16).optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  RESEND_FROM_EMAIL: z.string().min(3).optional(),
  RESEND_REPLY_TO: z.email().default("galafalak09@gmail.com"),
  RESEND_WEBHOOK_SECRET: z.string().min(1).optional(),
};

const serverEnvSchema = z.object(serverEnvShape);

export type ServerEnv = z.infer<typeof serverEnvSchema>;

const skipValidationDefaults: Partial<Record<keyof ServerEnv, string>> = {
  ENV: "development",
  APP_ROOT_DOMAIN: "cogni.morrowoodstudio.dev",
  ADMIN_ALLOWLIST_EMAILS: "galafalak09@gmail.com",
  ALLOW_INVITED_CLIENT_LOGIN: "false",
  SELF_HOSTED: "false",
  AUTH_EMAIL_FROM: "Cogni <no-reply@cogni.morrowoodstudio.dev>",
  PLATFORM_EMAIL_REPLY_TO: "hello@morrowoodstudio.dev",
  DODO_PAYMENTS_ENVIRONMENT: "test_mode",
  INGESTION_RECLAIM_STALE: "true",
  OPENROUTER_FREE_MODEL: "openrouter/free",
  RESEND_REPLY_TO: "galafalak09@gmail.com",
};

function readRawRuntimeEnv(
  workerEnv: Record<string, unknown> | undefined,
): Record<string, string | undefined> {
  const merged: Record<string, string | undefined> = {};

  if (workerEnv) {
    for (const [key, value] of Object.entries(workerEnv)) {
      if (typeof value === "string" && value !== "") {
        merged[key] = value;
      }
    }
  }

  if (typeof process !== "undefined" && process.env) {
    for (const [key, value] of Object.entries(process.env)) {
      if (typeof value === "string" && value !== "" && merged[key] === undefined) {
        merged[key] = value;
      }
    }
  }

  return merged;
}

function validateEnv(raw: Record<string, string | undefined>): ServerEnv {
  if (
    raw.SKIP_ENV_VALIDATION ||
    (typeof process !== "undefined" && process.env?.SKIP_ENV_VALIDATION)
  ) {
    const partial: Record<string, string | undefined> = { ...skipValidationDefaults };
    for (const key of Object.keys(serverEnvShape)) {
      if (raw[key] !== undefined) {
        partial[key] = raw[key];
      }
    }
    return partial as ServerEnv;
  }

  const parsed = serverEnvSchema.safeParse(raw);
  if (!parsed.success) {
    console.error("Invalid environment variables:", parsed.error.issues);
    throw new Error("Invalid environment variables");
  }
  return parsed.data;
}

// Keyed by the Worker env object (stable per isolate), so the schema is parsed
// once instead of on every `env.X` read. Different env objects (tests, other
// isolates) get their own entry; without a Worker env we validate uncached so
// process.env changes are never stale.
const validatedEnvCache = new WeakMap<object, ServerEnv>();

function resolveValidatedEnv(): ServerEnv {
  const workerEnv = readWorkerEnv();
  if (!workerEnv) {
    return validateEnv(readRawRuntimeEnv(undefined));
  }

  const cached = validatedEnvCache.get(workerEnv);
  if (cached) {
    return cached;
  }

  const validated = validateEnv(readRawRuntimeEnv(workerEnv as Record<string, unknown>));
  validatedEnvCache.set(workerEnv, validated);
  return validated;
}

export const env: ServerEnv = new Proxy({} as ServerEnv, {
  get(_target, property) {
    if (typeof property !== "string" || !(property in serverEnvShape)) {
      return undefined;
    }
    return resolveValidatedEnv()[property as keyof ServerEnv];
  },
  has(_target, property) {
    return typeof property === "string" && property in serverEnvShape;
  },
  ownKeys() {
    return Object.keys(serverEnvShape);
  },
  getOwnPropertyDescriptor(_target, property) {
    if (typeof property !== "string" || !(property in serverEnvShape)) {
      return undefined;
    }
    return {
      configurable: true,
      enumerable: true,
      writable: false,
      value: resolveValidatedEnv()[property as keyof ServerEnv],
    };
  },
});
