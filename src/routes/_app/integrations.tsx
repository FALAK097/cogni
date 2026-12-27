import { createFileRoute } from "@tanstack/react-router";

import {
  listIntegrations,
  listToolPolicies,
  listWebhooks,
} from "@/features/integrations/actions/server-fn";
import { IntegrationsPage } from "@/features/integrations/components/integrations-page";

export const Route = createFileRoute("/_app/integrations")({
  loader: async () => {
    const [overview, webhooks, toolPolicies] = await Promise.all([
      listIntegrations(),
      listWebhooks(),
      listToolPolicies(),
    ]);
    return { overview, webhooks, toolPolicies };
  },
  component: IntegrationsRoute,
});

function IntegrationsRoute() {
  const initialData = Route.useLoaderData();
  return (
    <IntegrationsPage
      initialOverview={initialData.overview}
      initialWebhooks={initialData.webhooks}
      initialToolPolicies={initialData.toolPolicies}
    />
  );
}
