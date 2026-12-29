import { createFileRoute } from "@tanstack/react-router";

import { FeaturePage } from "@/components/marketing/feature-page";
import { getFeaturePage } from "@/components/marketing/feature-data";
import { seoHead } from "@/lib/seo";

const feature = getFeaturePage("analytics")!;

export const Route = createFileRoute("/features/analytics")({
  head: () =>
    seoHead({
      title: feature.metaTitle,
      description: feature.metaDescription,
      path: `/features/${feature.slug}`,
    }),
  component: () => <FeaturePage feature={feature} />,
});
