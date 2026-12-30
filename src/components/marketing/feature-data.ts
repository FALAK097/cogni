export type FeaturePageData = {
  slug: string;
  name: string;
  category: string;
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  description: string;
  directAnswer: string;
  highlights: { title: string; body: string }[];
  steps: { title: string; body: string }[];
  useCaseSlugs: string[];
  compareSlugs: string[];
  relatedFeatureSlugs: string[];
  faqs: { question: string; answer: string }[];
};

export const FEATURE_PAGES: FeaturePageData[] = [
  {
    slug: "ai-customer-support",
    name: "AI Customer Support",
    category: "AI support assistant",
    metaTitle: "AI Customer Support for Local Businesses — Cogni",
    metaDescription:
      "Cogni gives local businesses AI customer support that answers from their own website, cites sources, captures leads, books jobs and hands off to a team inbox.",
    eyebrow: "AI customer support",
    title: "AI customer support for local businesses",
    description:
      "Cogni turns your website into Spark, a trained AI support assistant that answers common customer questions using your own services, hours and policies — then hands the conversation to your team when a person should step in.",
    directAnswer:
      "Cogni is an AI customer support desk built for local businesses. Spark answers visitor questions from your website, documents and saved Q&A, captures lead details, offers booking prompts and escalates to your shared inbox when needed.",
    highlights: [
      {
        title: "Trained on your website",
        body: "Cogni crawls your public pages, extracts services and hours, and drafts starter answers and knowledge sources you can review and edit.",
      },
      {
        title: "Grounded with sources",
        body: "Spark answers from your knowledge base and can cite the page, document or Q&A it used, so customers and your team can verify every reply.",
      },
      {
        title: "Leads, booking and handoff",
        body: "Capture contact details, offer appointment windows and pause Spark whenever a visitor asks for a person or the conversation needs a teammate.",
      },
    ],
    steps: [
      {
        title: "Point Cogni at your website",
        body: "Add your domain and let Cogni crawl your public pages. Onboarding extracts your services, brand, hours and common questions.",
      },
      {
        title: "Review Spark and knowledge",
        body: "Edit the welcome message, instructions, starter prompts and saved answers. Add documents or Q&A pairs for the details that carry risk.",
      },
      {
        title: "Publish your website widget",
        body: "Customize the chat widget to match your brand and embed it with one script tag. Preview every draft before publishing a version.",
      },
      {
        title: "Improve from real questions",
        body: "Unanswered questions surface as knowledge gaps. Fix the source once and the next reply is better — no prompt engineering required.",
      },
    ],
    useCaseSlugs: ["plumbing", "hvac", "roofing", "electrical"],
    compareSlugs: ["chatwoot", "intercom", "tidio"],
    relatedFeatureSlugs: ["ai-chat-widget", "shared-inbox", "knowledge-base"],
    faqs: [
      {
        question: "What makes Cogni different from a basic chatbot?",
        answer:
          "Cogni is a complete AI support desk, not just a chat bubble. Spark is trained from your website and documents, cites sources, captures leads and connects to a shared inbox with human handoff, macros and analytics.",
      },
      {
        question: "How does Cogni keep AI answers accurate?",
        answer:
          "Cogni retrieves answers from your knowledge sources and saved Q&A instead of answering from general model memory. You can review sources, edit exact answers and see questions Spark could not answer.",
      },
      {
        question: "When does Spark hand off to a person?",
        answer:
          "Escalation keywords, low-confidence answers, visitor requests and configured intake rules can pause Spark and move the thread into the shared inbox so a teammate can take over.",
      },
    ],
  },
  {
    slug: "ai-chat-widget",
    name: "AI Chat Widget",
    category: "Website chat widget",
    metaTitle: "AI Chat Widget for Local Business Websites — Cogni",
    metaDescription:
      "Add an AI chat widget to your local business website. Cogni's Spark answers from your own content, captures leads, offers booking prompts and matches your brand.",
    eyebrow: "AI chat widget",
    title: "An AI chat widget that answers for your local business",
    description:
      "Give every website visitor instant answers and a clear next step. Cogni's website chat widget pairs a brand-matched launcher with Spark, your website-trained AI assistant, and a shared inbox for your team.",
    directAnswer:
      "Cogni's AI chat widget is a customizable website chat launcher powered by Spark. It answers visitor questions from your own content, captures lead details, offers booking prompts and hands conversations to your team when needed.",
    highlights: [
      {
        title: "Matches your brand",
        body: "Control colors, bubbles, typography, radius, logo and launcher position. Preview every appearance change in a live chat panel before publishing.",
      },
      {
        title: "Answers before you reply",
        body: "Spark handles common service, hours, area and pricing questions instantly using your published knowledge — without scripting chat flows.",
      },
      {
        title: "One script tag",
        body: "Install Cogni on authorized domains with a single script tag. The chat UI loads in an isolated same-origin iframe with a closed Shadow DOM launcher.",
      },
    ],
    steps: [
      {
        title: "Customize the appearance",
        body: "Choose your brand colors, welcome message, input placeholder and starter prompts. See the exact visitor experience in the live preview.",
      },
      {
        title: "Authorize your domain",
        body: "Add the exact or wildcard hostnames where the widget may appear. Cogni checks authorized domains before loading the widget.",
      },
      {
        title: "Publish a version",
        body: "Publish only when you are happy with the draft. Each publish creates a version so you can keep track of what is live on your site.",
      },
      {
        title: "Review real conversations",
        body: "Every widget conversation lands in your shared inbox with visitor context, so your team can jump in or improve the knowledge behind the reply.",
      },
    ],
    useCaseSlugs: ["plumbing", "hvac", "roofing", "electrical"],
    compareSlugs: ["tidio", "crisp", "intercom"],
    relatedFeatureSlugs: ["ai-customer-support", "knowledge-base", "analytics"],
    faqs: [
      {
        question: "Can I make the chat widget look like my website?",
        answer:
          "Yes. Cogni includes appearance controls for primary colors, bubble styling, typography, corner radius, launcher size, logo and welcome message, with a live preview of the exact widget.",
      },
      {
        question: "Will the widget work on my existing website?",
        answer:
          "If you can add a script tag, you can embed Cogni. Authorize your domain in Cogni, copy the install snippet and paste it before your closing body tag. Websites built with any common builder or framework can load the widget.",
      },
      {
        question: "Does the AI chat widget support lead capture?",
        answer:
          "Yes. Cogni can ask for contact details such as name, email, phone and service address after a configured message threshold or when a visitor shows buying intent, then surface the lead in the shared inbox.",
      },
    ],
  },
  {
    slug: "shared-inbox",
    name: "Shared Inbox",
    category: "AI + human support inbox",
    metaTitle: "Shared Inbox with AI and Human Handoff — Cogni",
    metaDescription:
      "Cogni combines Spark's AI answers and a calm shared inbox for local teams. Pause AI, take over, assign, snooze, label and automate with macros in one thread.",
    eyebrow: "Shared inbox",
    title: "A shared inbox where Spark and your team work together",
    description:
      "Cogni puts AI replies, lead details, customer context and human takeover in one conversation view. Your team sees what Spark said, why it said it and can step in without losing context.",
    directAnswer:
      "Cogni's shared inbox is a team workspace for website conversations. Spark answers first when it can, and teammates can pause Spark, take over, assign, snooze or close the thread with full customer context.",
    highlights: [
      {
        title: "Takeover without friction",
        body: "Pause Spark, read the full thread and reply directly. Resume Spark when the conversation is ready to return to automation.",
      },
      {
        title: "Context beside the thread",
        body: "See contact details, lead status, page source, labels, priority, assignee and conversation state without leaving the inbox.",
      },
      {
        title: "Macros and automation",
        body: "Bundle a reply, label, priority, snooze or close action into a macro and run it in one step, or trigger automation rules when conversations match.",
      },
    ],
    steps: [
      {
        title: "Spark handles the first reply",
        body: "Visitors get an immediate answer from your published knowledge, with source citations when enabled.",
      },
      {
        title: "A person takes over",
        body: "The thread moves to the shared inbox with contact details and conversation history. Take over manually or through an escalation keyword.",
      },
      {
        title: "Team routines keep it calm",
        body: "Assign to a teammate, set priority, apply labels, snooze until later or save filtered views for the conversations you check every day.",
      },
      {
        title: "Return to automation",
        body: "Resume Spark after a reply so routine follow-ups and new questions continue to be answered automatically.",
      },
    ],
    useCaseSlugs: ["plumbing", "hvac", "roofing", "electrical"],
    compareSlugs: ["freshdesk", "helpscout", "front"],
    relatedFeatureSlugs: ["ai-customer-support", "analytics", "integrations"],
    faqs: [
      {
        question: "Can my team see what Spark told a visitor?",
        answer:
          "Yes. Every AI reply appears in the conversation thread with the visitor and team messages, so teammates can catch up instantly before taking over.",
      },
      {
        question: "Does Cogni support assignment and snooze?",
        answer:
          "Yes. Teammates can assign conversations, set priority and labels, snooze until a preset time and apply macros for repeatable replies or actions.",
      },
      {
        question: "How is Cogni different from a generic help desk?",
        answer:
          "Cogni's inbox is built around website conversations and Spark. AI answers, knowledge citations, lead intake and human handoff happen in the same thread instead of separate tools.",
      },
    ],
  },
  {
    slug: "knowledge-base",
    name: "AI Knowledge Base",
    category: "Knowledge management",
    metaTitle: "AI Knowledge Base for Customer Support — Cogni",
    metaDescription:
      "Build a website-trained AI knowledge base with Cogni. Crawl pages, upload documents, save exact Q&A pairs, cite sources and turn unanswered questions into fixes.",
    eyebrow: "Knowledge base",
    title: "A knowledge base that makes Spark smarter",
    description:
      "Keep every answer grounded in content you control. Cogni combines website pages, documents, notes and saved Q&A in one knowledge workspace with retrieval testing and gap tracking.",
    directAnswer:
      "Cogni's AI knowledge base stores website pages, uploaded documents and exact Q&A pairs for Spark to retrieve. It tracks unanswered questions and lets you test retrieval, so every fix improves future customer answers.",
    highlights: [
      {
        title: "Website and document sources",
        body: "Crawl a page or sitemap, import PDF, DOCX, TXT and Markdown files, or write exact answers your team relies on.",
      },
      {
        title: "Source citations",
        body: "Spark can show the page, document or Q&A behind a reply so customers and teammates can verify the answer.",
      },
      {
        title: "Knowledge gaps",
        body: "See the questions Cogni could not answer and turn them into new sources, saved answers or updates to existing pages.",
      },
    ],
    steps: [
      {
        title: "Import your content",
        body: "Start from your public website, connect important pages or upload the documents your team uses every day.",
      },
      {
        title: "Add exact answers",
        body: "Write saved Q&A pairs for pricing rules, service areas, hours, emergency guidance and other details that must be exact.",
      },
      {
        title: "Test retrieval",
        body: "Use the knowledge retrieval tester to see which chunks match a question and tune the content behind weak answers.",
      },
      {
        title: "Keep sources fresh",
        body: "Schedule syncs for website sources so changed hours or services flow into future answers.",
      },
    ],
    useCaseSlugs: ["plumbing", "hvac", "roofing", "electrical"],
    compareSlugs: ["chatwoot", "zendesk", "helpscout"],
    relatedFeatureSlugs: ["ai-customer-support", "analytics", "ai-chat-widget"],
    faqs: [
      {
        question: "What content can I add to Cogni's knowledge base?",
        answer:
          "You can add website pages, sitemaps, PDF, DOCX, TXT and Markdown documents, notes and exact Q&A pairs. Website sources can be refreshed on a schedule.",
      },
      {
        question: "How do I know which sources Spark used?",
        answer:
          "Spark can include citations with answers and the inbox timeline shows the sources consulted for a reply, so your team can verify the answer and spot gaps.",
      },
      {
        question: "What happens when Spark does not know an answer?",
        answer:
          "Low-confidence questions are tracked as knowledge gaps. You can turn them into sources or saved answers, and configure escalation so a teammate can take over.",
      },
    ],
  },
  {
    slug: "analytics",
    name: "Support Analytics",
    category: "Support analytics and CSAT",
    metaTitle: "AI Support Analytics & Customer Feedback — Cogni",
    metaDescription:
      "See Spark resolution rate, response time, conversation volume, CSAT feedback, unanswered questions and source trends in Cogni's support analytics dashboard.",
    eyebrow: "Analytics",
    title: "Support analytics that show what customers keep asking",
    description:
      "Understand how many conversations Spark resolves, where customers need a person and which questions repeat most. Cogni turns every conversation into clear operational insight.",
    directAnswer:
      "Cogni's support analytics dashboard tracks conversation volume, Spark resolution rate, average AI reply time, customer satisfaction and the questions and sources that appear most often.",
    highlights: [
      {
        title: "Spark resolution rate",
        body: "See how many AI-handled conversations closed without a human and what still needs a teammate.",
      },
      {
        title: "CSAT and feedback",
        body: "Collect ratings and comments after closed conversations and review low scores to improve service.",
      },
      {
        title: "Sources and questions",
        body: "Break down where conversations came from, which channels they use and which questions repeat most.",
      },
    ],
    steps: [
      {
        title: "Filter the period",
        body: "Choose a date range and compare conversation trends, resolution and satisfaction over time.",
      },
      {
        title: "Review AI and team performance",
        body: "See how Spark handles routine questions and where human teammates add the most value.",
      },
      {
        title: "Find repeated questions",
        body: "Use the common questions list to decide which pages, documents or saved answers need improving.",
      },
      {
        title: "Close the loop",
        body: "Update the knowledge base from unanswered questions and watch future resolution improve.",
      },
    ],
    useCaseSlugs: ["plumbing", "hvac", "roofing", "electrical"],
    compareSlugs: ["intercom", "zendesk", "freshdesk"],
    relatedFeatureSlugs: ["knowledge-base", "shared-inbox", "ai-customer-support"],
    faqs: [
      {
        question: "What metrics does Cogni track?",
        answer:
          "Cogni reports conversation volume, AI resolution rate, average AI reply time, customer satisfaction ratings and feedback, channel and source breakdowns, and common questions.",
      },
      {
        question: "Can I collect CSAT after a conversation?",
        answer:
          "Yes. Cogni can send a satisfaction card after a conversation closes, collect a rating and optional comment, and surface low ratings for review in the inbox.",
      },
      {
        question: "Can I compare time periods?",
        answer:
          "Yes. Choose a date range in the dashboard to compare periods and see how support performance changes after you update Spark or your knowledge base.",
      },
    ],
  },
  {
    slug: "integrations",
    name: "Integrations",
    category: "Composio integrations and webhooks",
    metaTitle: "AI Support Integrations: Slack, HubSpot & More — Cogni",
    metaDescription:
      "Connect Cogni to Gmail, Google Calendar, Slack, HubSpot, Discord, WhatsApp, Notion and more. Control which actions Spark can run automatically or with approval.",
    eyebrow: "Integrations",
    title: "Integrations that connect Spark to your workflow",
    description:
      "Turn on Composio integrations, connect accounts and control which actions Spark can run automatically or with approval — so customer conversations stay connected to the tools your team already uses.",
    directAnswer:
      "Cogni connects to apps like Gmail, Google Calendar, Slack, HubSpot, Discord, WhatsApp, Notion, Airtable and Google Sheets through Composio, with tool policies, approval requests and webhooks.",
    highlights: [
      {
        title: "Connected accounts",
        body: "Connect the tools your business already uses so Spark can look up context, send follow-ups and keep records in sync.",
      },
      {
        title: "Tool policies and approvals",
        body: "Choose which actions Spark can run automatically and which need a teammate's approval before anything happens.",
      },
      {
        title: "Webhooks and automations",
        body: "Send events to your own systems and keep lead capture, bookings and follow-ups connected to the rest of your workflow.",
      },
    ],
    steps: [
      {
        title: "Browse the catalog",
        body: "Open Integrations to see available apps, connect accounts and enable the tools your business needs.",
      },
      {
        title: "Set tool policies",
        body: "Mark actions as automatic or approval-required so Spark can help without taking risky actions on its own.",
      },
      {
        title: "Review approval requests",
        body: "When Spark proposes an action that needs approval, teammates approve or reject it right from the conversation.",
      },
      {
        title: "Connect webhooks",
        body: "Use webhooks and MCP access to connect conversations, leads and knowledge actions to your own systems.",
      },
    ],
    useCaseSlugs: ["plumbing", "hvac", "roofing", "electrical"],
    compareSlugs: ["hubspot", "zendesk", "front"],
    relatedFeatureSlugs: ["shared-inbox", "ai-customer-support", "analytics"],
    faqs: [
      {
        question: "Which apps can Cogni connect to?",
        answer:
          "Cogni uses Composio to connect apps such as Gmail, Google Calendar, Slack, HubSpot, Discord, WhatsApp, Notion, Airtable, Google Sheets, Cal.com and Microsoft Teams. Availability can vary by workspace.",
      },
      {
        question: "Can Spark take actions without approval?",
        answer:
          "You control tool policies. Choose which actions can run automatically and which require a teammate's approval before Spark executes them.",
      },
      {
        question: "Does Cogni support custom integrations?",
        answer:
          "Yes. Cogni exposes webhooks and an MCP server with scoped tokens so teams can connect conversations, leads and knowledge actions to their own tools.",
      },
    ],
  },
  {
    slug: "mcp",
    name: "MCP & Agent Access",
    category: "Remote MCP server",
    metaTitle: "Remote MCP Server for AI Agents — Cogni",
    metaDescription:
      "Connect Claude, Cursor, Codex or any MCP client to Cogni. Manage conversations, leads, knowledge, insights and Spark with scoped read or read & write tokens.",
    eyebrow: "MCP and agents",
    title: "Your support desk, available to every AI agent",
    description:
      "Cogni ships a remote Model Context Protocol server for every workspace. Give the AI tools your team already uses scoped access to conversations, leads, knowledge, insights and Spark settings — without leaving the chat.",
    directAnswer:
      "Cogni includes a remote MCP server at /api/mcp. Create a read-only or read-and-write token in Settings → MCP, connect any MCP client, and use workspace-scoped tools to inspect and update conversations, leads, knowledge, insights and agent settings.",
    highlights: [
      {
        title: "One remote endpoint",
        body: "Connect Claude, Cursor, Codex, Claude Desktop or any MCP-compatible client over streamable HTTP with a bearer token.",
      },
      {
        title: "Read and write tools",
        body: "Search knowledge, read conversations and leads, pull insights, reply to customers, add sources and publish Spark updates.",
      },
      {
        title: "Agent-readable docs",
        body: "llms.txt, llms-full.txt and agent-instructions.md publish the product facts and tool catalog in plain text.",
      },
    ],
    steps: [
      {
        title: "Create an MCP token",
        body: "Open Settings → MCP, choose read-only or read & write access, and copy the generated client config.",
      },
      {
        title: "Connect your client",
        body: "Paste the endpoint and bearer token into your MCP client or run the copied Claude Code command.",
      },
      {
        title: "Start with an overview",
        body: "Most agents begin with workspace_overview, then inspect conversations, knowledge, leads and insights before making changes.",
      },
      {
        title: "Review write actions",
        body: "Write tools are scoped to the token and recorded as audit events. Confirm customer-facing replies and changes with a teammate.",
      },
    ],
    useCaseSlugs: ["plumbing", "hvac", "roofing", "electrical"],
    compareSlugs: ["intercom", "zendesk", "chatwoot"],
    relatedFeatureSlugs: ["integrations", "shared-inbox", "knowledge-base"],
    faqs: [
      {
        question: "What is MCP?",
        answer:
          "Model Context Protocol is an open standard that lets AI assistants and agents call tools and read resources from another application. Cogni implements a remote MCP server so agents can work with a workspace directly.",
      },
      {
        question: "Which MCP clients work with Cogni?",
        answer:
          "Any client that supports remote streamable HTTP MCP servers with bearer authentication, including Claude, Claude Code, Cursor, Codex and other MCP-compatible tools.",
      },
      {
        question: "Is MCP access secure?",
        answer:
          "Yes. Tokens are workspace-scoped, hashed at rest, rate-limited, available in read-only or read-and-write scopes, and can be revoked at any time. Write calls are recorded as audit events.",
      },
    ],
  },
];

export function getFeaturePage(slug: string) {
  return FEATURE_PAGES.find((feature) => feature.slug === slug);
}
