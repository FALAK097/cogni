import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import {
  ArrowRight,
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
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { FaqAccordion } from "@/components/marketing/faq-accordion";
import { JsonLd } from "@/components/marketing/json-ld";
import { faqSchema } from "@/components/marketing/seo-schema";
import { ClosingDither } from "@/components/marketing/visuals/closing-dither";
import { DitherCorners } from "@/components/marketing/visuals/dither-corners";
import { FooterVisual } from "@/components/marketing/visuals/footer-visual";
import { HeroImageDither } from "@/components/marketing/visuals/hero-image-dither";
import { SignalDither } from "@/components/marketing/visuals/signal-dither";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/#spark", label: "Spark" },
  { href: "/#inbox", label: "Inbox" },
  { href: "/#knowledge", label: "Knowledge" },
  { href: "/#insights", label: "Insights" },
  { href: "/#integrations", label: "Integrations" },
] as const;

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
] as const;

function Logo({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      aria-label={`${BRAND.name} home`}
      className={cn(
        "inline-flex min-h-11 items-center gap-2.5 rounded-lg pr-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        className,
      )}
    >
      <CogniMascot size={44} mood="idle" />
      <span className="text-xl font-semibold tracking-tight">{BRAND.name}</span>
    </Link>
  );
}

function LandingNav() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              {link.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link
            to="/sign-in"
            className="hidden min-h-10 items-center rounded-lg px-3.5 text-sm font-medium text-foreground transition-colors duration-150 ease-out hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:inline-flex"
          >
            Sign in
          </Link>
          <Link
            to="/sign-in"
            className="group inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            Get started
            <ArrowRight className="size-3.5 transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
          </Link>
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  onClick={() => setMenuOpen(true)}
                  aria-label="Open menu"
                  className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 lg:hidden"
                >
                  <span className="flex flex-col gap-1">
                    <span className="block h-0.5 w-4 rounded-full bg-current" />
                    <span className="block h-0.5 w-4 rounded-full bg-current" />
                  </span>
                </button>
              }
            />
            <TooltipContent side="bottom">Open menu</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="right" className="w-[min(21rem,88vw)] bg-background p-0 shadow-none">
          <div className="flex items-center justify-between px-5 pt-5">
            <SheetTitle className="text-lg font-semibold">Menu</SheetTitle>
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    aria-label="Close menu"
                    className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  >
                    <span className="text-xl leading-none">×</span>
                  </button>
                }
              />
              <TooltipContent side="bottom">Close menu</TooltipContent>
            </Tooltip>
          </div>
          <nav aria-label="Mobile" className="mt-4 flex flex-col gap-1 px-3">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="inline-flex min-h-12 items-center rounded-xl px-4 text-base font-medium text-foreground hover:bg-muted"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-2 px-4 pt-6 pb-6">
            <Link
              to="/sign-in"
              onClick={() => setMenuOpen(false)}
              className="inline-flex h-12 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
            >
              Get started
            </Link>
            <Link
              to="/sign-in"
              onClick={() => setMenuOpen(false)}
              className="inline-flex h-12 items-center justify-center rounded-xl bg-muted text-sm font-medium text-foreground"
            >
              Sign in
            </Link>
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}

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
      <h2 className="text-3xl leading-[1.08] font-semibold tracking-[-0.04em] text-foreground sm:text-4xl lg:text-[2.75rem]">
        {title}
      </h2>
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
      <div className="pointer-events-none absolute inset-0 z-0 opacity-60">
        <SignalDither className="absolute inset-0 size-full" />
      </div>

      <div className="relative z-10 mx-auto max-w-[1200px] px-4 pt-12 pb-7 sm:px-6 sm:pt-16 sm:pb-8 lg:px-8 lg:pt-20">
        <div className="max-w-[1020px]">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
            <Sparkles className="size-4 text-primary" aria-hidden="true" />
            AI support for local businesses
          </p>
          <h1 className="mt-5 max-w-[15ch] text-[2.9rem] leading-[0.96] font-semibold tracking-[-0.06em] text-foreground sm:text-[4.25rem] lg:text-[5.4rem]">
            The support desk that answers and books.
          </h1>
          <p className="mt-6 max-w-[42rem] text-base leading-relaxed text-muted-foreground sm:text-lg">
            Cogni turns your website into Spark, your trained AI support assistant, with a shared
            inbox and knowledge base built for local businesses. Answer customers, capture leads and
            book jobs from one place.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              to="/sign-in"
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

        <div className="mt-12 sm:mt-16 lg:mt-20">
          <div className="relative overflow-hidden rounded-[26px] bg-background p-2.5 shadow-[0_24px_70px_rgba(18,26,54,0.08)] sm:rounded-[32px] sm:p-3.5">
            <HeroImageDither className="z-0" />
            <div className="relative z-10 overflow-hidden rounded-[20px] bg-background sm:rounded-[24px]">
              <div
                ref={tabListRef}
                role="tablist"
                aria-label="Product previews"
                className="flex items-center gap-1 overflow-x-auto bg-muted/60 px-2 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-2 sm:px-3"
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
                        "relative inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 rounded-t-2xl px-3.5 text-sm font-medium transition-[background-color,color] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:px-5 sm:text-[15px]",
                        active
                          ? "bg-background font-semibold text-foreground after:absolute after:inset-x-4 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary"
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

function ShiftSection() {
  return (
    <section className="bg-background py-14 sm:py-16">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-3 sm:gap-10">
          {[
            {
              title: "Answers in seconds",
              body: "Every visitor gets a useful reply from your own services, hours and policies.",
            },
            {
              title: "One shared inbox",
              body: "Spark and teammates work the same thread with takeover, labels, priority and snooze.",
            },
            {
              title: "Always improving",
              body: "See unanswered questions, fix the knowledge base once and improve the next answer.",
            },
          ].map((item) => (
            <div key={item.title}>
              <h3 className="text-lg font-semibold tracking-[-0.02em] text-foreground">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
            </div>
          ))}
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
    icon: Sparkles,
    title: "Spark knows your business.",
    body: "Point Cogni at your website. Spark learns your services, brand and policies, then stays tied to the sources it used.",
    image: "/assets/product/agent.png",
    alt: "Cogni Spark studio with appearance controls, behavior settings and live preview",
    points: [
      {
        icon: Sparkles,
        title: "Learns from your site",
        body: "Crawls your pages, extracts services and hours, and drafts starter answers you can edit.",
      },
      {
        icon: Globe,
        title: "Answers with sources",
        body: "Every answer can cite the page, document or Q&A it came from, so customers and teams can verify it.",
      },
      {
        icon: Zap,
        title: "Books and escalates",
        body: "Captures lead details, offers appointment windows and hands the thread to a teammate when a person should step in.",
      },
      {
        icon: Bot,
        title: "Stays in your control",
        body: "Set instructions, escalation keywords, model and behavior. Pause Spark per conversation at any time.",
      },
    ],
  },
  {
    id: "inbox",
    href: "/features/shared-inbox",
    linkLabel: "Explore shared inbox",
    icon: Inbox,
    title: "Every conversation in one calm place.",
    body: "A fast shared inbox built for real support work. Jump between threads, see context and act without losing your place.",
    image: "/assets/product/inbox.png",
    alt: "Cogni shared inbox with conversation list, thread, composer and customer insights",
    points: [
      {
        icon: Inbox,
        title: "Spark and people together",
        body: "Pause Spark, take over, resume and assign conversations with one click or shortcut.",
      },
      {
        icon: Users,
        title: "Context at a glance",
        body: "Contact details, lead history, source, labels, priority and conversation state live beside the thread.",
      },
      {
        icon: Check,
        title: "Macros and automation",
        body: "Bundle a reply, label, priority, snooze or close action and run it in one step.",
      },
      {
        icon: ShieldCheck,
        title: "Every record scoped",
        body: "Workspace membership is checked on every read and write, including search and attachments.",
      },
    ],
  },
  {
    id: "knowledge",
    href: "/features/knowledge-base",
    linkLabel: "Explore knowledge base",
    icon: BookOpen,
    title: "Answers with receipts.",
    body: "Add pages, PDFs, documents, notes and saved Q&A. Cogni retrieves the right snippets and searches website and document content together.",
    image: "/assets/product/knowledge.png",
    alt: "Cogni knowledge base listing sources, status, chunks and Q&A pairs",
    points: [
      {
        icon: Globe,
        title: "Web pages and sitemaps",
        body: "Import a page or crawl a sitemap, then keep sources fresh with scheduled syncs.",
      },
      {
        icon: Check,
        title: "Documents and Q&A",
        body: "Upload PDF, DOCX, TXT and Markdown files or write exact answers your team relies on.",
      },
      {
        icon: Sparkles,
        title: "Knowledge gaps",
        body: "See the questions Cogni could not answer and turn them into sources or saved answers.",
      },
    ],
  },
  {
    id: "widget",
    href: "/features/ai-chat-widget",
    linkLabel: "Explore AI chat widget",
    icon: Sparkles,
    title: "A widget that looks like your site.",
    body: "Match colors, bubbles, typography, radius and avatar to your brand. Preview every draft before you publish a version.",
    image: "/assets/product/widget.png",
    alt: "Cogni widget customization with appearance settings and live chat preview",
    points: [
      {
        icon: Sparkles,
        title: "Draft preview",
        body: "See your current settings, starter prompts and citations in the live widget preview.",
      },
      {
        icon: Globe,
        title: "Authorized domains",
        body: "Publish only on domains you allow, with exact or wildcard host checks.",
      },
      {
        icon: Lock,
        title: "Stable embed",
        body: "One script tag on your site; the chat UI loads in a same-origin iframe with a closed Shadow DOM launcher.",
      },
    ],
  },
  {
    id: "insights",
    href: "/features/analytics",
    linkLabel: "Explore support analytics",
    icon: Bot,
    title: "Know what customers keep asking.",
    body: "Conversation volume, Spark resolution, feedback and common questions in one clear view. Filter by date and compare periods.",
    image: "/assets/product/insights.png",
    alt: "Cogni analytics dashboard with Spark resolution rate, conversation trends and customer satisfaction",
    points: [
      {
        icon: Bot,
        title: "Spark resolution rate",
        body: "See how many Spark-handled conversations closed without a human and what still needs a teammate.",
      },
      {
        icon: Sparkles,
        title: "CSAT and feedback",
        body: "Collect ratings and comments after closed conversations and review low scores.",
      },
      {
        icon: Inbox,
        title: "Sources and questions",
        body: "Break down where conversations came from and which questions repeat most.",
      },
    ],
  },
  {
    id: "integrations",
    href: "/features/integrations",
    linkLabel: "Explore integrations",
    icon: Plug,
    title: "Connect the tools you already use.",
    body: "Turn on Composio integrations, connect accounts and control which actions Spark can run automatically or with approval.",
    image: "/assets/product/integrations.png",
    alt: "Cogni integrations grid with app logos, connected states and action controls",
    points: [
      {
        icon: Plug,
        title: "Connected accounts",
        body: "Link Gmail, Google Calendar, Slack, HubSpot, Discord, WhatsApp, Notion and more.",
      },
      {
        icon: ShieldCheck,
        title: "Tool policies",
        body: "Choose which actions Spark can run automatically and which need approval.",
      },
      {
        icon: Zap,
        title: "Webhooks and automations",
        body: "Keep every connected tool and team workflow in sync with the conversation.",
      },
    ],
  },
] as const;

function DefinitionSection() {
  return (
    <section className="bg-background py-10 sm:py-14">
      <div className="mx-auto grid max-w-[1200px] gap-6 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16 lg:px-8">
        <h2 className="text-3xl leading-[1.08] font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
          What is Cogni?
        </h2>
        <div className="space-y-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
          <p>
            <strong className="font-semibold text-foreground">
              Cogni is an AI support desk for local businesses.
            </strong>{" "}
            It turns your website into Spark, a trained AI support assistant that answers customer
            questions using your own services, hours and policies, then captures leads, offers
            booking prompts and hands conversations to your team in a shared inbox.
          </p>
          <p>
            Unlike a standalone chatbot, Cogni combines the website widget, AI assistant, knowledge
            base and shared inbox in one workspace — so unanswered questions become knowledge
            improvements and your team can take over at any time. Explore{" "}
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
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <SectionHeading
          title="Everything your front desk needs."
          body="Spark, the shared inbox and your knowledge base work as one system — built to answer, capture and hand off without switching tools."
        />
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.id}
                id={feature.id}
                className="scroll-mt-24 flex min-w-0 flex-col rounded-[28px] bg-muted/35 p-3 sm:p-4"
              >
                <div className="relative overflow-hidden rounded-[20px] bg-background">
                  <img
                    src={feature.image}
                    alt={feature.alt}
                    loading="lazy"
                    decoding="async"
                    className="h-auto w-full object-contain"
                  />
                  <DitherCorners />
                </div>
                <div className="flex flex-1 flex-col px-2 pt-5 pb-1 sm:px-3 sm:pb-2">
                  <div className="flex items-start gap-2">
                    <Icon className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                    <h3 className="text-lg leading-snug font-semibold tracking-[-0.02em] text-foreground">
                      {feature.title}
                    </h3>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {feature.body}
                  </p>
                  <ul className="mt-4 space-y-2.5">
                    {feature.points.map((point) => {
                      const PointIcon = point.icon;
                      return (
                        <li key={point.title} className="flex items-start gap-2">
                          <PointIcon
                            className="mt-0.5 size-3.5 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                          <p className="text-[13px] leading-relaxed text-muted-foreground">
                            <span className="font-medium text-foreground">{point.title}.</span>{" "}
                            {point.body}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                  {feature.id === "integrations" && (
                    <div className="mt-5 space-y-4">
                      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-3">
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
                    </div>
                  )}
                  <a
                    href={feature.href}
                    className="mt-auto inline-flex min-h-10 items-center gap-1.5 pt-4 text-sm font-semibold text-primary transition-opacity duration-150 ease-out hover:opacity-80"
                  >
                    {feature.linkLabel}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-20 bg-background py-16 sm:py-24">
      <div className="mx-auto grid max-w-[1200px] gap-12 px-4 sm:px-6 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16 lg:px-8">
        <SectionHeading title="Questions, answered." />
        <FaqAccordion items={FAQS} />
      </div>
    </section>
  );
}

export function ClosingCta() {
  return (
    <section className="bg-background py-6 sm:py-8">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="relative isolate overflow-hidden rounded-[28px] sm:rounded-[36px]">
          <div className="pointer-events-none absolute inset-0 -z-10">
            <ClosingDither className="absolute inset-0 size-full" />
          </div>
          <div className="relative flex flex-col items-start justify-between gap-8 px-6 py-10 sm:px-10 sm:py-12 lg:flex-row lg:items-center lg:px-12 lg:py-14">
            <div className="flex min-w-0 items-start gap-4">
              <CogniMascot size={56} mood="idle" />
              <div>
                <h2 className="max-w-xl text-3xl leading-[1.05] font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
                  Put your front desk to work.
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-foreground/85 sm:text-base">
                  Bring your website, documents and team. Cogni builds Spark, the inbox and
                  knowledge base around your business.
                </p>
              </div>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <Link
                to="/sign-in"
                className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                Get started
                <ArrowRight className="size-4 transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
              </Link>
              <Link
                to="/sign-in"
                className="inline-flex h-12 items-center justify-center rounded-full bg-background px-6 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-muted active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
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
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Waitlyze", href: "https://waitlyze.com/", external: true },
      { label: "Pinloom", href: "https://pinloom.morrowoodstudio.dev/", external: true },
      { label: "Morrowood Studio", href: "https://morrowoodstudio.dev/", external: true },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Features", href: "/features" },
      { label: "Use cases", href: "/use-cases" },
      { label: "Guides", href: "/guides" },
      { label: "FAQ", href: "/#faq" },
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Terms", href: "/terms" },
    ],
  },
  {
    title: "Compare",
    links: [
      { label: "Chatwoot", href: "/compare/chatwoot" },
      { label: "Intercom", href: "/compare/intercom" },
      { label: "Zendesk", href: "/compare/zendesk" },
      { label: "Tidio", href: "/compare/tidio" },
      { label: "Freshdesk", href: "/compare/freshdesk" },
      { label: "Crisp", href: "/compare/crisp" },
      { label: "HubSpot", href: "/compare/hubspot" },
      { label: "Help Scout", href: "/compare/helpscout" },
      { label: "Front", href: "/compare/front" },
      { label: "All comparisons", href: "/compare" },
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
      <div className="mx-auto max-w-[1200px] px-4 pt-12 pb-10 sm:px-6 sm:pt-14 lg:px-8">
        <div className="grid gap-10 pb-12 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.65fr)_minmax(0,0.65fr)_minmax(0,0.65fr)_minmax(0,1.05fr)] lg:gap-8">
          <div className="max-w-sm">
            <Logo />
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
                    className="inline-flex size-10 cursor-pointer items-center justify-center text-muted-foreground transition-[color,transform] duration-150 ease-out hover:text-foreground active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  >
                    <Icon className="size-5" aria-hidden="true" />
                  </a>
                );
              })}
            </div>
          </div>

          {FOOTER_COLUMNS.map((column) => (
            <nav key={column.title} aria-label={`${column.title} links`}>
              <h2 className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
                {column.title}
              </h2>
              <ul
                className={cn(
                  "mt-3 space-y-0.5",
                  column.title === "Compare" && "grid grid-cols-2 gap-x-4 gap-y-0.5 space-y-0",
                )}
              >
                {column.links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      target={"external" in link && link.external ? "_blank" : undefined}
                      rel={"external" in link && link.external ? "noreferrer" : undefined}
                      className={footerLinkClass}
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="flex flex-col gap-2 text-xs leading-relaxed text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-6 sm:text-sm">
          <p>© 2026 Pinloom · Open source under the MIT License</p>
          <p>
            Built by{" "}
            <a
              href="https://morrowoodstudio.dev/"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Morrowood Studio
            </a>
          </p>
          <p>
            <a
              href="https://pinloom.morrowoodstudio.dev/privacy"
              target="_blank"
              rel="noreferrer"
              className="text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Privacy
            </a>{" "}
            ·{" "}
            <a
              href="https://pinloom.morrowoodstudio.dev/terms"
              target="_blank"
              rel="noreferrer"
              className="text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Terms
            </a>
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
      <LandingNav />
      <main id="main">
        <Hero />
        <ShiftSection />
        <DefinitionSection />
        <FeatureGrid />
        <FaqSection />
        <ClosingCta />
      </main>
      <LandingFooter />
    </div>
  );
}
