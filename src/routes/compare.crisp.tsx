import { createFileRoute } from "@tanstack/react-router";

import { ComparisonPage } from "@/components/marketing/comparison-page";
import { getComparison } from "@/components/marketing/comparison-data";
import { seoHead } from "@/lib/seo";

const competitor = getComparison("crisp")!;

export const Route = createFileRoute("/compare/crisp")({
  head: () =>
    seoHead({
      title: competitor.metaTitle,
      description: competitor.metaDescription,
      path: `/compare/${competitor.slug}`,
    }),
  component: () => <ComparisonPage competitor={competitor} />,
});
