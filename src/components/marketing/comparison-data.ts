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
  slug:
    | "chatwoot"
    | "intercom"
    | "zendesk"
    | "tidio"
    | "freshdesk"
    | "crisp"
    | "hubspot"
    | "helpscout"
    | "front";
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

const LAST_UPDATED = "December 30, 2026";

export const COMPARISON_COMPETITORS: ComparisonCompetitor[] = [
  {
    slug: "chatwoot",
    name: "Chatwoot",
    category: "Open-source customer engagement platform",
    metaTitle: "Chatwoot Alternative for Local Businesses - Cogni",
    metaDescription:
      "Looking for a Chatwoot alternative? Compare Cogni's website-trained AI support desk, shared inbox and knowledge base for local businesses.",
    eyebrow: "Cogni vs Chatwoot",
    title: "Cogni vs Chatwoot for local businesses",
    description:
      "Chatwoot is a mature open-source helpdesk running on Rails, Postgres and Redis for omnichannel teams. Cogni is an MIT-licensed, open-source AI support desk built natively on Cloudflare Workers that turns a local business website into Spark, a shared inbox and a knowledge base in under a minute.",
    summary:
      "Both are open source and self-hostable. Choose Cogni for a serverless Cloudflare Workers deployment with website-trained Spark AI built in. Choose Chatwoot when you need deep omnichannel social routing and already run Docker/Rails infrastructure.",
    rows: [
      {
        label: "Best fit",
        cogni:
          "Local service businesses and teams wanting a website-trained AI desk with simple managed cloud or serverless MIT self-hosting",
        competitor:
          "Teams that want an omnichannel helpdesk running on Docker/Rails infrastructure",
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
        cogni: "Managed cloud on Cloudflare Workers or free MIT open-source self-hosting",
        competitor: "Cloud plans or self-hosted Docker/Rails/Postgres/Redis deployment",
      },
      {
        label: "Pricing model",
        cogni:
          "Starter ($29/mo or $24/mo yearly), Growth ($79/mo or $65/mo yearly), Enterprise (custom), or self-host free (MIT); 7-day refund policy",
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
        title: "Serverless edge self-hosting (MIT)",
        body: "Unlike Rails/Postgres/Redis stacks that need always-on containers, Cogni deploys as a single Cloudflare Worker with D1, R2, Vectorize, Queues, Workflows and Email Sending.",
      },
    ],
    cogniBestFor: [
      "You want a trained AI assistant on your website quickly",
      "You need one place for AI answers, leads and human handoff",
      "You want MIT open-source self-hosting on Cloudflare Workers without managing containers",
    ],
    competitorBestFor: [
      "You need deep omnichannel routing across many social channels",
      "You already manage Docker, Rails, Postgres and Redis infrastructure",
      "You already have a team and workflows configured for Chatwoot",
    ],
    faqs: [
      {
        question: "Can Cogni replace Chatwoot?",
        answer:
          "For many local businesses, yes - Cogni covers the website assistant, shared inbox, knowledge base and handoff flow, and it is also MIT open source and self-hostable. If you need deep omnichannel routing across social channels, Chatwoot may fit better.",
      },
      {
        question: "Does Cogni include a human handoff?",
        answer:
          "Yes. Spark can pause when a visitor asks for a person or when a conversation needs teammate review. The thread moves into the shared inbox with context and can be assigned or resumed.",
      },
      {
        question: "Are both Cogni and Chatwoot open source?",
        answer:
          "Yes. Cogni is licensed under the MIT License and can be self-hosted for free on Cloudflare Workers (SELF_HOSTED=true). Chatwoot is also open source with cloud and self-hosted options.",
      },
    ],
  },
  {
    slug: "intercom",
    name: "Intercom",
    category: "AI-first customer service platform",
    metaTitle: "Intercom Alternative for Local Businesses - Cogni",
    metaDescription:
      "Looking for an Intercom alternative? Compare Cogni's website-trained AI support desk, shared inbox and knowledge base for local businesses.",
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
        cogni: "Managed cloud on Cloudflare Workers or free MIT open-source self-hosting",
        competitor: "Managed cloud platform",
      },
      {
        label: "Pricing model",
        cogni:
          "Starter ($29/mo or $24/mo yearly), Growth ($79/mo or $65/mo yearly), Enterprise (custom), or self-host free (MIT); 7-day refund policy",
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
    metaTitle: "Zendesk Alternative for Local Businesses - Cogni",
    metaDescription:
      "Looking for a Zendesk alternative? Compare Cogni's website-trained AI support desk, shared inbox and knowledge base for local businesses.",
    eyebrow: "Cogni vs Zendesk",
    title: "Cogni vs Zendesk for local businesses",
    description:
      "Zendesk is an enterprise-grade customer service suite for large support organizations. Cogni is a focused AI support desk for local businesses - Spark answers from your website content and hands conversations to your team in one shared inbox.",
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
        cogni: "Managed cloud on Cloudflare Workers or free MIT open-source self-hosting",
        competitor: "Managed cloud suite",
      },
      {
        label: "Pricing model",
        cogni:
          "Starter ($29/mo or $24/mo yearly), Growth ($79/mo or $65/mo yearly), Enterprise (custom), or self-host free (MIT); 7-day refund policy",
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
    metaTitle: "Tidio Alternative for Local Businesses - Cogni",
    metaDescription:
      "Looking for a Tidio alternative? Compare Cogni's website-trained AI support desk, shared inbox and knowledge base for local businesses.",
    eyebrow: "Cogni vs Tidio",
    title: "Cogni vs Tidio for local businesses",
    description:
      "Tidio combines live chat, helpdesk and AI support tools for small and mid-sized businesses. Cogni is a focused AI support desk that turns your website into Spark, a shared inbox and a knowledge base - built around answering questions and booking jobs for local businesses.",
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
        cogni: "Managed cloud on Cloudflare Workers or free MIT open-source self-hosting",
        competitor: "Managed cloud platform",
      },
      {
        label: "Pricing model",
        cogni:
          "Starter ($29/mo or $24/mo yearly), Growth ($79/mo or $65/mo yearly), Enterprise (custom), or self-host free (MIT); 7-day refund policy",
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
          "Start a managed Starter or Growth plan (with a 7-day refund policy via Dodo Payments), contact us for Enterprise, or self-host Cogni for free under the MIT License on your own Cloudflare account.",
      },
    ],
  },
  {
    slug: "freshdesk",
    name: "Freshdesk",
    category: "Cloud helpdesk and ticketing",
    metaTitle: "Freshdesk Alternative for Local Businesses - Cogni",
    metaDescription:
      "Looking for a Freshdesk alternative? Compare Cogni's website-trained AI support desk, shared inbox and knowledge base for local businesses.",
    eyebrow: "Cogni vs Freshdesk",
    title: "Cogni vs Freshdesk for local businesses",
    description:
      "Freshdesk is a cloud helpdesk from Freshworks for ticketing, automations and multi-channel support. Cogni is a focused AI support desk that turns a local business website into Spark, a shared inbox and a knowledge base without a ticketing rollout.",
    summary:
      "Choose Cogni when you want a website-trained assistant and a calm inbox in one managed product. Choose Freshdesk when you need a full ticketing helpdesk with SLA workflows and a broad app marketplace.",
    rows: [
      {
        label: "Best fit",
        cogni:
          "Local service businesses that want a fast, website-trained AI desk with human handoff",
        competitor: "Support teams that need ticketing, SLAs and multi-channel helpdesk workflows",
      },
      {
        label: "Setup",
        cogni: "Paste your website; review Spark, sources and starter answers before publishing",
        competitor: "Configure channels, ticket fields, agents, automation rules and integrations",
      },
      {
        label: "AI assistant",
        cogni: "Spark is built into onboarding and the inbox, with sources and handoff controls",
        competitor: "Freddy AI and AI features are available through Freshworks plans and add-ons",
      },
      {
        label: "Shared inbox",
        cogni: "Included with takeover, assignment, snooze, labels and macros",
        competitor: "Team inbox and ticketing workspace built for support queues",
      },
      {
        label: "Knowledge base",
        cogni:
          "Website pages, documents, Q&A and unanswered-question gaps in one knowledge workspace",
        competitor: "Knowledge base solutions integrated with Freshdesk tickets and self-service",
      },
      {
        label: "Lead capture & booking",
        cogni: "Visitor intake, lead details and appointment prompts wired into Spark",
        competitor: "Forms, workflows and marketplace apps configured for your process",
      },
      {
        label: "Hosting",
        cogni: "Managed cloud on Cloudflare Workers or free MIT open-source self-hosting",
        competitor: "Managed cloud platform",
      },
      {
        label: "Pricing model",
        cogni:
          "Starter ($29/mo or $24/mo yearly), Growth ($79/mo or $65/mo yearly), Enterprise (custom), or self-host free (MIT); 7-day refund policy",
        competitor: "Tiered per-agent plans (check current vendor pricing)",
      },
    ],
    differences: [
      {
        title: "Website to working assistant in one step",
        body: "Cogni reads your public website and prepares Spark, knowledge sources and starter answers. Freshdesk starts with a helpdesk setup and ticketing configuration.",
      },
      {
        title: "AI and the inbox share one thread",
        body: "Spark answers, captures lead details and hands off to a teammate inside the same conversation. Your team can pause or resume without moving between tools.",
      },
      {
        title: "Shaped around local service questions",
        body: "Services, hours, service areas and booking prompts are part of onboarding, instead of extra workflows you have to build from scratch.",
      },
    ],
    cogniBestFor: [
      "You want a trained website assistant without a ticketing rollout",
      "You need one calm inbox for Spark and a small team",
      "You want to publish fast and edit knowledge in plain language",
    ],
    competitorBestFor: [
      "You need SLA-driven ticketing and support queues",
      "You have a larger support team with dedicated admins",
      "You need a broad marketplace of helpdesk apps",
    ],
    faqs: [
      {
        question: "Is Cogni a full Freshdesk replacement?",
        answer:
          "For many local businesses, Cogni covers the website assistant, shared inbox, knowledge and handoff needs. Teams that rely on complex ticketing, SLAs and a large app marketplace may prefer Freshdesk.",
      },
      {
        question: "How does Spark learn about our business?",
        answer:
          "Cogni crawls your public website pages, extracts services and hours, and creates editable knowledge sources and Q&A pairs. You can add documents and exact answers before publishing.",
      },
      {
        question: "Can we take over from Spark?",
        answer:
          "Yes. A teammate can pause Spark, reply directly, assign the thread and resume Spark when ready. Escalation keywords and visitor requests can also trigger handoff.",
      },
    ],
  },
  {
    slug: "crisp",
    name: "Crisp",
    category: "All-in-one customer messaging platform",
    metaTitle: "Crisp Alternative for Local Businesses - Cogni",
    metaDescription:
      "Looking for a Crisp alternative? Compare Cogni's website-trained AI support desk, shared inbox and knowledge base for local businesses.",
    eyebrow: "Cogni vs Crisp",
    title: "Cogni vs Crisp for local businesses",
    description:
      "Crisp brings live chat, email, messaging channels and a shared inbox into one customer messaging platform. Cogni is a focused AI support desk built for local businesses that want Spark to answer from their website and hand off to the team in one shared inbox.",
    summary:
      "Choose Cogni when local service questions, lead capture and booking prompts are the priority. Choose Crisp when you need a broad messaging suite across many channels and are comfortable configuring chat flows yourself.",
    rows: [
      {
        label: "Best fit",
        cogni:
          "Local businesses that want website-trained AI answers, lead capture and a shared inbox",
        competitor: "Teams that want live chat, messaging channels and a shared inbox in one suite",
      },
      {
        label: "Setup",
        cogni: "Paste your website; review Spark, sources and starter answers before publishing",
        competitor:
          "Install the widget, connect channels and configure chatbox and automation settings",
      },
      {
        label: "AI assistant",
        cogni: "Spark is built into onboarding and the inbox, with sources and handoff controls",
        competitor: "Crisp AI features are configured separately through Crisp plans and settings",
      },
      {
        label: "Shared inbox",
        cogni: "Included with takeover, assignment, snooze, labels and macros",
        competitor: "Multi-channel inbox for chat, email and messaging conversations",
      },
      {
        label: "Knowledge base",
        cogni:
          "Website pages, documents, Q&A and unanswered-question gaps in one knowledge workspace",
        competitor: "Help center and knowledge content can support chat and AI answers",
      },
      {
        label: "Lead capture & booking",
        cogni: "Visitor intake, lead details and appointment prompts wired into Spark",
        competitor: "Chat flows, bots and integrations configured for your workflow",
      },
      {
        label: "Hosting",
        cogni: "Managed cloud on Cloudflare Workers or free MIT open-source self-hosting",
        competitor: "Managed cloud platform",
      },
      {
        label: "Pricing model",
        cogni:
          "Starter ($29/mo or $24/mo yearly), Growth ($79/mo or $65/mo yearly), Enterprise (custom), or self-host free (MIT); 7-day refund policy",
        competitor: "Tiered plans with messaging and AI options (check current vendor pricing)",
      },
    ],
    differences: [
      {
        title: "A finished support desk, not a chat box",
        body: "Cogni starts with your website content and builds Spark, knowledge sources and starter answers. You review the setup instead of designing chat flows from a blank canvas.",
      },
      {
        title: "Knowledge gaps become fixes",
        body: "Unanswered questions surface in Cogni so you can add a source or exact answer once and improve the next reply.",
      },
      {
        title: "Local-service onboarding",
        body: "Cogni focuses onboarding around the services, hours and booking prompts local businesses actually answer every day.",
      },
    ],
    cogniBestFor: [
      "You want AI grounded in your website with clear source control",
      "You need lead capture, booking prompts and human handoff in one thread",
      "You prefer a focused local-business desk over a broad messaging suite",
    ],
    competitorBestFor: [
      "You need live chat across several messaging channels",
      "You want a broad customer messaging suite with chat flows",
      "You already manage chat automation and channel setup in-house",
    ],
    faqs: [
      {
        question: "Is Cogni just live chat?",
        answer:
          "No. Cogni includes the website widget, Spark's grounded AI answers, a shared inbox, knowledge management, lead capture and analytics - all built around a trained assistant.",
      },
      {
        question: "How is Spark different from a chat bot?",
        answer:
          "Spark is trained from your website, documents and saved Q&A during onboarding, cites sources when answering and works inside the same inbox where your team takes over.",
      },
      {
        question: "Does Cogni support multiple channels?",
        answer:
          "Cogni's core experience is the website widget and shared inbox, with integrations for tools like Slack, Gmail, Google Calendar, HubSpot and WhatsApp. Crisp may fit better if omnichannel messaging is your main requirement.",
      },
    ],
  },
  {
    slug: "hubspot",
    name: "HubSpot Service Hub",
    category: "CRM-connected customer service",
    metaTitle: "HubSpot Service Hub Alternative - Cogni",
    metaDescription:
      "Looking for a HubSpot Service Hub alternative? Compare Cogni's website-trained AI support desk, shared inbox and knowledge base.",
    eyebrow: "Cogni vs HubSpot Service Hub",
    title: "Cogni vs HubSpot Service Hub for local businesses",
    description:
      "HubSpot Service Hub connects support tickets, knowledge and AI features to the HubSpot CRM. Cogni is a focused AI support desk that turns a local business website into Spark, a shared inbox and a knowledge base without a CRM implementation.",
    summary:
      "Choose Cogni when you need a fast website-trained assistant and a calm support inbox. Choose HubSpot Service Hub when your team already runs on HubSpot CRM and wants support connected to marketing and sales data.",
    rows: [
      {
        label: "Best fit",
        cogni:
          "Local service businesses that want website-trained AI answers and a simple shared inbox",
        competitor: "Teams already using HubSpot CRM that want support connected to the CRM",
      },
      {
        label: "Setup",
        cogni: "Paste your website; review Spark, sources and starter answers before publishing",
        competitor:
          "Configure Service Hub, CRM properties, pipelines, inboxes and knowledge content",
      },
      {
        label: "AI assistant",
        cogni: "Spark is built into onboarding and the inbox, with sources and handoff controls",
        competitor:
          "HubSpot AI features and agents are available through Service Hub plans and add-ons",
      },
      {
        label: "Shared inbox",
        cogni: "Included with takeover, assignment, snooze, labels and macros",
        competitor: "Team inbox and help desk connected to CRM records",
      },
      {
        label: "Knowledge base",
        cogni:
          "Website pages, documents, Q&A and unanswered-question gaps in one knowledge workspace",
        competitor: "Knowledge base and help center connected to HubSpot tools",
      },
      {
        label: "Lead capture & booking",
        cogni: "Visitor intake, lead details and appointment prompts wired into Spark",
        competitor: "Forms, workflows, CRM and meetings configured across HubSpot",
      },
      {
        label: "Hosting",
        cogni: "Managed cloud on Cloudflare Workers or free MIT open-source self-hosting",
        competitor: "Managed cloud platform",
      },
      {
        label: "Pricing model",
        cogni:
          "Starter ($29/mo or $24/mo yearly), Growth ($79/mo or $65/mo yearly), Enterprise (custom), or self-host free (MIT); 7-day refund policy",
        competitor: "Tiered HubSpot plans and seats (check current vendor pricing)",
      },
    ],
    differences: [
      {
        title: "No CRM rollout required",
        body: "Cogni builds Spark, knowledge and starter answers from your public website. You do not need to implement a CRM before answering visitor questions.",
      },
      {
        title: "AI and handoff built for lean teams",
        body: "Spark answers, captures lead details and hands off in the same thread. Local teams can manage support without learning a large CRM admin surface.",
      },
      {
        title: "One knowledge loop",
        body: "Unanswered questions in Cogni become knowledge sources and saved answers, so the next reply is better without extra tooling.",
      },
    ],
    cogniBestFor: [
      "You want a trained website assistant without a CRM project",
      "You need a fast shared inbox for Spark and a small team",
      "You handle service questions, lead capture and booking in one conversation",
    ],
    competitorBestFor: [
      "Your business already runs on HubSpot CRM",
      "You need support tied to marketing, sales and lifecycle data",
      "You have admins to configure a broader CRM platform",
    ],
    faqs: [
      {
        question: "Should I use Cogni or HubSpot Service Hub?",
        answer:
          "If HubSpot is already the center of your sales and marketing operations, Service Hub can keep support connected to CRM data. If you want a website-trained AI desk and a focused inbox without a CRM implementation, Cogni may be the simpler fit.",
      },
      {
        question: "Does Cogni connect to other tools?",
        answer:
          "Yes. Cogni supports integrations such as Gmail, Google Calendar, Slack, HubSpot, Discord, WhatsApp and more, with tool policies and approval controls.",
      },
      {
        question: "Can Spark hand off to a teammate?",
        answer:
          "Yes. Teammates can pause Spark, take over the conversation, reply directly and resume automation when ready.",
      },
    ],
  },
  {
    slug: "helpscout",
    name: "Help Scout",
    category: "Shared inbox and help desk",
    metaTitle: "Help Scout Alternative for Local Businesses - Cogni",
    metaDescription:
      "Looking for a Help Scout alternative? Compare Cogni's website-trained AI support desk, shared inbox and knowledge base for local businesses.",
    eyebrow: "Cogni vs Help Scout",
    title: "Cogni vs Help Scout for local businesses",
    description:
      "Help Scout is a shared inbox and help desk built for teams that want simple, human support workflows and docs. Cogni adds Spark, a website-trained AI assistant, directly inside a shared inbox and knowledge base designed for local businesses.",
    summary:
      "Choose Cogni when you want AI grounded in your website working inside the inbox from day one. Choose Help Scout when you need a classic shared inbox and docs portal with AI features configured through plans or integrations.",
    rows: [
      {
        label: "Best fit",
        cogni:
          "Local businesses that want website-trained AI answers, lead capture and a shared inbox",
        competitor: "Support teams that want a simple shared inbox and help docs",
      },
      {
        label: "Setup",
        cogni: "Paste your website; review Spark, sources and starter answers before publishing",
        competitor: "Connect email/channels, set up inboxes, workflows and docs sites",
      },
      {
        label: "AI assistant",
        cogni: "Spark is built into onboarding and the inbox, with sources and handoff controls",
        competitor: "AI features are available through Help Scout plans and integrations",
      },
      {
        label: "Shared inbox",
        cogni: "Included with takeover, assignment, snooze, labels and macros",
        competitor: "Shared inboxes with assignments, collision detection and workflows",
      },
      {
        label: "Knowledge base",
        cogni:
          "Website pages, documents, Q&A and unanswered-question gaps in one knowledge workspace",
        competitor: "Docs sites and knowledge content for customer self-service",
      },
      {
        label: "Lead capture & booking",
        cogni: "Visitor intake, lead details and appointment prompts wired into Spark",
        competitor: "Forms, chat and integrations configured for your workflow",
      },
      {
        label: "Hosting",
        cogni: "Managed cloud on Cloudflare Workers or free MIT open-source self-hosting",
        competitor: "Managed cloud platform",
      },
      {
        label: "Pricing model",
        cogni:
          "Starter ($29/mo or $24/mo yearly), Growth ($79/mo or $65/mo yearly), Enterprise (custom), or self-host free (MIT); 7-day refund policy",
        competitor: "Tiered plans with contact and AI options (check current vendor pricing)",
      },
    ],
    differences: [
      {
        title: "AI grounded in your site from day one",
        body: "Cogni crawls your website during onboarding and prepares Spark, knowledge sources and starter answers for review. Help Scout starts with inbox and docs setup.",
      },
      {
        title: "Website widget, AI and knowledge together",
        body: "Visitors can ask questions on your site, Spark answers from your knowledge and hands off into the same inbox your team uses.",
      },
      {
        title: "Built around local service work",
        body: "Cogni onboarding and intake focus on services, hours and booking prompts instead of general-purpose ticket workflows.",
      },
    ],
    cogniBestFor: [
      "You want a website-trained AI assistant without configuring separate tools",
      "You need visitor lead capture plus shared inbox handoff",
      "You want knowledge gaps and fixes in one place",
    ],
    competitorBestFor: [
      "You want a classic shared inbox and docs portal",
      "You mostly handle email support with human agents",
      "You prefer a broader help desk ecosystem with integrations",
    ],
    faqs: [
      {
        question: "Is Cogni a help desk or a chatbot?",
        answer:
          "Cogni is both a website assistant and a shared support desk: Spark answers grounded in your content, and your team can view, assign and reply to the same conversations.",
      },
      {
        question: "Can I bring my own knowledge?",
        answer:
          "Yes. Add website pages, documents, notes and saved Q&A. Spark retrieves from those sources and cites where answers came from.",
      },
      {
        question: "Can Cogni replace Help Scout?",
        answer:
          "For local businesses that mainly need website chat, AI answers and shared inbox workflows, yes. Teams needing a broad email help desk or extensive docs portal may prefer Help Scout.",
      },
    ],
  },
  {
    slug: "front",
    name: "Front",
    category: "Shared inbox and customer operations",
    metaTitle: "Front Alternative for Local Businesses - Cogni",
    metaDescription:
      "Looking for a Front alternative? Compare Cogni's website-trained AI support desk, shared inbox and knowledge base for local businesses.",
    eyebrow: "Cogni vs Front",
    title: "Cogni vs Front for local businesses",
    description:
      "Front is a shared inbox and customer operations platform for teams that manage high-volume email and messaging collaboration. Cogni is a focused AI support desk that turns a local business website into Spark, a shared inbox and a knowledge base without configuring a broad operations platform.",
    summary:
      "Choose Cogni when local website questions, lead capture and AI handoff are the core need. Choose Front when your team needs shared email operations, routing rules and collaboration across a larger organization.",
    rows: [
      {
        label: "Best fit",
        cogni:
          "Local businesses that want website-trained AI answers, lead capture and a shared inbox",
        competitor: "Teams that manage shared email and customer operations at scale",
      },
      {
        label: "Setup",
        cogni: "Paste your website; review Spark, sources and starter answers before publishing",
        competitor:
          "Connect channels, configure inbox rules, assignments and collaboration workflows",
      },
      {
        label: "AI assistant",
        cogni: "Spark is built into onboarding and the inbox, with sources and handoff controls",
        competitor: "Front AI and automation features are available through Front plans",
      },
      {
        label: "Shared inbox",
        cogni: "Included with takeover, assignment, snooze, labels and macros",
        competitor: "Shared inboxes with rules, assignments and team collaboration",
      },
      {
        label: "Knowledge base",
        cogni:
          "Website pages, documents, Q&A and unanswered-question gaps in one knowledge workspace",
        competitor: "Knowledge base and canned replies configured with Front workflows",
      },
      {
        label: "Lead capture & booking",
        cogni: "Visitor intake, lead details and appointment prompts wired into Spark",
        competitor: "Forms, rules and integrations configured for your operations",
      },
      {
        label: "Hosting",
        cogni: "Managed cloud on Cloudflare Workers or free MIT open-source self-hosting",
        competitor: "Managed cloud platform",
      },
      {
        label: "Pricing model",
        cogni:
          "Starter ($29/mo or $24/mo yearly), Growth ($79/mo or $65/mo yearly), Enterprise (custom), or self-host free (MIT); 7-day refund policy",
        competitor: "Tiered per-seat plans (check current vendor pricing)",
      },
    ],
    differences: [
      {
        title: "Website assistant included",
        body: "Cogni includes the website widget and Spark's trained assistant from onboarding. Front is primarily a shared inbox and operations platform.",
      },
      {
        title: "One short path from question to team",
        body: "Spark answers on the website, captures lead details and hands off in the same inbox. Your team does not need separate chat and helpdesk tooling.",
      },
      {
        title: "Local-business knowledge loop",
        body: "Unanswered questions surface as knowledge gaps you can fix once, keeping Spark aligned with your services and policies.",
      },
    ],
    cogniBestFor: [
      "You want a website-trained AI assistant and shared inbox in one product",
      "You need lead capture and booking prompts built into visitor conversations",
      "You want a focused local-business desk without complex inbox rules",
    ],
    competitorBestFor: [
      "You need high-volume shared email and operations workflows",
      "You have a larger team with complex routing and collaboration rules",
      "You want a broad customer operations platform with many channels",
    ],
    faqs: [
      {
        question: "Is Cogni a Front alternative?",
        answer:
          "For local businesses focused on website support, AI answers and a shared conversation inbox, yes. Teams that need advanced shared email routing and operations workflows may prefer Front.",
      },
      {
        question: "Does Cogni include a website widget?",
        answer:
          "Yes. Cogni includes a customizable website widget, Spark's AI answers, the shared inbox, knowledge management and analytics.",
      },
      {
        question: "Can Spark escalate to a person?",
        answer:
          "Yes. Spark can pause when a visitor asks for a human or when a conversation needs review. The thread is available in the shared inbox for takeover.",
      },
    ],
  },
];

export const COMPARISON_LAST_UPDATED = LAST_UPDATED;

export function getComparison(slug: string): ComparisonCompetitor | undefined {
  return COMPARISON_COMPETITORS.find((competitor) => competitor.slug === slug);
}
