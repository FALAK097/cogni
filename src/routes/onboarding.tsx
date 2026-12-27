import { useState } from "react";
import { Navigate, createFileRoute } from "@tanstack/react-router";

import { OnboardingWizard } from "@/features/onboarding-flow/components/onboarding-wizard";
import { getOnboardingFlowState } from "@/features/onboarding-flow/server-fn";

type OnboardingSearch = {
  new?: boolean;
};

export const Route = createFileRoute("/onboarding")({
  validateSearch: (search: Record<string, unknown>): OnboardingSearch => {
    const isNew =
      search.new === "1" || search.new === 1 || search.new === true || search.new === "true";
    return isNew ? { new: true } : {};
  },
  loader: () => getOnboardingFlowState(),
  component: OnboardingRoute,
});

function OnboardingRoute() {
  const flowState = Route.useLoaderData();
  const search = Route.useSearch();
  const forceNew = Boolean(search.new);
  const [redirect] = useState<"/inbox" | null>(() => {
    if (!flowState.isAdmin) return "/inbox";
    if (flowState.onboardingComplete && !forceNew) return "/inbox";
    return null;
  });

  if (redirect) {
    return <Navigate to={redirect} replace />;
  }

  return <OnboardingWizard flowState={flowState} forceNew={forceNew} />;
}
