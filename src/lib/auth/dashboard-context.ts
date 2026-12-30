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

export async function requireAuth() {
  const headers = getRequestHeaders();
  const session = await getAuth().api.getSession({
    headers,
  });

  if (!session) {
    throw redirect({ to: "/sign-in" });
  }

  return session;
}

export async function requireDashboardContext(options: { allowInactive?: boolean } = {}) {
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
  if (!options.allowInactive && !entitlement.active) {
    throw new Error(PAID_PLAN_REQUIRED_MESSAGE);
  }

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
