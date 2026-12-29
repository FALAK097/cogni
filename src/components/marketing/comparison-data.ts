export type ComparisonRow = {
  label: string;
  cogni: string;
  competitor: string;
};

export type ComparisonDifference = {
  title: string;
  body: string;
};

export type ComparisonFaq = {
  question: string;
  answer: string;
};

export type ComparisonCompetitor = {
  slug: "chatwoot" | "intercom" | "zendesk" | "tidio";
  name: string;
  category: string;
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  description: string;
  summary: string;
  rows: ComparisonRow[];
  differences: ComparisonDifference[];
  cogniBestFor: string[];
  competitorBestFor: string[];
  faqs: ComparisonFaq[];
};

const LAST_UPDATED = "December 2026";

export const COMPARISON_COMPETITORS: ComparisonCompetitor[] = [
  {
    slug: "chatwoot",
    name: "Chatwoot",
    category: "Open-source customer engagement platform",
    metaTitle: "Cogni vs Chatwoot — AI support desk for local businesses",
    metaDescription:
      "Compare Cogni and Chatwoot: a website-trained AI support desk for local businesses versus an open-source omnichannel helpdesk.",
    eyebrow: "Cogni vs Chatwoot",
    title: "Cogni vs Chatwoot for local businesses",
    description:
      "Chatwoot is a flexible open-source helpdesk for teams that want omnichannel support and self-hosting. Cogni is a focused AI support desk that turns a local business website into Spark, a shared inbox and a knowledge base without a long setup.",
    summary:
      "Choose Cogni when you want a website-trained assistant and a calm inbox in one managed product. Choose Chatwoot when you need open-source control or deep omnichannel routing.",
    rows: [
      {
        label: "Best fit",
        cogni:
          "Local service businesses that want a website-trained AI desk without running infrastructure",
        competitor: "Teams that want an open-source, self-hostable omnichannel helpdesk",
      },
      {
        label: "Setup",
        cogni:
          "Paste your website; Cogni crawls pages and drafts Spark, knowledge sources and starter answers",
        competitor:
          "Install or sign up, then configure channels, inboxes, agents and integrations yourself",
      },
      {
        label: "AI assistant",
        cogni:
          "Spark is built in with website knowledge, source citations, lead capture and human handoff",
        competitor:
          "AI capabilities depend on your plan and configuration; helpdesk workflows are the core product",
      },
      {
        label: "Shared inbox",
        cogni: "Included with takeover, assignment, snooze, labels and macros",
        competitor: "Core strength across email, chat and social channels",
      },
      {
        label: "Knowledge base",
        cogni:
          "Website pages, documents, Q&A and unanswered-question gaps live in one knowledge workspace",
        competitor:
          "Help center and knowledge features are available; setup varies by plan and deployment",
      },
      {
        label: "Lead capture & booking",
        cogni: "Visitor intake, lead details and appointment prompts wired into Spark",
        competitor: "Configure forms, bots, automations and integrations to match your workflow",
      },
      {
        label: "Hosting",
        cogni: "Managed on Cloudflare Workers; invite-only workspaces",
        competitor: "Cloud plans or self-hosted open-source deployment",
      },
      {
        label: "Pricing model",
        cogni: "Invite-only workspace; contact us for access",
        competitor: "Open-source self-hosted or paid cloud plans (check current vendor pricing)",
      },
    ],
    differences: [
      {
        title: "Website to working desk in one flow",
        body: "Cogni reads your public pages, extracts services and hours, and prepares Spark and your knowledge base for review. You do not have to assemble a bot, help center and inbox from separate settings.",
      },
      {
        title: "Spark lives inside the inbox",
        body: "AI replies, citations, lead capture, escalation and takeover happen in the same conversation view. Your team can pause Spark, take over and resume without exporting context.",
      },
      {
        title: "Built for local service work",
        body: "Onboarding, intake and booking prompts are designed around local businesses that answer questions and book jobs — not just route support tickets.",
      },
    ],
    cogniBestFor: [
      "You want a trained AI assistant on your website quickly",
      "You need one place for AI answers, leads and human handoff",
      "You prefer a managed product without running infrastructure",
    ],
    competitorBestFor: [
      "You need deep omnichannel routing across many channels",
      "You want to self-host and customize open-source code",
      "You already have a team and workflows configured for Chatwoot",
    ],
    faqs: [
      {
        question: "Can Cogni replace Chatwoot?",
        answer:
          "For many local businesses, yes — Cogni covers the website assistant, shared inbox, knowledge base and handoff flow. If you need self-hosted deployment, custom open-source development or complex omnichannel routing, Chatwoot may fit better.",
      },
      {
        question: "Does Cogni include a human handoff?",
        answer:
          "Yes. Spark can pause when a visitor asks for a person or when a conversation needs teammate review. The thread moves into the shared inbox with context and can be assigned or resumed.",
      },
      {
        question: "Is Chatwoot open source?",
        answer:
          "Chatwoot is an open-source customer engagement platform with cloud and self-hosted options. Check its current license and plan details directly with Chatwoot.",
      },
    ],
  },
  {
    slug: "intercom",
    name: "Intercom",
    category: "AI-first customer service platform",
    metaTitle: "Cogni vs Intercom — AI support desk for local businesses",
    metaDescription:
      "Compare Cogni and Intercom: a focused website-trained AI support desk for local businesses versus an AI-first customer service platform.",
    eyebrow: "Cogni vs Intercom",
    title: "Cogni vs Intercom for local businesses",
    description:
      "Intercom is an established AI-first customer service platform built for scaling support teams. Cogni is a focused support desk for local businesses that turns a website into Spark, a shared inbox and a knowledge base in under a minute.",
    summary:
      "Choose Cogni when a local team wants a website-trained AI assistant and a simple inbox without enterprise rollout. Choose Intercom when you need a broad platform, advanced automation and a large support organization behind it.",
    rows: [
      {
        label: "Best fit",
        cogni: "Local businesses that want fast website AI answers, lead capture and human handoff",
        competitor:
          "Scaling product and support teams that need a broad AI-first customer service platform",
      },
      {
        label: "Setup",
        cogni: "Paste your website; review Spark, sources and starter answers before publishing",
        competitor:
          "Guided implementation and configuration for your workspaces, workflows and channels",
      },
      {
        label: "AI assistant",
        cogni: "Spark is built into onboarding and the inbox, with sources and handoff controls",
        competitor:
          "Intercom's Fin AI agent and automation features are configured and priced through Intercom plans",
      },
      {
        label: "Shared inbox",
        cogni: "Included with takeover, assignment, snooze, labels and macros",
        competitor: "Full helpdesk inbox with advanced routing and team workflows",
      },
      {
        label: "Knowledge base",
        cogni:
          "Website pages, documents, Q&A and unanswered-question gaps in one knowledge workspace",
        competitor: "Help center and knowledge sources connect to Fin and support workflows",
      },
      {
        label: "Lead capture & booking",
        cogni: "Visitor intake, lead details and appointment prompts wired into Spark",
        competitor:
          "Available through Messenger, workflows and integrations configured for your business",
      },
      {
        label: "Hosting",
        cogni: "Managed on Cloudflare Workers; invite-only workspaces",
        competitor: "Managed cloud platform",
      },
      {
        label: "Pricing model",
        cogni: "Invite-only workspace; contact us for access",
        competitor: "Seat and AI usage pricing with tiered plans (check current vendor pricing)",
      },
    ],
    differences: [
      {
        title: "Designed for the first day, not a rollout",
        body: "Cogni builds Spark, knowledge sources and starter answers from your public website. You review the draft and publish, instead of implementing a platform before answering real questions.",
      },
      {
        title: "Clear, calm AI controls",
        body: "Pause Spark, take over, resume, assign or snooze directly in the thread. The AI and human workflow share one interface so local teams do not juggle separate admin tools.",
      },
      {
        title: "Local-business details built in",
        body: "Services, hours, service areas, lead intake and booking prompts are part of onboarding and Spark's knowledge, not extra workflows you have to design.",
      },
    ],
    cogniBestFor: [
      "Your team wants a trained website assistant without a platform rollout",
      "You want Spark, leads and the inbox in one focused workspace",
      "You need clear handoff and human takeover in the same thread",
    ],
    competitorBestFor: [
      "You are a scaling support organization with complex workflows",
      "You need a broad customer service platform across product surfaces",
      "You want advanced automation, routing and reporting configuration",
    ],
    faqs: [
      {
        question: "Is Cogni a full Intercom replacement?",
        answer:
          "Not for every team. Cogni focuses on local businesses that need website answers, lead capture, booking prompts and a shared inbox. Teams needing advanced enterprise routing and a broad customer service platform may prefer Intercom.",
      },
      {
        question: "How does Spark learn about a business?",
        answer:
          "Cogni reads your public website pages, extracts services and hours, and creates reviewable knowledge sources and Q&A pairs. You can edit them or add documents and exact answers before publishing.",
      },
      {
        question: "Can we take over from Spark?",
        answer:
          "Yes. A teammate can pause Spark, take over the conversation, reply directly and resume Spark when ready. Escalation keywords and visitor requests can also trigger handoff.",
      },
    ],
  },
  {
    slug: "zendesk",
    name: "Zendesk",
    category: "Enterprise customer service suite",
    metaTitle: "Cogni vs Zendesk — AI support desk for local businesses",
    metaDescription:
      "Compare Cogni and Zendesk: a website-trained AI support desk for local businesses versus an enterprise customer service suite.",
    eyebrow: "Cogni vs Zendesk",
    title: "Cogni vs Zendesk for local businesses",
    description:
      "Zendesk is an enterprise-grade customer service suite for large support organizations. Cogni is a focused AI support desk for local businesses — Spark answers from your website content and hands conversations to your team in one shared inbox.",
    summary:
      "Choose Cogni when a local team needs a website-trained AI assistant and a calm shared inbox without enterprise administration. Choose Zendesk when you need advanced ticketing, SLAs and a large support operation.",
    rows: [
      {
        label: "Best fit",
        cogni: "Local businesses that want a fast, website-trained AI desk with human handoff",
        competitor: "Larger support organizations that need advanced ticketing, SLAs and workflows",
      },
      {
        label: "Setup",
        cogni: "Paste your website; review Spark, sources and starter answers before publishing",
        competitor:
          "Implementation and configuration for ticketing, channels, agents and admin settings",
      },
      {
        label: "AI assistant",
        cogni: "Spark is built into onboarding and the inbox, with sources and handoff controls",
        competitor:
          "Zendesk AI and automated agents are available through Zendesk plans and add-ons",
      },
      {
        label: "Shared inbox",
        cogni: "Included with takeover, assignment, snooze, labels and macros",
        competitor: "Ticketing and agent workspace built for high-volume support teams",
      },
      {
        label: "Knowledge base",
        cogni:
          "Website pages, documents, Q&A and unanswered-question gaps in one knowledge workspace",
        competitor: "Help center and knowledge tools integrated with Zendesk support workflows",
      },
      {
        label: "Lead capture & booking",
        cogni: "Visitor intake, lead details and appointment prompts wired into Spark",
        competitor:
          "Configure forms, workflows, messaging and integrations for your support process",
      },
      {
        label: "Hosting",
        cogni: "Managed on Cloudflare Workers; invite-only workspaces",
        competitor: "Managed cloud suite",
      },
      {
        label: "Pricing model",
        cogni: "Invite-only workspace; contact us for access",
        competitor: "Per-agent plans with add-ons (check current vendor pricing)",
      },
    ],
    differences: [
      {
        title: "Lightweight where it counts",
        body: "Cogni skips the admin-heavy setup and starts with your website. Spark, knowledge sources and starter answers are ready to review in under a minute.",
      },
      {
        title: "AI and inbox in one place",
        body: "Spark answers with sources, captures lead details and hands off to a teammate. There is no separate AI console to keep in sync with the inbox.",
      },
      {
        title: "Local-business onboarding",
        body: "Cogni is shaped around service questions, hours, service areas and booking prompts that local businesses handle every day.",
      },
    ],
    cogniBestFor: [
      "You want a website-trained assistant without enterprise setup",
      "You need one calm inbox for Spark and a small team",
      "You want to publish fast and edit knowledge in plain language",
    ],
    competitorBestFor: [
      "You need enterprise ticketing, SLAs and complex workflows",
      "You have a large support organization with dedicated admins",
      "You need a broad app marketplace and advanced reporting",
    ],
    faqs: [
      {
        question: "Is Cogni built for enterprise support teams?",
        answer:
          "Cogni is built for local businesses and lean teams. Zendesk is a better fit when you need enterprise administration, complex ticket workflows and dedicated support operations.",
      },
      {
        question: "Does Cogni answer from our website and documents?",
        answer:
          "Yes. Cogni can crawl website pages, import documents and save exact Q&A pairs. Spark answers from that knowledge and can show the sources behind a reply.",
      },
      {
        question: "Can a teammate take over a conversation?",
        answer:
          "Yes. Teammates can pause Spark, reply directly, assign the thread and resume automation when the conversation is ready.",
      },
    ],
  },
  {
    slug: "tidio",
    name: "Tidio",
    category: "SMB live chat and AI support",
    metaTitle: "Cogni vs Tidio — AI support desk for local businesses",
    metaDescription:
      "Compare Cogni and Tidio: a website-trained AI support desk for local businesses versus SMB live chat and AI support tools.",
    eyebrow: "Cogni vs Tidio",
    title: "Cogni vs Tidio for local businesses",
    description:
      "Tidio combines live chat, helpdesk and AI support tools for small and mid-sized businesses. Cogni is a focused AI support desk that turns your website into Spark, a shared inbox and a knowledge base — built around answering questions and booking jobs for local businesses.",
    summary:
      "Choose Cogni when you want a website-trained AI assistant, lead capture and a shared inbox built for local service work. Choose Tidio when you mainly need live chat with an AI add-on for a small shop.",
    rows: [
      {
        label: "Best fit",
        cogni:
          "Local service businesses that want website-trained AI answers, lead capture and a shared inbox",
        competitor: "Small businesses that want live chat with optional AI support tools",
      },
      {
        label: "Setup",
        cogni: "Paste your website; review Spark, sources and starter answers before publishing",
        competitor: "Install the chat widget, configure channels and train or enable AI features",
      },
      {
        label: "AI assistant",
        cogni: "Spark is built into onboarding and the inbox, with sources and handoff controls",
        competitor: "Tidio's Lyro AI agent is available through its AI plans and knowledge setup",
      },
      {
        label: "Shared inbox",
        cogni: "Included with takeover, assignment, snooze, labels and macros",
        competitor: "Team inbox and live chat conversation management",
      },
      {
        label: "Knowledge base",
        cogni:
          "Website pages, documents, Q&A and unanswered-question gaps in one knowledge workspace",
        competitor: "Knowledge sources and help content power Lyro and chat answers",
      },
      {
        label: "Lead capture & booking",
        cogni: "Visitor intake, lead details and appointment prompts wired into Spark",
        competitor:
          "Available through chat flows, automation and integrations configured for your business",
      },
      {
        label: "Hosting",
        cogni: "Managed on Cloudflare Workers; invite-only workspaces",
        competitor: "Managed cloud platform",
      },
      {
        label: "Pricing model",
        cogni: "Invite-only workspace; contact us for access",
        competitor: "Tiered plans with AI conversation pricing (check current vendor pricing)",
      },
    ],
    differences: [
      {
        title: "Website to Spark in one step",
        body: "Cogni crawls your site and prepares Spark, knowledge sources and starter answers. Tidio users typically configure the chat widget and train AI features separately.",
      },
      {
        title: "Built for local service questions",
        body: "Cogni's onboarding and intake prompts focus on services, hours, service areas and booking conversations that local businesses handle every day.",
      },
      {
        title: "AI, inbox and knowledge together",
        body: "Spark, the shared inbox and the knowledge base are one workspace, so unanswered questions can become sources and improvements quickly.",
      },
    ],
    cogniBestFor: [
      "You want a website-trained AI assistant without building chat flows",
      "You need lead intake, booking prompts and human handoff in one place",
      "You want to see gaps in your knowledge and fix answers once",
    ],
    competitorBestFor: [
      "You mainly need a simple live chat widget for a small store",
      "You want basic chat automation and a lightweight helpdesk",
      "You prefer a broad SMB chat tool with optional AI add-ons",
    ],
    faqs: [
      {
        question: "Is Cogni just a live chat widget?",
        answer:
          "No. Cogni includes the website widget, Spark's AI answers, a shared inbox, knowledge management, lead capture and analytics. It is a support desk built around a trained assistant.",
      },
      {
        question: "How does Cogni's AI differ from a chat add-on?",
        answer:
          "Spark is trained from your website, documents and saved Q&A during onboarding, cites sources, and works inside the same inbox where your team takes over. You can edit its instructions and knowledge directly.",
      },
      {
        question: "Can I try Cogni?",
        answer:
          "Cogni workspaces are invite-only. Get in touch or sign in if you already have an invite, and we can help you see whether it fits your local business.",
      },
    ],
  },
];

export const COMPARISON_LAST_UPDATED = LAST_UPDATED;

export function getComparison(slug: string): ComparisonCompetitor | undefined {
  return COMPARISON_COMPETITORS.find((competitor) => competitor.slug === slug);
}
