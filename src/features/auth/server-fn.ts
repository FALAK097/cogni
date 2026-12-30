import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders, setCookie } from "@tanstack/react-start/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { requireAuth, requireDashboardContext } from "@/lib/auth/dashboard-context";
import { getAuth, isEmailPasswordAuthEnabled } from "@/lib/auth/server";
import { getDb } from "@/lib/db/client";
import { account as accountTable, user as userTable } from "@/lib/db/schema";
import { env } from "@/lib/env/server";

export type AccountSecurity = {
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  providers: string[];
  hasPassword: boolean;
};

export const getPublicAuthFlags = createServerFn({ method: "GET" }).handler(async () => {
  return {
    googleEnabled: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    emailPasswordEnabled: isEmailPasswordAuthEnabled(),
    isProduction: env.ENV === "production",
  };
});

export const getAppShellSession = createServerFn({ method: "GET" }).handler(async () => {
  const ctx = await requireDashboardContext({ allowInactive: true });
  const workspaces = ctx.memberships
    .map((m) => ({
      id: m.workspace.id,
      name: m.workspace.name,
      slug: m.workspace.slug,
      logo: m.workspace.logo,
      status: m.workspace.status,
      tradeVertical: m.workspace.tradeVertical,
      avatarSeed: m.workspace.avatarSeed,
      role: m.role,
    }))
    .sort((a, b) => {
      if (a.id === ctx.workspace.id) return -1;
      if (b.id === ctx.workspace.id) return 1;
      return a.name.localeCompare(b.name);
    });
  return {
    user: {
      id: ctx.session.user.id,
      name: ctx.session.user.name,
      email: ctx.session.user.email,
      image: ctx.session.user.image ?? null,
    },
    isAdmin: ctx.isAdmin,
    billing: {
      selfHosted: ctx.entitlement.selfHosted,
      effectivePlan: ctx.entitlement.effectivePlan,
      active: ctx.entitlement.active,
    },
    activeWorkspace: {
      id: ctx.workspace.id,
      name: ctx.workspace.name,
      slug: ctx.workspace.slug,
      logo: ctx.workspace.logo,
      brandColor: ctx.workspace.brandColor,
      status: ctx.workspace.status,
      tradeVertical: ctx.workspace.tradeVertical,
      demoSlug: ctx.workspace.demoSlug,
      avatarSeed: ctx.workspace.avatarSeed,
    },
    workspaces,
  };
});

export const switchActiveWorkspace = createServerFn({ method: "POST" })
  .validator(z.object({ workspaceId: z.string().min(1) }))
  .handler(async ({ data }) => {
    const ctx = await requireDashboardContext({ allowInactive: true });
    const match = ctx.memberships.find((m) => m.workspaceId === data.workspaceId);
    if (!match) {
      throw new Error("Workspace access denied.");
    }

    setCookie("active_workspace_id", match.workspaceId, {
      httpOnly: true,
      sameSite: "lax",
      secure: env.ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return { ok: true, workspaceId: match.workspaceId };
  });

export const getOptionalSession = createServerFn({ method: "GET" }).handler(async () => {
  const headers = getRequestHeaders();
  const session = await getAuth().api.getSession({ headers });
  return session
    ? {
        userId: session.user.id,
        email: session.user.email,
        name: session.user.name,
      }
    : null;
});

export const getAccountSecurity = createServerFn({ method: "GET" }).handler(
  async (): Promise<AccountSecurity> => {
    const session = await requireAuth();
    const db = getDb();

    const userRows = await db
      .select({
        name: userTable.name,
        email: userTable.email,
        emailVerified: userTable.emailVerified,
        image: userTable.image,
      })
      .from(userTable)
      .where(eq(userTable.id, session.user.id))
      .limit(1);
    const userRow = userRows[0];
    const accounts = await db
      .select({
        providerId: accountTable.providerId,
        password: accountTable.password,
      })
      .from(accountTable)
      .where(eq(accountTable.userId, session.user.id));

    const providers = [...new Set(accounts.map((entry) => entry.providerId))].sort((a, b) =>
      a.localeCompare(b),
    );

    return {
      name: userRow?.name ?? session.user.name,
      email: userRow?.email ?? session.user.email,
      emailVerified: Boolean(userRow?.emailVerified ?? session.user.emailVerified),
      image: userRow?.image ?? session.user.image ?? null,
      providers,
      hasPassword: accounts.some(
        (entry) => entry.providerId === "credential" && Boolean(entry.password),
      ),
    };
  },
);
