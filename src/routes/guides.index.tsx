import { createFileRoute } from "@tanstack/react-router";

import { GuideIndexPage } from "@/components/marketing/guide-index-page";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/guides/")({
  head: () =>
    seoHead({
      title: "AI Customer Support Guides for Local Businesses - Cogni",
      description:
        "Practical guides for local businesses choosing and launching an AI chatbot and AI customer support desk.",
      path: "/guides",
    }),
  component: GuideIndexPage,
});
