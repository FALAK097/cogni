import { createFileRoute } from "@tanstack/react-router";

import { FeatureIndexPage } from "@/components/marketing/feature-index-page";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/features/")({
  head: () =>
    seoHead({
      title: "AI Support Desk Features for Local Businesses - Cogni",
      description:
        "Explore Cogni's AI customer support, website chat widget, shared inbox, knowledge base, support analytics, integrations and remote MCP server for local businesses.",
      path: "/features",
    }),
  component: FeatureIndexPage,
});
