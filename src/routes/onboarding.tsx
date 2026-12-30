import { Navigate, createFileRoute } from "@tanstack/react-router";

import { OnboardingWizard } from "@/features/onboarding-flow/components/onboarding-wizard";
import { getOnboardingFlowState } from "@/features/onboarding-flow/server-fn";

type OnboardingSearch = {
  new?: boolean;
  resume?: string;
  step?: "activate" | "publish";
};

export const Route = createFileRoute("/onboarding")({
  validateSearch: (search: Record<string, unknown>): OnboardingSearch => {
    const isNew =
      search.new === "1" || search.new === 1 || search.new === true || search.new === "true";
    const step = search.step === "activate" || search.step === "publish" ? search.step : undefined;
    if (typeof search.resume === "string" && search.resume.length <= 128 && search.resume.trim()) {
      return { resume: search.resume, ...(step ? { step } : {}) };
    }
    return {
      ...(isNew ? { new: true } : {}),
      ...(step ? { step } : {}),
    };
  },
  loaderDeps: ({ search }) => ({ resume: search.resume }),
  loader: () => getOnboardingFlowState(),
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: OnboardingRoute,
});

function OnboardingRoute() {
  const flowState = Route.useLoaderData();
  const search = Route.useSearch();
  const forceNew = Boolean(search.new);
  const resume = flowState.workspaces.find(
    (entry) => entry.id === search.resume && entry.latestOnboarding,
  );
  const resumedPlanActive =
    resume !== undefined && (flowState.selfHosted || resume.plan !== "NONE");

  if (resume && resume.status === "LIVE" && resumedPlanActive) {
    return <Navigate to="/inbox" replace />;
  }
  if (search.resume && !resume) {
    return <Navigate to="/inbox" replace />;
  }
  if (flowState.onboardingComplete && !forceNew && !resume) {
    const activeWorkspace = flowState.workspaces.find(
      (entry) => entry.id === flowState.activeWorkspaceId,
    );
    const activePlan = flowState.selfHosted || activeWorkspace?.plan !== "NONE";
    return <Navigate to={activePlan ? "/inbox" : "/billing"} replace />;
  }
  return (
    <OnboardingWizard
      flowState={resume ? { ...flowState, workspaces: [resume] } : flowState}
      forceNew={forceNew}
      initialStepRequest={search.step}
    />
  );
}
