import { createFileRoute } from "@tanstack/react-router";

import { ComparisonPage } from "@/components/marketing/comparison-page";
import { getComparison } from "@/components/marketing/comparison-data";

const competitor = getComparison("helpscout")!;

export const Route = createFileRoute("/compare/helpscout")({
  head: () => ({
    meta: [
      { title: competitor.metaTitle },
      { name: "description", content: competitor.metaDescription },
    ],
  }),
  component: () => <ComparisonPage competitor={competitor} />,
});
