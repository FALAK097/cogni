import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders, setCookie } from "@tanstack/react-start/server";
import { z } from "zod";

import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { getAuth, isEmailPasswordAuthEnabled } from "@/lib/auth/server";
import { env } from "@/lib/env/server";

export const getPublicAuthFlags = createServerFn({ method: "GET" }).handler(async () => {
  return {
    googleEnabled: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    emailPasswordEnabled: isEmailPasswordAuthEnabled(),
    isProduction: env.ENV === "production",
  };
});

export const getAppShellSession = createServerFn({ method: "GET" }).handler(async () => {
  const ctx = await requireDashboardContext();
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
    const ctx = await requireDashboardContext();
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
