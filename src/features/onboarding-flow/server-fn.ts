import { createServerFn } from "@tanstack/react-start";

import { listAccessibleWorkspaces } from "@/features/workspaces/server/workspace-lifecycle";
import type { OnboardingFlowState } from "@/features/onboarding-flow/types";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";

export const getOnboardingFlowState = createServerFn({ method: "GET" }).handler(
  async (): Promise<OnboardingFlowState> => {
    const ctx = await requireDashboardContext();

    const workspaces = await listAccessibleWorkspaces();

    return {
      onboardingComplete: workspaces.some((workspace) => workspace.status === "LIVE"),
      activeWorkspaceId: ctx.workspace.id,
      workspaces: workspaces.map((workspace) => ({
        id: workspace.id,
        name: workspace.name,
        demoSlug: workspace.demoSlug,
        status: workspace.status,
        websiteUrl: workspace.websiteUrl,
        readySourceCount: workspace.readySourceCount,
        qaPairCount: workspace.qaPairCount,
        latestOnboarding: workspace.latestOnboarding,
      })),
    };
  },
);
