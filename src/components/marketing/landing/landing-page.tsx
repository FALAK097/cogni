import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bot,
  Check,
  Github,
  Globe,
  Inbox,
  Lock,
  Mail,
  Plug,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "@/components/icons";
import { FaqSection } from "@/components/marketing/faq-accordion";
import { JsonLd } from "@/components/marketing/json-ld";
import { AgentReadySection } from "@/components/marketing/landing/agent-ready-section";
import { AskAiSection } from "@/components/marketing/landing/ask-ai-section";
import { PricingSection } from "@/components/marketing/landing/pricing-section";
import { MarketingHeader, MarketingLogo } from "@/components/marketing/marketing-header";
import { faqSchema } from "@/components/marketing/seo-schema";
import { ClosingDither } from "@/components/marketing/visuals/closing-dither";
import { DitherCorners } from "@/components/marketing/visuals/dither-corners";
import { FooterVisual } from "@/components/marketing/visuals/footer-visual";
import { HeroImageDither } from "@/components/marketing/visuals/hero-image-dither";
import { SignalDither } from "@/components/marketing/visuals/signal-dither";
import { cn } from "@/lib/utils";

const INTEGRATION_LOGOS = [
  { src: "/assets/icons/slack.svg", name: "Slack" },
  { src: "/assets/icons/gmail.svg", name: "Gmail" },
  { src: "/assets/icons/google-calendar.svg", name: "Google Calendar" },
  { src: "/assets/icons/hubspot.svg", name: "HubSpot" },
  { src: "/assets/icons/whatsapp.svg", name: "WhatsApp" },
  { src: "/assets/icons/discord.svg", name: "Discord" },
  { src: "/assets/icons/resend-dark.svg", name: "Resend" },
  { src: "/assets/icons/google-chat.svg", name: "Google Chat" },
] as const;

const FAQS = [
  {
    question: "What does Cogni need to get started?",
    answer:
      "Your website. Cogni reads your public pages, brand, services and hours, then creates a workspace with Spark, knowledge sources and starter answers. Add up to three documents during setup.",
  },
  {
    question: "Can I edit what Spark says?",
    answer:
      "Yes. Change the name, welcome message, instructions, escalation keywords, colors, widget behavior and knowledge sources at any time. Publishing your changes makes them live on your site.",
  },
  {
    question: "Does Spark hand off to a person?",
    answer:
      "Yes. Escalation keywords, low-confidence answers and visitor requests can pause Spark and move the conversation into the shared inbox for a teammate to take over.",
  },
  {
    question: "Which tools can Cogni connect to?",
    answer:
      "Composio connects apps like Gmail, Google Calendar, Slack, HubSpot, Discord, WhatsApp, Notion, Airtable, Google Sheets and form tools. Webhooks and tool policies are covered in Integrations.",
  },
  {
    question: "Is Cogni an AI chatbot or a support desk?",
    answer:
      "Cogni is both: a website AI chat widget powered by Spark, and a full support desk with a shared inbox, knowledge base, lead capture, booking prompts and analytics. Spark answers grounded in your content and hands conversations to your team when needed.",
  },
  {
    question: "What types of local businesses use Cogni?",
    answer:
      "Cogni is built for local service businesses such as plumbers, HVAC companies, roofers, electricians, cleaners and other teams that answer the same service, hours, pricing and booking questions every day.",
  },
  {
    question: "Where does Cogni run?",
    answer:
      "Cogni runs on Cloudflare Workers with D1, R2, Queues, Workflows, Vectorize and Durable Objects. Each workspace is isolated by membership checks on every query and resource.",
  },
  {
    question: "How much does Cogni cost?",
    answer:
      "Managed cloud plans are Starter ($29/mo or $24/mo billed yearly), Growth ($79/mo or $65/mo billed yearly), and custom Enterprise. There is no free hosted plan, and every paid plan includes a 7-day refund policy. You can also self-host Cogni for free under the MIT License.",
  },
  {
    question: "Can I self-host Cogni for free?",
    answer:
      "Yes. Cogni is open source under the MIT License. One command provisions Cloudflare D1, R2, Vectorize, Queues and Email, sets secrets with SELF_HOSTED=true, runs migrations and deploys every feature with zero license fees. Follow our self-hosting guide for the exact command.",
  },
  {
    question: "Does Cogni work with AI agents and MCP?",
    answer:
      "Yes. Every workspace includes a remote MCP server at /api/mcp with read-only or read-and-write tokens. Connect Claude, Cursor, Codex or any MCP client to inspect insights, reply to conversations, manage leads and knowledge, and update Spark. Plain-text agent docs are available at /llms.txt and /agent-instructions.md.",
  },
  {
    question: "What is your refund policy?",
    answer:
      "Every managed subscription includes a 7-day money-back guarantee from the date of any charge (initial purchase or renewal, monthly or yearly). Email hello@morrowoodstudio.dev to request a full refund through Dodo Payments.",
  },
] as const;

function SectionHeading({
  title,
  body,
  align = "left",
}: {
  title: ReactNode;
  body?: string;
  align?: "left" | "center";
}) {
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center")}>
      <h2 className="font-display text-heading-1 text-foreground">{title}</h2>
      {body && (
        <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">{body}</p>
      )}
    </div>
  );
}

const HERO_PREVIEWS = [
  {
    id: "conversations",
    label: "Conversations",
    icon: Inbox,
    src: "/assets/product/inbox.png",
    alt: "Cogni shared inbox with conversations, customer details and Spark handoff controls",
  },
  {
    id: "spark",
    label: "Spark",
    icon: Bot,
    src: "/assets/product/agent.png",
    alt: "Cogni Spark studio with appearance controls, behavior settings and live preview",
  },
  {
    id: "knowledge",
    label: "Knowledge",
    icon: BookOpen,
    src: "/assets/product/knowledge.png",
    alt: "Cogni knowledge base listing sources, status, chunks and Q&A pairs",
  },
  {
    id: "integrations",
    label: "Integrations",
    icon: Plug,
    src: "/assets/product/integrations.png",
    alt: "Cogni integrations grid with app logos, connected states and action controls",
  },
] as const;

type HeroPreviewId = (typeof HERO_PREVIEWS)[number]["id"];

function Hero() {
  const [activePreview, setActivePreview] = useState<HeroPreviewId>("conversations");
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const list = tabListRef.current;
    const tab = tabRefs.current[activePreview];
    if (!list || !tab) return;
    const left = tab.offsetLeft;
    const right = left + tab.offsetWidth;
    if (left < list.scrollLeft) {
      list.scrollTo({ left: Math.max(0, left - 8), behavior: "smooth" });
    } else if (right > list.scrollLeft + list.clientWidth) {
      list.scrollTo({ left: right - list.clientWidth + 8, behavior: "smooth" });
    }
  }, [activePreview]);

  function focusPreview(id: HeroPreviewId) {
    setActivePreview(id);
    requestAnimationFrame(() => tabRefs.current[id]?.focus());
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = HERO_PREVIEWS.length - 1;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = index === last ? 0 : index + 1;
    if (event.key === "ArrowLeft") nextIndex = index === 0 ? last : index - 1;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = last;
    if (nextIndex === null) return;
    event.preventDefault();
    focusPreview(HERO_PREVIEWS[nextIndex]!.id);
  }

  return (
    <section className="relative isolate overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-0 z-0 hidden opacity-60 lg:block">
        <SignalDither className="absolute inset-0 size-full" />
      </div>

      <div className="container-page relative z-10 pt-12 pb-8 sm:pt-16 lg:pt-24">
        <div className="max-w-4xl">
          <h1 className="max-w-3xl font-display text-display text-foreground">
            The support desk that answers and books.
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Cogni turns your website into Spark, a trained AI support assistant, with a shared inbox
            and knowledge base built for local businesses. Plans from $29/mo, or self-host free
            under MIT.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              to="/sign-up"
              className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Get started
              <ArrowRight className="size-4 transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
            </Link>
            <a
              href="#inbox"
              className="inline-flex h-12 items-center justify-center rounded-full bg-muted px-6 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Explore the product
            </a>
          </div>
        </div>

        <div className="mt-12 sm:mt-16">
          <div className="relative overflow-hidden rounded-3xl bg-surface-subtle p-3 sm:p-4">
            <HeroImageDither className="z-0" />
            <div className="relative z-10 overflow-hidden rounded-2xl bg-background">
              <div
                ref={tabListRef}
                role="tablist"
                aria-label="Product previews"
                className="flex items-center gap-2 overflow-x-auto bg-muted/60 px-2 pt-2 no-scrollbar sm:px-3"
              >
                {HERO_PREVIEWS.map((preview, index) => {
                  const Icon = preview.icon;
                  const active = activePreview === preview.id;
                  return (
                    <button
                      key={preview.id}
                      ref={(node) => {
                        tabRefs.current[preview.id] = node;
                      }}
                      id={`hero-tab-${preview.id}`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-controls={`hero-panel-${preview.id}`}
                      tabIndex={active ? 0 : -1}
                      onClick={() => setActivePreview(preview.id)}
                      onKeyDown={(event) => handleTabKeyDown(event, index)}
                      className={cn(
                        "relative inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 rounded-t-2xl px-4 text-sm font-medium transition-[background-color,color] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:px-6",
                        active
                          ? "bg-background font-semibold text-foreground after:absolute after:inset-x-4 after:bottom-0 after:h-1 after:rounded-full after:bg-primary"
                          : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
                      )}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                      {preview.label}
                    </button>
                  );
                })}
              </div>
              <div className="relative grid bg-background">
                {HERO_PREVIEWS.map((preview, index) => {
                  const active = activePreview === preview.id;
                  return (
                    <div
                      key={preview.id}
                      id={`hero-panel-${preview.id}`}
                      role="tabpanel"
                      aria-labelledby={`hero-tab-${preview.id}`}
                      aria-hidden={!active}
                      className={cn(
                        "relative col-start-1 row-start-1 transition-opacity duration-200 ease-out motion-reduce:transition-none",
                        active ? "z-10 opacity-100" : "pointer-events-none z-0 opacity-0",
                      )}
                    >
                      <img
                        src={preview.src}
                        alt={preview.alt}
                        loading="eager"
                        decoding="async"
                        fetchPriority={index === 0 ? "high" : "auto"}
                        className="h-auto w-full object-contain"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const FEATURES = [
  {
    id: "spark",
    href: "/features/ai-customer-support",
    linkLabel: "Explore AI customer support",
    title: "Spark knows your business.",
    body: "Point Cogni at your website. Spark learns your services, brand and policies, then stays tied to the sources it used.",
    image: "/assets/product/agent.png",
    alt: "Cogni Spark studio with appearance controls, behavior settings and live preview",
    points: [
      {
        icon: Sparkles,
        title: "Learns from your site",
        body: "Crawls pages, extracts services and hours, and drafts editable starter answers.",
      },
      {
        icon: Globe,
        title: "Answers with sources",
        body: "Cites the page, document or Q&A behind every answer.",
      },
      {
        icon: Zap,
        title: "Books and escalates",
        body: "Captures leads, offers slots and hands threads to teammates.",
      },
    ],
  },
  {
    id: "inbox",
    href: "/features/shared-inbox",
    linkLabel: "Explore shared inbox",
    title: "Every conversation in one calm place.",
    body: "A fast shared inbox built for real support work. Jump between threads, see context and act without losing your place.",
    image: "/assets/product/inbox.png",
    alt: "Cogni shared inbox with conversation list, thread, composer and customer insights",
    points: [
      {
        icon: Inbox,
        title: "Spark and people together",
        body: "Pause Spark, take over, resume and assign threads in one click.",
      },
      {
        icon: Users,
        title: "Context at a glance",
        body: "Contact details, lead history, labels and priority sit beside the thread.",
      },
      {
        icon: Check,
        title: "Macros and automation",
        body: "Run a reply, label, priority, snooze or close in one step.",
      },
    ],
  },
  {
    id: "knowledge",
    href: "/features/knowledge-base",
    linkLabel: "Explore knowledge base",
    title: "Answers with receipts.",
    body: "Add pages, PDFs, documents, notes and saved Q&A. Cogni retrieves the right snippets across web and document sources together.",
    image: "/assets/product/knowledge.png",
    alt: "Cogni knowledge base listing sources, status, chunks and Q&A pairs",
    points: [
      {
        icon: Globe,
        title: "Web pages and sitemaps",
        body: "Import a page or crawl a sitemap with scheduled syncs.",
      },
      {
        icon: Check,
        title: "Documents and Q&A",
        body: "Upload PDF, DOCX, TXT and Markdown files or write exact answers.",
      },
      {
        icon: Sparkles,
        title: "Knowledge gaps",
        body: "Spot unanswered questions and turn them into saved answers.",
      },
    ],
  },
  {
    id: "widget",
    href: "/features/ai-chat-widget",
    linkLabel: "Explore AI chat widget",
    title: "A widget that looks like your site.",
    body: "Match colors, bubbles, typography, radius and avatar to your brand. Preview every draft before you publish.",
    image: "/assets/product/widget.png",
    alt: "Cogni widget customization with appearance settings and live chat preview",
    points: [
      {
        icon: Sparkles,
        title: "Draft preview",
        body: "Inspect settings, starter prompts and citations before going live.",
      },
      {
        icon: Globe,
        title: "Authorized domains",
        body: "Allow exact or wildcard hosts before the widget loads.",
      },
      {
        icon: Lock,
        title: "Stable embed",
        body: "One script tag mounting an isolated iframe with a Shadow DOM launcher.",
      },
    ],
  },
  {
    id: "insights",
    href: "/features/analytics",
    linkLabel: "Explore support analytics",
    title: "Know what customers keep asking.",
    body: "Conversation volume, Spark resolution, feedback and common questions in one view. Filter by date and compare periods.",
    image: "/assets/product/insights.png",
    alt: "Cogni analytics dashboard with Spark resolution rate, conversation trends and customer satisfaction",
    points: [
      {
        icon: Bot,
        title: "Spark resolution rate",
        body: "Track how many threads Spark closes without a human.",
      },
      {
        icon: Sparkles,
        title: "CSAT and feedback",
        body: "Collect ratings and comments after closed conversations.",
      },
      {
        icon: Inbox,
        title: "Sources and questions",
        body: "See where traffic starts and which questions repeat most.",
      },
    ],
  },
  {
    id: "integrations",
    href: "/features/integrations",
    linkLabel: "Explore integrations",
    title: "Connect the tools you already use.",
    body: "Turn on Composio integrations, connect accounts and control which actions Spark runs automatically or with approval.",
    image: "/assets/product/integrations.png",
    alt: "Cogni integrations grid with app logos, connected states and action controls",
    points: [
      {
        icon: Plug,
        title: "Connected accounts",
        body: "Link Gmail, Google Calendar, Slack, HubSpot, WhatsApp, Notion and more.",
      },
      {
        icon: ShieldCheck,
        title: "Tool policies",
        body: "Approve actions individually or let Spark run them automatically.",
      },
      {
        icon: Zap,
        title: "Webhooks and automations",
        body: "Keep external tools in sync with every conversation.",
      },
    ],
  },
] as const;

function DefinitionSection() {
  return (
    <section className="bg-background py-12 sm:py-16">
      <div className="container-page grid gap-6 lg:grid-cols-2 lg:gap-16">
        <h2 className="font-display text-heading-1 text-foreground">What is Cogni?</h2>
        <div className="space-y-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
          <p>
            <strong className="font-semibold text-foreground">
              Cogni is an AI support desk for local businesses.
            </strong>{" "}
            It turns your website into Spark, a trained assistant that answers from your services,
            hours and policies, captures leads and hands threads to your team in a shared inbox.
          </p>
          <p>
            Explore{" "}
            <a
              href="/features/ai-customer-support"
              className="font-medium text-primary underline underline-offset-4 hover:opacity-80"
            >
              AI customer support
            </a>
            ,{" "}
            <a
              href="/features/ai-chat-widget"
              className="font-medium text-primary underline underline-offset-4 hover:opacity-80"
            >
              the AI chat widget
            </a>
            ,{" "}
            <a
              href="/features/shared-inbox"
              className="font-medium text-primary underline underline-offset-4 hover:opacity-80"
            >
              the shared inbox
            </a>
            , or{" "}
            <a
              href="/use-cases"
              className="font-medium text-primary underline underline-offset-4 hover:opacity-80"
            >
              use cases for local trades
            </a>
            .
          </p>
        </div>
      </div>
    </section>
  );
}

function FeatureGrid() {
  const integrationLogos = [
    ...INTEGRATION_LOGOS,
    { src: "/assets/icons/cal-com.svg", name: "Cal.com" },
    { src: "/assets/icons/microsoft-teams.svg", name: "Microsoft Teams" },
  ];
  return (
    <section className="bg-background py-16 sm:py-24">
      <div className="container-page">
        <SectionHeading
          title="Everything your front desk needs."
          body="Spark, the shared inbox and your knowledge base work as one system."
        />
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <article
              key={feature.id}
              id={feature.id}
              className="scroll-mt-24 flex min-w-0 flex-col rounded-3xl bg-surface-subtle p-4"
            >
              <div className="relative overflow-hidden rounded-2xl bg-background">
                <img
                  src={feature.image}
                  alt={feature.alt}
                  loading="lazy"
                  decoding="async"
                  className="h-auto w-full object-contain"
                />
                <DitherCorners />
              </div>
              <div className="flex flex-1 flex-col px-2 pt-6 pb-2">
                <h3 className="text-lg leading-snug font-semibold tracking-[-0.02em] text-foreground">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{feature.body}</p>
                <ul className="mt-4 space-y-3">
                  {feature.points.map((point) => {
                    const PointIcon = point.icon;
                    return (
                      <li key={point.title} className="flex items-start gap-2">
                        <PointIcon
                          className="mt-1 size-4 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        <p className="text-sm leading-relaxed text-muted-foreground">
                          <span className="font-medium text-foreground">{point.title}.</span>{" "}
                          {point.body}
                        </p>
                      </li>
                    );
                  })}
                </ul>
                {feature.id === "integrations" && (
                  <div className="mt-6 flex flex-wrap items-center gap-4">
                    {integrationLogos.map((logo) => (
                      <img
                        key={logo.name}
                        src={logo.src}
                        alt={logo.name}
                        title={logo.name}
                        width={24}
                        height={24}
                        loading="lazy"
                        className="h-6 w-auto max-w-16 object-contain"
                      />
                    ))}
                  </div>
                )}
                <a
                  href={feature.href}
                  className="mt-auto inline-flex min-h-11 items-center gap-2 pt-4 text-sm font-semibold text-primary transition-opacity duration-150 ease-out hover:opacity-80"
                >
                  {feature.linkLabel}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function LandingFaqSection() {
  return <FaqSection id="faq" title="The short answers." items={FAQS} />;
}

export function ClosingCta() {
  return (
    <section className="bg-background py-8">
      <div className="container-page">
        <div className="relative isolate overflow-hidden rounded-3xl bg-muted">
          <div className="pointer-events-none absolute inset-0 -z-10">
            <ClosingDither className="absolute inset-0 size-full" />
          </div>
          <div className="relative flex flex-col items-start justify-between gap-8 px-6 py-12 sm:px-8 sm:py-12 lg:flex-row lg:items-center lg:px-12 lg:py-16">
            <div className="flex min-w-0 items-start gap-4">
              <CogniMascot size={56} mood="idle" />
              <div>
                <h2 className="max-w-xl font-display text-heading-1 text-foreground">
                  Put your front desk to work.
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-foreground/90 sm:text-base">
                  Bring your website, documents and team. Cogni builds Spark, the inbox and
                  knowledge base around your business.
                </p>
              </div>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <Link
                to="/sign-up"
                className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                Get started
                <ArrowRight className="size-4 transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
              </Link>
              <Link
                to="/sign-in"
                className="inline-flex h-12 items-center justify-center rounded-full bg-background px-6 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-background/90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const FOOTER_COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Spark", href: "/#spark" },
      { label: "Conversations", href: "/#inbox" },
      { label: "Knowledge Base", href: "/#knowledge" },
      { label: "Integrations", href: "/#integrations" },
      { label: "Insights", href: "/#insights" },
      { label: "Pricing", href: "/#pricing" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Waitlyze", href: "https://waitlyze.com/", external: true, companyLink: true },
      {
        label: "Pinloom",
        href: "https://pinloom.morrowoodstudio.dev/",
        external: true,
        companyLink: true,
      },
      {
        label: "Morrowood Studio",
        href: "https://morrowoodstudio.dev/",
        external: true,
        companyLink: true,
      },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Features", href: "/features" },
      { label: "MCP & agents", href: "/mcp" },
      { label: "Agent instructions", href: "/agent-instructions.md" },
      { label: "Use cases", href: "/use-cases" },
      { label: "Guides", href: "/guides" },
      { label: "Self-hosting guide", href: "/guides/self-hosting-cogni" },
      { label: "FAQ", href: "/#faq" },
      { label: "Refund Policy", href: "/refund-policy" },
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Terms", href: "/terms" },
    ],
  },
  {
    title: "Community",
    links: [
      {
        label: "Feedback",
        href: "https://cogni.userjot.com/feedback",
        external: true,
        rel: "noopener",
      },
      {
        label: "Roadmap",
        href: "https://cogni.userjot.com/roadmap",
        external: true,
        rel: "noopener",
      },
      {
        label: "Changelog",
        href: "https://cogni.userjot.com/updates",
        external: true,
        rel: "noopener",
      },
    ],
  },
  {
    title: "Compare",
    links: [
      { label: "Cogni vs Chatwoot", href: "/compare/chatwoot" },
      { label: "Cogni vs Intercom", href: "/compare/intercom" },
      { label: "Cogni vs Zendesk", href: "/compare/zendesk" },
      { label: "Cogni vs Tidio", href: "/compare/tidio" },
      { label: "Cogni vs Freshdesk", href: "/compare/freshdesk" },
      { label: "Cogni vs Crisp", href: "/compare/crisp" },
      { label: "Cogni vs HubSpot Service Hub", href: "/compare/hubspot" },
      { label: "Cogni vs Help Scout", href: "/compare/helpscout" },
      { label: "Cogni vs Front", href: "/compare/front" },
      { label: "All comparisons →", href: "/compare", accent: true },
    ],
  },
] as const;

const FOOTER_SOCIALS = [
  {
    label: "GitHub",
    href: "https://github.com/FALAK097/cogni",
    icon: Github,
  },
  {
    label: "Email hello@morrowoodstudio.dev",
    href: "mailto:hello@morrowoodstudio.dev",
    icon: Mail,
  },
] as const;

const footerLinkClass =
  "inline-flex min-h-11 items-center rounded-md text-sm text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-9";

export function LandingFooter() {
  return (
    <footer className="bg-background">
      <div className="container-page pt-12 pb-12 sm:pt-16">
        <div className="grid gap-12 pb-12 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.65fr)_minmax(0,0.65fr)_minmax(0,0.65fr)_minmax(0,0.65fr)_minmax(0,1.05fr)] lg:gap-8">
          <div className="max-w-sm">
            <MarketingLogo />
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              The AI support desk for local businesses. Spark answers, captures leads and books jobs
              while your team stays in control.
            </p>
            <div className="mt-4 flex items-center gap-3">
              {FOOTER_SOCIALS.map((social) => {
                const Icon = social.icon;
                return (
                  <a
                    key={social.label}
                    href={social.href}
                    target={social.href.startsWith("http") ? "_blank" : undefined}
                    rel={social.href.startsWith("http") ? "noreferrer" : undefined}
                    aria-label={social.label}
                    className="inline-flex size-11 cursor-pointer items-center justify-center text-muted-foreground transition-[color,transform] duration-150 ease-out hover:text-foreground active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  >
                    <Icon className="size-5" aria-hidden="true" />
                  </a>
                );
              })}
            </div>
          </div>

          {FOOTER_COLUMNS.map((column) => (
            <nav key={column.title} aria-label={`${column.title} links`}>
              <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                {column.title}
              </h2>
              <ul className="mt-3 space-y-1">
                {column.links.map((link) => {
                  const isCompany = "companyLink" in link && link.companyLink;
                  const isAccent = "accent" in link && link.accent;
                  return (
                    <li key={link.label}>
                      <a
                        href={link.href}
                        target={"external" in link && link.external ? "_blank" : undefined}
                        rel={
                          "external" in link && link.external
                            ? "rel" in link && link.rel
                              ? link.rel
                              : isCompany
                                ? "noopener"
                                : "noreferrer"
                            : undefined
                        }
                        className={cn(
                          footerLinkClass,
                          isCompany && "group font-medium text-primary hover:text-primary-hover",
                          isAccent && "font-semibold text-primary hover:text-primary",
                        )}
                      >
                        {link.label}
                        {isCompany ? (
                          <ArrowUpRight
                            className="ml-1 size-3.5 shrink-0 text-primary transition-transform duration-150 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                            aria-hidden="true"
                          />
                        ) : null}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </nav>
          ))}
        </div>

        <div className="flex flex-col gap-2 text-xs leading-relaxed text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-6 sm:text-sm">
          <p>© 2026 Cogni · Open source under the MIT License</p>
          <p>
            Built by{" "}
            <a
              href="https://morrowoodstudio.dev/"
              target="_blank"
              rel="noopener"
              className="font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Morrowood Studio
            </a>
          </p>
          <p className="flex flex-wrap items-center gap-x-2">
            <Link
              to="/privacy-policy"
              className="text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Privacy
            </Link>
            <span aria-hidden="true">·</span>
            <Link
              to="/terms"
              className="text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Terms
            </Link>
            <span aria-hidden="true">·</span>
            <Link
              to="/refund-policy"
              className="text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Refunds
            </Link>
          </p>
        </div>
      </div>
      <div className="relative h-12 overflow-hidden sm:h-16">
        <FooterVisual className="absolute inset-0 size-full" />
      </div>
    </footer>
  );
}

export function LandingPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <JsonLd data={faqSchema(FAQS)} />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-full focus:bg-primary focus:px-4 focus:text-sm focus:font-semibold focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <MarketingHeader variant="landing" />
      <main id="main">
        <Hero />
        <DefinitionSection />
        <FeatureGrid />
        <PricingSection />
        <AgentReadySection />
        <AskAiSection />
        <LandingFaqSection />
        <ClosingCta />
      </main>
      <LandingFooter />
    </div>
  );
}
