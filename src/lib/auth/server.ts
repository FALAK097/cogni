import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { emailOTP } from "better-auth/plugins";
import { tanstackStartCookies } from "better-auth/tanstack-start";

import { ensureDefaultWorkspace } from "@/lib/auth/provision-workspace";
import { getDb } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { sendAuthEmail } from "@/lib/email/send-auth-email";
import { sendPasswordChangedEmail, sendWelcomeEmailIfNeeded } from "@/lib/email/lifecycle";
import { readWorkerEnv } from "@/lib/cloudflare/bindings";
import { env } from "@/lib/env/server";

export function isEmailPasswordAuthEnabled(): boolean {
  return true;
}

export function getAdminAllowlistEmails(): string[] {
  const raw = env.ADMIN_ALLOWLIST_EMAILS || "galafalak09@gmail.com";
  return raw
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

export function isAgencyAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return getAdminAllowlistEmails().includes(email.trim().toLowerCase());
}

function createAuth() {
  const db = getDb();

  const socialProviders: Record<string, { clientId: string; clientSecret: string }> = {};
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    socialProviders.google = {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    };
  }

  const isProd = env.ENV === "production";
  const trustedOrigins = [
    env.BETTER_AUTH_URL,
    "http://localhost:3000",
    "http://127.0.0.1:3000",
  ].filter((origin): origin is string => Boolean(origin));

  return betterAuth({
    appName: "Cogni",
    baseURL: env.BETTER_AUTH_URL || "https://cogni.morrowoodstudio.dev",
    secret: env.BETTER_AUTH_SECRET || "cogni-build-fixture-secret-not-for-runtime-2026",
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema,
    }),
    emailAndPassword: {
      enabled: isEmailPasswordAuthEnabled(),
      requireEmailVerification: true,
      autoSignIn: false,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: false,
      onPasswordReset: async ({ user: resetUser }) => {
        await sendPasswordChangedEmail(db, resetUser).catch(() => {});
      },
    },
    emailVerification: {
      autoSignInAfterVerification: true,
      sendOnSignUp: true,
      sendOnSignIn: false,
      afterEmailVerification: async (verifiedUser) => {
        await sendWelcomeEmailIfNeeded(db, verifiedUser).catch(() => {});
      },
    },
    socialProviders,
    trustedOrigins,
    session: {
      cookieCache: {
        enabled: true,
        maxAge: 300,
      },
    },
    advanced: {
      useSecureCookies: isProd,
      cookiePrefix: "ba",
      defaultCookieAttributes: {
        secure: isProd,
        sameSite: "lax",
        httpOnly: true,
      },
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip"],
      },
    },
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await ensureDefaultWorkspace(db, user);
            if (user.emailVerified) {
              await sendWelcomeEmailIfNeeded(db, user).catch(() => {});
            }
          },
        },
      },
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 600,
        allowedAttempts: 5,
        storeOTP: isProd ? "hashed" : "plain",
        overrideDefaultEmailVerification: true,
        sendVerificationOnSignUp: true,
        changeEmail: { enabled: false },
        rateLimit: {
          window: 60,
          max: 5,
        },
        async sendVerificationOTP({ email, otp, type }) {
          await sendAuthEmail({ to: email, otp, type });
        },
      }),
      // tanstackStartCookies() must remain LAST in plugins[].
      tanstackStartCookies(),
    ],
  });
}

type AuthInstance = ReturnType<typeof createAuth>;

// Better Auth instance construction is expensive (adapter over the full schema,
// plugin setup, hook closures). The Worker env object is stable for an isolate,
// so cache the instance per env object and rebuild if the auth base URL changes.
const authCache = new WeakMap<object, { baseURL: string; auth: AuthInstance }>();

export function getAuth(): AuthInstance {
  const workerEnv = readWorkerEnv();
  if (!workerEnv) {
    return createAuth();
  }

  const baseURL = env.BETTER_AUTH_URL || "https://cogni.morrowoodstudio.dev";
  const cached = authCache.get(workerEnv);
  if (cached && cached.baseURL === baseURL) {
    return cached.auth;
  }

  const auth = createAuth();
  authCache.set(workerEnv, { baseURL, auth });
  return auth;
}
