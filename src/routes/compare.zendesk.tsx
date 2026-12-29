import { createFileRoute } from "@tanstack/react-router";

import { ComparisonPage } from "@/components/marketing/comparison-page";
import { getComparison } from "@/components/marketing/comparison-data";
import { seoHead } from "@/lib/seo";

const competitor = getComparison("zendesk")!;

export const Route = createFileRoute("/compare/zendesk")({
  head: () =>
    seoHead({
      title: competitor.metaTitle,
      description: competitor.metaDescription,
      path: `/compare/${competitor.slug}`,
    }),
  component: () => <ComparisonPage competitor={competitor} />,
});
