import { createFileRoute } from "@tanstack/react-router";

import { UseCaseIndexPage } from "@/components/marketing/use-case-index-page";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/use-cases/")({
  head: () =>
    seoHead({
      title: "AI Customer Support Use Cases for Local Trades — Cogni",
      description:
        "See how plumbing, HVAC, roofing and electrical companies use Cogni to answer website questions, capture leads and hand off urgent jobs.",
      path: "/use-cases",
    }),
  component: UseCaseIndexPage,
});
