import { createFileRoute } from "@tanstack/react-router";

import { AgentStudioPage } from "@/features/agent/components/agent-studio-page";
import { getAgentStudioData } from "@/features/agent/server-fn";

export const Route = createFileRoute("/_app/agent")({
  loader: async () => getAgentStudioData(),
  component: AgentRoute,
});

function AgentRoute() {
  const data = Route.useLoaderData();
  return <AgentStudioPage key={data.workspace.id} initialData={data} />;
}
