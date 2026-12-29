import { Navigate, createFileRoute } from "@tanstack/react-router";

import { OnboardingWizard } from "@/features/onboarding-flow/components/onboarding-wizard";
import { getOnboardingFlowState } from "@/features/onboarding-flow/server-fn";

type OnboardingSearch = {
  new?: boolean;
  resume?: string;
};

export const Route = createFileRoute("/onboarding")({
  validateSearch: (search: Record<string, unknown>): OnboardingSearch => {
    const isNew =
      search.new === "1" || search.new === 1 || search.new === true || search.new === "true";
    if (typeof search.resume === "string" && search.resume.length <= 128 && search.resume.trim())
      return { resume: search.resume };
    return isNew ? { new: true } : {};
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
  if ((search.resume && !resume) || (flowState.onboardingComplete && !forceNew && !resume))
    return <Navigate to="/inbox" replace />;
  return (
    <OnboardingWizard
      flowState={resume ? { ...flowState, workspaces: [resume] } : flowState}
      forceNew={forceNew}
    />
  );
}
