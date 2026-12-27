import { createFileRoute } from "@tanstack/react-router";

import { InsightsPage } from "@/features/insights/components/insights-page";
import { getInsightsData } from "@/features/insights/server-fn";
import { parseInsightsRange, type InsightsRange } from "@/features/insights/utils";

type InsightsSearch = {
  range?: InsightsRange;
};

export const Route = createFileRoute("/_app/insights")({
  validateSearch: (search: Record<string, unknown>): InsightsSearch => {
    const raw = Number(search.range);
    if (raw === 7 || raw === 30 || raw === 90) {
      return { range: raw };
    }
    return {};
  },
  loaderDeps: ({ search }) => ({ range: search.range ?? parseInsightsRange(undefined) }),
  loader: ({ deps }) => getInsightsData({ data: { range: deps.range } }),
  component: InsightsRoute,
});

function InsightsRoute() {
  const initialData = Route.useLoaderData();
  const search = Route.useSearch();
  const range = parseInsightsRange(search.range);

  return <InsightsPage initialData={initialData} range={range} />;
}
