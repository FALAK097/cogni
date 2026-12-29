import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import {
  ArrowRight,
  BookOpen,
  Bot,
  Check,
  ChevronDown,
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
import { ClosingDither } from "@/components/marketing/visuals/closing-dither";
import { FooterVisual } from "@/components/marketing/visuals/footer-visual";
import { HeroImageDither } from "@/components/marketing/visuals/hero-image-dither";
import { SignalDither } from "@/components/marketing/visuals/signal-dither";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "#spark", label: "Spark" },
  { href: "#inbox", label: "Inbox" },
  { href: "#knowledge", label: "Knowledge" },
  { href: "#insights", label: "Insights" },
  { href: "#integrations", label: "Integrations" },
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

function BrowserFrame({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={cn("h-auto w-full object-contain", className)}
    />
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

function FeatureLine({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Inbox;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{children}</p>
      </div>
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
    <section className="relative overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[560px] opacity-55 [mask-image:radial-gradient(ellipse_at_74%_12%,black_0%,transparent_68%)] sm:h-[720px]">
        <SignalDither className="absolute inset-0 size-full" />
      </div>

      <div className="relative z-10 mx-auto max-w-[1200px] px-4 pt-12 pb-14 sm:px-6 sm:pt-16 lg:px-8 lg:pt-20 lg:pb-20">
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

function SparkSection() {
  return (
    <section id="spark" className="scroll-mt-20 bg-background py-16 sm:py-24">
      <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16 lg:px-8">
        <div>
          <SectionHeading
            title="Spark knows your business."
            body="Point Cogni at your website. Spark learns your services, brand and policies, then stays tied to the sources it used."
          />
          <div className="mt-8 space-y-6">
            <FeatureLine icon={Sparkles} title="Learns from your site">
              Crawls your pages, extracts services and hours, and drafts starter answers you can
              edit.
            </FeatureLine>
            <FeatureLine icon={Globe} title="Answers with sources">
              Every answer can cite the page, document or Q&A it came from, so customers and teams
              can verify it.
            </FeatureLine>
            <FeatureLine icon={Zap} title="Books and escalates">
              Captures lead details, offers appointment windows and hands the thread to a teammate
              when a person should step in.
            </FeatureLine>
            <FeatureLine icon={Bot} title="Stays in your control">
              Set instructions, escalation keywords, model and behavior. Pause Spark per
              conversation at any time.
            </FeatureLine>
          </div>
        </div>
        <BrowserFrame
          src="/assets/product/agent.png"
          alt="Cogni Spark studio with appearance controls, behavior settings and live preview"
        />
      </div>
    </section>
  );
}

function InboxSection() {
  return (
    <section id="inbox" className="scroll-mt-20 bg-background py-16 sm:py-24">
      <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 sm:px-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16 lg:px-8">
        <BrowserFrame
          src="/assets/product/inbox.png"
          alt="Cogni shared inbox with conversation list, thread, composer and customer insights"
          className="order-2 lg:order-1"
        />
        <div className="order-1 lg:order-2">
          <SectionHeading
            title="Every conversation in one calm place."
            body="A fast shared inbox built for real support work. Jump between threads, see context and act without losing your place."
          />
          <div className="mt-8 space-y-6">
            <FeatureLine icon={Inbox} title="Spark and people together">
              Pause Spark, take over, resume and assign conversations with one click or shortcut.
            </FeatureLine>
            <FeatureLine icon={Users} title="Context at a glance">
              Contact details, lead history, source, labels, priority and conversation state live
              beside the thread.
            </FeatureLine>
            <FeatureLine icon={Check} title="Macros and automation">
              Bundle a reply, label, priority, snooze or close action and run it in one step.
            </FeatureLine>
            <FeatureLine icon={ShieldCheck} title="Every record scoped">
              Workspace membership is checked on every read and write, including search and
              attachments.
            </FeatureLine>
          </div>
        </div>
      </div>
    </section>
  );
}

function KnowledgeSection() {
  return (
    <section id="knowledge" className="scroll-mt-20 bg-background py-16 sm:py-24">
      <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16 lg:px-8">
        <div>
          <SectionHeading
            title="Answers with receipts."
            body="Add pages, PDFs, documents, notes and saved Q&A. Cogni retrieves the right snippets and searches website and document content together."
          />
          <div className="mt-8 space-y-6">
            <FeatureLine icon={Globe} title="Web pages and sitemaps">
              Import a page or crawl a sitemap, then keep sources fresh with scheduled syncs.
            </FeatureLine>
            <FeatureLine icon={Check} title="Documents and Q&A">
              Upload PDF, DOCX, TXT and Markdown files or write exact answers your team relies on.
            </FeatureLine>
            <FeatureLine icon={Sparkles} title="Knowledge gaps">
              See the questions Cogni could not answer and turn them into sources or saved answers.
            </FeatureLine>
          </div>
        </div>
        <BrowserFrame
          src="/assets/product/knowledge.png"
          alt="Cogni knowledge base listing sources, status, chunks and Q&A pairs"
        />
      </div>
    </section>
  );
}

function InsightsSection() {
  return (
    <section id="insights" className="scroll-mt-20 bg-background py-16 sm:py-24">
      <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 sm:px-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16 lg:px-8">
        <BrowserFrame
          src="/assets/product/insights.png"
          alt="Cogni analytics dashboard with Spark resolution rate, conversation trends and customer satisfaction"
          className="order-2 lg:order-1"
        />
        <div className="order-1 lg:order-2">
          <SectionHeading
            title="Know what customers keep asking."
            body="Conversation volume, Spark resolution, feedback and common questions in one clear view. Filter by date and compare periods."
          />
          <div className="mt-8 space-y-6">
            <FeatureLine icon={Bot} title="Spark resolution rate">
              See how many Spark-handled conversations closed without a human and what still needs a
              teammate.
            </FeatureLine>
            <FeatureLine icon={Sparkles} title="CSAT and feedback">
              Collect ratings and comments after closed conversations and review low scores.
            </FeatureLine>
            <FeatureLine icon={Inbox} title="Sources and questions">
              Break down where conversations came from and which questions repeat most.
            </FeatureLine>
          </div>
        </div>
      </div>
    </section>
  );
}

function WidgetSection() {
  return (
    <section id="widget" className="scroll-mt-20 bg-background py-16 sm:py-24">
      <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16 lg:px-8">
        <div>
          <SectionHeading
            title="A widget that looks like your site."
            body="Match colors, bubbles, typography, radius and avatar to your brand. Preview every draft before you publish a version."
          />
          <div className="mt-8 space-y-6">
            <FeatureLine icon={Sparkles} title="Draft preview">
              See your current settings, starter prompts and citations in the live widget preview.
            </FeatureLine>
            <FeatureLine icon={Globe} title="Authorized domains">
              Publish only on domains you allow, with exact or wildcard host checks.
            </FeatureLine>
            <FeatureLine icon={Lock} title="Stable embed">
              One script tag on your site; the chat UI loads in a same-origin iframe with a closed
              Shadow DOM launcher.
            </FeatureLine>
          </div>
        </div>
        <BrowserFrame
          src="/assets/product/widget.png"
          alt="Cogni widget customization with appearance settings and live chat preview"
        />
      </div>
    </section>
  );
}

function IntegrationsSection() {
  return (
    <section id="integrations" className="scroll-mt-20 bg-background py-16 sm:py-24">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-16">
          <div>
            <SectionHeading
              title="Connect the tools you already use."
              body="Turn on Composio integrations, connect accounts and control which actions Spark can run automatically or with approval."
            />
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-4">
              {[
                ...INTEGRATION_LOGOS,
                { src: "/assets/icons/cal-com.svg", name: "Cal.com" },
                { src: "/assets/icons/microsoft-teams.svg", name: "Microsoft Teams" },
              ].map((logo) => (
                <img
                  key={logo.name}
                  src={logo.src}
                  alt={logo.name}
                  title={logo.name}
                  width={28}
                  height={28}
                  loading="lazy"
                  className="h-7 w-auto max-w-20 object-contain"
                />
              ))}
            </div>
            <Link
              to="/sign-in"
              className="mt-8 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary transition-opacity duration-150 ease-out hover:opacity-80"
            >
              Explore integrations
              <ArrowRight className="size-4" />
            </Link>
          </div>
          <BrowserFrame
            src="/assets/product/integrations.png"
            alt="Cogni integrations grid with app logos, connected states and action controls"
          />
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
        <div className="space-y-1">
          {FAQS.map((faq) => (
            <details key={faq.question} className="group py-1">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-3 text-left text-sm font-semibold text-foreground transition-colors duration-150 ease-out hover:bg-muted group-open:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40">
                {faq.question}
                <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-out group-open:rotate-180" />
              </summary>
              <p className="px-3 pt-2 pb-4 text-sm leading-relaxed text-muted-foreground">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function ClosingCta() {
  return (
    <section className="relative isolate overflow-hidden bg-background px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <ClosingDither className="absolute inset-0 size-full" />
      </div>
      <div className="relative mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-8 py-10 lg:flex-row lg:items-center lg:py-14">
        <div className="flex min-w-0 items-start gap-4">
          <CogniMascot size={56} mood="idle" />
          <div>
            <h2 className="max-w-xl text-3xl leading-[1.05] font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
              Put your front desk to work.
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Bring your website, documents and team. Cogni builds Spark, the inbox and knowledge
              base around your business.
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
    </section>
  );
}

const FOOTER_COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Spark", href: "#spark" },
      { label: "Conversations", href: "#inbox" },
      { label: "Knowledge Base", href: "#knowledge" },
      { label: "Integrations", href: "#integrations" },
      { label: "Insights", href: "#insights" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Widget Studio", href: "#widget" },
      { label: "FAQ", href: "#faq" },
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Terms", href: "/terms" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Morrowood Studio", href: "https://morrowoodstudio.dev/", external: true },
      { label: "GitHub", href: "https://github.com/FALAK097/cogni", external: true },
      { label: "hello@morrowoodstudio.dev", href: "mailto:hello@morrowoodstudio.dev" },
      { label: "Get started", href: "/sign-in" },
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
  {
    label: "Morrowood Studio",
    href: "https://morrowoodstudio.dev/",
    icon: Globe,
  },
] as const;

const footerLinkClass =
  "inline-flex min-h-11 items-center rounded-md text-sm text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-9";

function LandingFooter() {
  return (
    <footer className="bg-background">
      <div className="relative h-24 overflow-hidden sm:h-28">
        <FooterVisual className="absolute inset-0 size-full" />
      </div>
      <div className="mx-auto max-w-[1200px] px-4 pt-6 pb-10 sm:px-6 sm:pt-8 lg:px-8">
        <div className="grid gap-10 pb-12 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.25fr)_repeat(3,minmax(0,0.75fr))] lg:gap-12">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              The AI support desk for local businesses. Spark answers, captures leads and books jobs
              while your team stays in control.
            </p>
            <div className="mt-5 flex items-center gap-2">
              {FOOTER_SOCIALS.map((social) => {
                const Icon = social.icon;
                return (
                  <a
                    key={social.label}
                    href={social.href}
                    target={social.href.startsWith("http") ? "_blank" : undefined}
                    rel={social.href.startsWith("http") ? "noreferrer" : undefined}
                    aria-label={social.label}
                    className="inline-flex size-11 cursor-pointer items-center justify-center rounded-xl bg-muted text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-accent hover:text-foreground active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:size-10"
                  >
                    <Icon className="size-4" aria-hidden="true" />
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
              <ul className="mt-3 space-y-0.5">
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

        <div className="flex flex-col gap-4 pt-2 text-xs leading-relaxed text-muted-foreground sm:flex-row sm:items-end sm:justify-between sm:text-sm">
          <div className="space-y-1">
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
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a
              href="mailto:hello@morrowoodstudio.dev"
              className="inline-flex min-h-11 items-center text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-9"
            >
              hello@morrowoodstudio.dev
            </a>
            <a
              href="https://github.com/FALAK097/cogni"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-9"
            >
              GitHub
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function LandingPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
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
        <SparkSection />
        <InboxSection />
        <KnowledgeSection />
        <InsightsSection />
        <WidgetSection />
        <IntegrationsSection />
        <FaqSection />
        <ClosingCta />
      </main>
      <LandingFooter />
    </div>
  );
}
