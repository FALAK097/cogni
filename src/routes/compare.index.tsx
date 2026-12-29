import { createFileRoute } from "@tanstack/react-router";

import { ComparisonIndexPage } from "@/components/marketing/comparison-page";

export const Route = createFileRoute("/compare/")({
  head: () => ({
    meta: [
      { title: "Compare Cogni — AI support desk alternatives" },
      {
        name: "description",
        content:
          "Compare Cogni with Chatwoot, Intercom, Zendesk and Tidio for local-business AI support, shared inbox and knowledge management.",
      },
    ],
  }),
  component: ComparisonIndexPage,
});
