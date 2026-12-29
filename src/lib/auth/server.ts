import { and, eq, gt, isNull } from "drizzle-orm";
import { APIError, betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { tanstackStartCookies } from "better-auth/tanstack-start";

import { ensureDefaultWorkspace } from "@/lib/auth/provision-workspace";
import { getDb } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { env } from "@/lib/env/server";

export function isEmailPasswordAuthEnabled(): boolean {
  const isProduction = env.ENV === "production";
  if (isProduction) {
    return false;
  }

  const rawOptIn = env.LOCAL_DEV_EMAIL_PASSWORD_AUTH;
  if (rawOptIn !== undefined) {
    return rawOptIn === "true";
  }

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

async function isEmailAuthorizedForLogin(email: string): Promise<boolean> {
  if (env.ENV !== "production") {
    return true;
  }

  const normalized = email.trim().toLowerCase();
  if (isAgencyAdminEmail(normalized)) {
    return true;
  }

  if (env.ALLOW_INVITED_CLIENT_LOGIN !== "true") {
    return false;
  }

  const db = getDb();
  const nowIso = new Date().toISOString();
  const [invite] = await db
    .select({ id: schema.workspaceInvite.id })
    .from(schema.workspaceInvite)
    .where(
      and(
        eq(schema.workspaceInvite.email, normalized),
        isNull(schema.workspaceInvite.acceptedAt),
        gt(schema.workspaceInvite.expiresAt, nowIso),
      ),
    )
    .limit(1);

  if (invite) {
    return true;
  }

  const [existingUser] = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(schema.user.email, normalized))
    .limit(1);

  if (!existingUser) {
    return false;
  }

  const [membership] = await db
    .select({ id: schema.workspaceMember.id })
    .from(schema.workspaceMember)
    .where(eq(schema.workspaceMember.userId, existingUser.id))
    .limit(1);

  return Boolean(membership);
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
      requireEmailVerification: false,
      async sendResetPassword({ user }) {
        if (!isProd) {
          console.info(`[Better Auth Dev] Password reset requested for ${user.email}`);
        }
      },
    },
    emailVerification: {
      async sendVerificationEmail({ user }) {
        if (!isProd) {
          console.info(`[Better Auth Dev] Verification email requested for ${user.email}`);
        }
      },
    },
    socialProviders,
    trustedOrigins: [env.BETTER_AUTH_URL, "http://localhost:3000", "http://127.0.0.1:3000"].filter(
      Boolean,
    ),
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
          before: async (user) => {
            const allowed = await isEmailAuthorizedForLogin(user.email);
            if (!allowed) {
              throw new APIError("FORBIDDEN", {
                message: "Cogni access is invite-only.",
              });
            }
            return { data: user };
          },
          after: async (user) => {
            if (isAgencyAdminEmail(user.email) || env.ENV !== "production") {
              await ensureDefaultWorkspace(db, user);
            }
          },
        },
      },
      session: {
        create: {
          before: async (session) => {
            if (env.ENV !== "production") {
              return { data: session };
            }

            const [accountUser] = await db
              .select({ email: schema.user.email })
              .from(schema.user)
              .where(eq(schema.user.id, session.userId))
              .limit(1);

            const allowed = accountUser
              ? await isEmailAuthorizedForLogin(accountUser.email)
              : false;
            if (!allowed) {
              throw new APIError("FORBIDDEN", {
                message: "Cogni access is invite-only.",
              });
            }
            return { data: session };
          },
        },
      },
    },
    // tanstackStartCookies() must remain LAST in plugins[].
    plugins: [tanstackStartCookies()],
  });
}

export function getAuth() {
  return createAuth();
}
