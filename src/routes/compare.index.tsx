import { createFileRoute } from "@tanstack/react-router";

import { ComparisonIndexPage } from "@/components/marketing/comparison-page";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/compare/")({
  head: () =>
    seoHead({
      title: "Compare Cogni - AI Support Desk Alternatives",
      description:
        "Compare Cogni with Chatwoot, Intercom, Zendesk, Tidio, Freshdesk, Crisp, HubSpot Service Hub, Help Scout and Front for local-business AI support.",
      path: "/compare",
    }),
  component: ComparisonIndexPage,
});
