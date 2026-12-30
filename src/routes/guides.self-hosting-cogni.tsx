import { createFileRoute } from "@tanstack/react-router";

import { GuidePage } from "@/components/marketing/guide-page";
import { getGuidePage } from "@/components/marketing/guide-data";
import { seoHead } from "@/lib/seo";

const guide = getGuidePage("self-hosting-cogni")!;

export const Route = createFileRoute("/guides/self-hosting-cogni")({
  head: () =>
    seoHead({
      title: guide.metaTitle,
      description: guide.metaDescription,
      path: `/guides/${guide.slug}`,
      type: "article",
    }),
  component: () => <GuidePage guide={guide} />,
});
