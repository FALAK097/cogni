import { createFileRoute } from "@tanstack/react-router";

import { listIntegrations, listToolPolicies } from "@/features/integrations/actions/server-fn";
import { IntegrationsPage } from "@/features/integrations/components/integrations-page";

export const Route = createFileRoute("/_app/integrations")({
  loader: async () => {
    const [overview, toolPolicies] = await Promise.all([listIntegrations(), listToolPolicies()]);
    return { overview, toolPolicies };
  },
  component: IntegrationsRoute,
});

function IntegrationsRoute() {
  const initialData = Route.useLoaderData();
  return (
    <IntegrationsPage
      initialOverview={initialData.overview}
      initialToolPolicies={initialData.toolPolicies}
    />
  );
}
