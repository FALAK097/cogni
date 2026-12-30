import { createFileRoute } from "@tanstack/react-router";

import { listIntegrations } from "@/features/integrations/actions/server-fn";
import { IntegrationsPage } from "@/features/integrations/components/integrations-page";

export const Route = createFileRoute("/_app/integrations")({
  loader: async () => listIntegrations(),
  component: IntegrationsRoute,
});

function IntegrationsRoute() {
  const initialOverview = Route.useLoaderData();
  return <IntegrationsPage initialOverview={initialOverview} />;
}
