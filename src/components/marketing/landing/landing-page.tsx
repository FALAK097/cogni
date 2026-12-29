import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import {
  ArrowRight,
  Bot,
  Check,
  ChevronDown,
  Globe,
  Inbox,
  Lock,
  Plug,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "@/components/icons";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { AmbientMesh } from "@/components/marketing/visuals/ambient-gradient";
import { EdgeSkyAscii } from "@/components/marketing/visuals/edge-sky-ascii";
import { SignalDither } from "@/components/marketing/visuals/signal-dither";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "#agent", label: "AI agent" },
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
      "Your website. Cogni reads your public pages, brand, services and hours, then creates a workspace with an agent, knowledge sources and starter answers. Add up to three documents during setup.",
  },
  {
    question: "Can I edit what the agent says?",
    answer:
      "Yes. Change the name, welcome message, instructions, escalation keywords, colors, widget behavior and knowledge sources at any time. Publishing your changes makes them live on your site.",
  },
  {
    question: "Does the agent hand off to a person?",
    answer:
      "Yes. Escalation keywords, low-confidence answers and visitor requests can pause the AI and move the conversation into the shared inbox for a teammate to take over.",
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

function Hero() {
  return (
    <section className="relative overflow-hidden bg-background">
      <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 pt-10 pb-16 sm:px-6 sm:pt-14 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-14 lg:px-8 lg:pt-16 lg:pb-24">
        <div className="relative z-10">
          <h1 className="max-w-[13ch] text-[2.65rem] leading-[0.98] font-semibold tracking-[-0.055em] text-foreground sm:text-[3.6rem] lg:text-[4rem]">
            The support desk that answers and books.
          </h1>
          <p className="mt-6 max-w-[34rem] text-base leading-relaxed text-muted-foreground sm:text-lg">
            Cogni turns your website into a trained AI agent, shared inbox and knowledge base for
            home-service teams. Answer customers, capture leads and book jobs from one place.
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
              href="#agent"
              className="inline-flex h-12 items-center justify-center rounded-full bg-muted px-6 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Explore the product
            </a>
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-primary" />
              AI agent
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-lime" />
              Shared inbox
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-success" />
              Ready in minutes
            </span>
          </div>
        </div>

        <div className="relative isolate">
          <div className="pointer-events-none absolute -inset-x-10 -inset-y-10 opacity-75 sm:-inset-x-14 sm:-inset-y-14 sm:opacity-90">
            <SignalDither className="absolute inset-0 size-full" />
          </div>
          <BrowserFrame
            src="/assets/product/inbox.png"
            alt="Cogni shared inbox with conversations, customer details and AI handoff controls"
            className="relative z-10"
          />
        </div>
      </div>
    </section>
  );
}

function ShiftSection() {
  return (
    <section className="bg-background py-14 sm:py-16">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 pb-12 sm:grid-cols-3 sm:gap-10">
          {[
            {
              title: "Answers in seconds",
              body: "Every visitor gets a useful reply from your own services, hours and policies.",
            },
            {
              title: "One shared inbox",
              body: "AI and teammates work the same thread with takeover, labels, priority and snooze.",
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
        <div className="mt-10 flex flex-wrap items-center gap-x-10 gap-y-4">
          <span className="text-sm font-medium text-muted-foreground">Works with</span>
          <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
            {INTEGRATION_LOGOS.map((logo) => (
              <img
                key={logo.name}
                src={logo.src}
                alt={logo.name}
                width={26}
                height={26}
                loading="lazy"
                className="h-7 w-auto opacity-90"
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function AgentSection() {
  return (
    <section id="agent" className="scroll-mt-20 bg-background py-16 sm:py-24">
      <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16 lg:px-8">
        <div>
          <SectionHeading
            title="An AI agent that knows your business."
            body="Point Cogni at your website. It builds the agent around your services, brand and policies, then stays tied to the sources it used."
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
              Set instructions, escalation keywords, model and behavior. Pause the AI per
              conversation at any time.
            </FeatureLine>
          </div>
        </div>
        <BrowserFrame
          src="/assets/product/agent.png"
          alt="Cogni widget studio with appearance controls, agent behavior and live preview"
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
            <FeatureLine icon={Inbox} title="AI and people together">
              Pause AI, take over, resume and assign conversations with one click or shortcut.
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
          alt="Cogni analytics dashboard with AI resolution rate, conversation trends and customer satisfaction"
          className="order-2 lg:order-1"
        />
        <div className="order-1 lg:order-2">
          <SectionHeading
            title="Know what customers keep asking."
            body="Conversation volume, AI resolution, feedback and common questions in one clear view. Filter by date and compare periods."
          />
          <div className="mt-8 space-y-6">
            <FeatureLine icon={Bot} title="AI resolution rate">
              See how many AI-handled conversations closed without a human and what still needs a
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
    <section className="bg-background py-16 sm:py-24">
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
              body="Turn on Composio integrations, connect accounts and control which actions the agent can run automatically or with approval."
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

function SecuritySection() {
  return (
    <section id="security" className="scroll-mt-20 bg-background py-16 sm:py-24">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <SectionHeading
          title="Private by design, hosted at the edge."
          body="Cogni runs as one native Cloudflare Worker close to your visitors, with workspace isolation built into every query."
        />
        <div className="mt-10 grid items-center gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16">
          <div className="grid gap-8 sm:grid-cols-2">
            {[
              {
                icon: Globe,
                title: "Edge runtime",
                body: "Cloudflare Workers, D1, R2, Queues, Workflows, Vectorize and Durable Objects.",
              },
              {
                icon: ShieldCheck,
                title: "Tenant scoped",
                body: "Every query, file prefix and vector namespace is checked against workspace membership.",
              },
              {
                icon: Lock,
                title: "Private access",
                body: "Google sign-in is limited to approved emails and invited workspace members.",
              },
              {
                icon: Plug,
                title: "Server-side secrets",
                body: "Provider keys and integration tokens stay in Worker secrets and never reach the browser.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title}>
                  <Icon className="size-5 text-primary" />
                  <h3 className="mt-3 text-base font-semibold tracking-[-0.01em] text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                </div>
              );
            })}
          </div>
          <div className="relative h-[240px] w-full sm:h-[300px] lg:h-[320px]">
            <EdgeSkyAscii className="absolute inset-0 size-full" />
          </div>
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
    <section className="relative isolate overflow-hidden bg-background px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
      <div className="gradient-band-mask pointer-events-none absolute inset-0 -z-10 opacity-90">
        <AmbientMesh className="absolute inset-0 size-full" />
      </div>
      <div className="relative mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-8 py-8 lg:flex-row lg:items-center">
        <div className="flex min-w-0 items-start gap-4">
          <CogniMascot size={56} mood="idle" />
          <div>
            <h2 className="max-w-xl text-3xl leading-[1.05] font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
              Put your front desk to work.
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Bring your website, documents and team. Cogni builds the agent, inbox and knowledge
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
            className="inline-flex h-12 items-center justify-center rounded-full bg-muted px-6 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            Sign in
          </Link>
        </div>
      </div>
    </section>
  );
}

function LandingFooter() {
  return (
    <footer className="bg-background px-4 pt-2 pb-10 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-8 pt-10 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            AI customer support and lead agents for home-service teams.
          </p>
        </div>
        <nav
          aria-label="Footer"
          className="grid grid-cols-2 gap-x-12 gap-y-1 text-sm sm:grid-cols-3"
        >
          {[
            { href: "#agent", label: "AI agent" },
            { href: "#inbox", label: "Inbox" },
            { href: "#knowledge", label: "Knowledge" },
            { href: "#insights", label: "Insights" },
            { href: "#integrations", label: "Integrations" },
            { href: "#security", label: "Security" },
            { href: "#faq", label: "FAQ" },
          ].map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="inline-flex min-h-10 items-center text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
          <Link
            to="/privacy-policy"
            className="inline-flex min-h-10 items-center text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground"
          >
            Privacy Policy
          </Link>
          <Link
            to="/terms"
            className="inline-flex min-h-10 items-center text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground"
          >
            Terms
          </Link>
        </nav>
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
        <AgentSection />
        <InboxSection />
        <KnowledgeSection />
        <InsightsSection />
        <WidgetSection />
        <IntegrationsSection />
        <SecuritySection />
        <FaqSection />
        <ClosingCta />
      </main>
      <LandingFooter />
    </div>
  );
}
