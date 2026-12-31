import { createFileRoute } from "@tanstack/react-router";

import { InsightsPage } from "@/features/insights/components/insights-page";
import { getInsightsData } from "@/features/insights/server-fn";
import {
  parseInsightsRange,
  parseInsightsTab,
  validCustomDates,
  type InsightsFilter,
  type InsightsSearch,
} from "@/features/insights/utils";
import { canManageWorkspace } from "@/lib/auth/permissions";

export const Route = createFileRoute("/_app/insights")({
  validateSearch: (search: Record<string, unknown>): InsightsSearch => {
    const { from, to } = search;
    const parsedTab = parseInsightsTab(search.tab);
    const tabPart = parsedTab === "overview" ? {} : { tab: parsedTab };
    if (typeof from === "string" && typeof to === "string" && validCustomDates(from, to)) {
      return { from, to, ...tabPart };
    }
    return { range: parseInsightsRange(search.range), ...tabPart };
  },
  loaderDeps: ({ search }): InsightsFilter => {
    if (search.from && search.to) return { from: search.from, to: search.to };
    return { range: search.range ?? 30 };
  },
  loader: ({ deps }) => getInsightsData({ data: deps }),
  component: InsightsRoute,
});

function InsightsRoute() {
  const initialData = Route.useLoaderData();
  const search = Route.useSearch();
  const { appSession } = Route.useRouteContext();
  const filter: InsightsFilter =
    search.from && search.to ? { from: search.from, to: search.to } : { range: search.range ?? 30 };
  const activeMembership = appSession.workspaces.find(
    (entry) => entry.id === appSession.activeWorkspace.id,
  );
  const canManage = canManageWorkspace(activeMembership?.role ?? "");

  return (
    <InsightsPage
      initialData={initialData}
      filter={filter}
      tab={parseInsightsTab(search.tab)}
      workspaceId={appSession.activeWorkspace.id}
      canManage={canManage}
    />
  );
}
