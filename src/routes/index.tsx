import { createFileRoute } from "@tanstack/react-router";

import { LandingPage } from "@/components/marketing/landing/landing-page";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () =>
    seoHead({
      title: "Cogni - AI Support Desk & Chatbot for Local Businesses",
      description:
        "Cogni is an AI support desk for local businesses: a website-trained AI assistant, shared inbox, knowledge base, lead capture and booking prompts in one workspace.",
      path: "/",
    }),
  component: LandingPage,
});
