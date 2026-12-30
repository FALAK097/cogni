import { createServerFn } from "@tanstack/react-start";

import { listAccessibleWorkspaces } from "@/features/workspaces/server/workspace-lifecycle";
import type { OnboardingFlowState } from "@/features/onboarding-flow/types";
import { getWorkspaceEntitlements } from "@/lib/billing/access";
import { isSelfHostedMode } from "@/lib/billing/plans";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";

export const getOnboardingFlowState = createServerFn({ method: "GET" }).handler(
  async (): Promise<OnboardingFlowState> => {
    const ctx = await requireDashboardContext({ allowInactive: true });

    const workspaces = await listAccessibleWorkspaces();
    const entitlements = await getWorkspaceEntitlements(
      ctx.db,
      workspaces.map((workspace) => workspace.id),
    );

    const activeWorkspace = workspaces.find((workspace) => workspace.id === ctx.workspace.id);
    return {
      onboardingComplete: activeWorkspace?.status === "LIVE",
      selfHosted: isSelfHostedMode(),
      activeWorkspaceId: ctx.workspace.id,
      workspaces: workspaces.map((workspace) => ({
        id: workspace.id,
        name: workspace.name,
        demoSlug: workspace.demoSlug,
        status: workspace.status,
        websiteUrl: workspace.websiteUrl,
        readySourceCount: workspace.readySourceCount,
        qaPairCount: workspace.qaPairCount,
        plan: entitlements.get(workspace.id)?.effectivePlan ?? "NONE",
        latestOnboarding: workspace.latestOnboarding,
      })),
    };
  },
);
