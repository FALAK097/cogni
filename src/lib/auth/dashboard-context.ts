import { redirect } from "@tanstack/react-router";
import { getCookie, getRequestHeaders } from "@tanstack/react-start/server";

import { ensureDefaultWorkspace } from "@/lib/auth/provision-workspace";
import { getAuth, isAgencyAdminEmail } from "@/lib/auth/server";
import { getWorkspaceEntitlement, PAID_PLAN_REQUIRED_MESSAGE } from "@/lib/billing/access";
import { getDb } from "@/lib/db/client";

export async function listUserWorkspaces(userId: string) {
  return getDb().query.workspaceMember.findMany({
    where: (member, { eq }) => eq(member.userId, userId),
    orderBy: (member, { asc }) => [asc(member.role), asc(member.createdAt)],
    with: {
      workspace: true,
    },
  });
}

async function fetchSession(headers: Headers) {
  return getAuth().api.getSession({
    headers,
  });
}

type SessionResult = Awaited<ReturnType<typeof fetchSession>>;

// The Request headers object is stable for the lifetime of one request in
// TanStack Start, including SSR server-function calls made from beforeLoad and
// route loaders. Keying by it shares one session lookup per request.
const sessionRequestCache = new WeakMap<Headers, Promise<SessionResult>>();

export async function requireAuth() {
  const headers = getRequestHeaders();
  let pending = sessionRequestCache.get(headers);
  if (!pending) {
    pending = fetchSession(headers).catch((error) => {
      sessionRequestCache.delete(headers);
      throw error;
    });
    sessionRequestCache.set(headers, pending);
  }
  const session = await pending;

  if (!session) {
    throw redirect({ to: "/sign-in" });
  }

  return session;
}

async function resolveDashboardContext() {
  const session = await requireAuth();
  const db = getDb();

  let memberships = await listUserWorkspaces(session.user.id);
  if (memberships.length === 0) {
    await ensureDefaultWorkspace(db, session.user);
    memberships = await listUserWorkspaces(session.user.id);
  }

  const activeWorkspaceId = getCookie("active_workspace_id");
  const membership =
    memberships.find((entry) => entry.workspaceId === activeWorkspaceId) ?? memberships[0];

  if (!membership) {
    throw redirect({ to: "/sign-in" });
  }

  const entitlement = await getWorkspaceEntitlement(db, membership.workspaceId);

  return {
    db,
    entitlement,
    membership,
    memberships,
    isAdmin: isAgencyAdminEmail(session.user.email),
    session,
    workspace: membership.workspace,
  };
}

type DashboardContext = Awaited<ReturnType<typeof resolveDashboardContext>>;

const dashboardContextRequestCache = new WeakMap<Headers, Promise<DashboardContext>>();

export async function requireDashboardContext(options: { allowInactive?: boolean } = {}) {
  const headers = getRequestHeaders();
  let pending = dashboardContextRequestCache.get(headers);
  if (!pending) {
    pending = resolveDashboardContext().catch((error) => {
      dashboardContextRequestCache.delete(headers);
      throw error;
    });
    dashboardContextRequestCache.set(headers, pending);
  }
  const ctx = await pending;

  if (!options.allowInactive && !ctx.entitlement.active) {
    throw new Error(PAID_PLAN_REQUIRED_MESSAGE);
  }

  return ctx;
}
