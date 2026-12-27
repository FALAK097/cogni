import { createServerFn } from "@tanstack/react-start";

import { listAgencyWorkspaces } from "@/features/agency/server-fn";
import type { OnboardingFlowState } from "@/features/onboarding-flow/types";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";

export const getOnboardingFlowState = createServerFn({ method: "GET" }).handler(
  async (): Promise<OnboardingFlowState> => {
    const ctx = await requireDashboardContext();

    if (!ctx.isAdmin) {
      return {
        isAdmin: false,
        onboardingComplete: false,
        activeWorkspaceId: ctx.workspace.id,
        workspaces: [],
      };
    }

    const workspaces = await listAgencyWorkspaces();

    return {
      isAdmin: true,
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
