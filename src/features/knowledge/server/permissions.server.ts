import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { canManageWorkspace } from "@/lib/auth/permissions";

export async function requireKnowledgeManager() {
  const ctx = await requireDashboardContext();
  if (!canManageWorkspace(ctx.membership.role))
    throw new Error("Only workspace owners can manage knowledge.");
  return ctx;
}
