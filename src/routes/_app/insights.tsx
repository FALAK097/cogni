import { createFileRoute } from "@tanstack/react-router";

import { InsightsPage } from "@/features/insights/components/insights-page";
import { getInsightsData } from "@/features/insights/server-fn";
import {
  parseInsightsRange,
  validCustomDates,
  type InsightsFilter,
} from "@/features/insights/utils";

export const Route = createFileRoute("/_app/insights")({
  validateSearch: (search: Record<string, unknown>): InsightsFilter => {
    const { from, to } = search;
    if (typeof from === "string" && typeof to === "string" && validCustomDates(from, to))
      return { from, to };
    return { range: parseInsightsRange(search.range) };
  },
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => getInsightsData({ data: deps }),
  component: InsightsRoute,
});

function InsightsRoute() {
  const initialData = Route.useLoaderData();
  const filter = Route.useSearch();
  const { appSession } = Route.useRouteContext();
  return (
    <InsightsPage
      initialData={initialData}
      filter={filter}
      workspaceId={appSession.activeWorkspace.id}
    />
  );
}
