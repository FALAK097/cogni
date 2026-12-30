import { eq, inArray } from "drizzle-orm";

import { effectiveWorkspacePlan, isSelfHostedMode, type WorkspacePlan } from "@/lib/billing/plans";
import type { Db } from "@/lib/db/client";
import { workspaceSubscription } from "@/lib/db/schema";

export const PAID_PLAN_REQUIRED_MESSAGE = "Activate a paid plan to use this workspace.";

export type WorkspaceEntitlement = {
  selfHosted: boolean;
  effectivePlan: WorkspacePlan;
  active: boolean;
};

function buildEntitlement(plan: WorkspacePlan, selfHosted: boolean): WorkspaceEntitlement {
  return {
    selfHosted,
    effectivePlan: plan,
    active: selfHosted || plan !== "NONE",
  };
}

export async function getWorkspaceEntitlement(
  db: Db,
  workspaceId: string,
): Promise<WorkspaceEntitlement> {
  const [subscription] = await db
    .select()
    .from(workspaceSubscription)
    .where(eq(workspaceSubscription.workspaceId, workspaceId))
    .limit(1);
  return buildEntitlement(effectiveWorkspacePlan(subscription), isSelfHostedMode());
}

export async function getWorkspaceEntitlements(
  db: Db,
  workspaceIds: string[],
): Promise<Map<string, WorkspaceEntitlement>> {
  const result = new Map<string, WorkspaceEntitlement>();
  const selfHosted = isSelfHostedMode();
  if (workspaceIds.length === 0) return result;

  const subscriptions = await db
    .select()
    .from(workspaceSubscription)
    .where(inArray(workspaceSubscription.workspaceId, workspaceIds));
  const byWorkspace = new Map(subscriptions.map((sub) => [sub.workspaceId, sub]));

  for (const workspaceId of workspaceIds) {
    result.set(
      workspaceId,
      buildEntitlement(effectiveWorkspacePlan(byWorkspace.get(workspaceId)), selfHosted),
    );
  }
  return result;
}
