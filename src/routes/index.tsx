import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { CogniMascot } from "@/components/brand/cogni-mascot";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2 } from "@/components/icons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { submitDemoRequest } from "@/features/demo-requests/server";
import { BRAND, TRADE_VERTICALS, type TradeVertical } from "@/lib/brand";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  component: LandingPage,
});

const DEMO_TRADE_OPTIONS = TRADE_VERTICALS.map((value) => ({
  value,
  label: value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" "),
}));

const HERO_TABS = [
  {
    id: "inbox",
    label: "Inbox",
    color: "bg-tab-sky",
    headline: "Support & booking for home-service teams",
    subcopy: "One URL turns any roofing, HVAC, plumbing, or electrical site into a live AI agent.",
  },
  {
    id: "setup",
    label: "URL setup",
    color: "bg-tab-blush",
    headline: "Paste a website. Ship a branded agent.",
    subcopy: "Logo, colors, hours, service areas, and FAQs extracted automatically.",
  },
  {
    id: "genui",
    label: "Interactive UI",
    color: "bg-tab-butter",
    headline: "Cards that book jobs, not text walls",
    subcopy: "Emergency call buttons, ZIP checks, photo uploads, and live slot pickers in chat.",
  },
  {
    id: "booking",
    label: "Dispatch",
    color: "bg-tab-lime",
    headline: "Capture urgent jobs after hours",
    subcopy: "Book into Google Calendar, Cal.com, Jobber, or Housecall Pro with instant alerts.",
  },
  {
    id: "demos",
    label: "Demos",
    color: "bg-tab-lavender",
    headline: "Pitch with a working bot",
    subcopy:
      "Share a private preview link built on the prospect's real site before the first call.",
  },
] as const;

type HeroTabId = (typeof HERO_TABS)[number]["id"];

function LandingPage() {
  const [activeTab, setActiveTab] = useState<HeroTabId>("inbox");
  const [demoOpen, setDemoOpen] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const currentTab = HERO_TABS.find((t) => t.id === activeTab) ?? HERO_TABS[0];

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const currentIndex = HERO_TABS.findIndex((tab) => tab.id === activeTab);
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % HERO_TABS.length;
    else if (event.key === "ArrowLeft")
      nextIndex = (currentIndex - 1 + HERO_TABS.length) % HERO_TABS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = HERO_TABS.length - 1;
    else return;

    event.preventDefault();
    const nextTab = HERO_TABS[nextIndex];
    setActiveTab(nextTab.id);
    tabRefs.current[nextIndex]?.focus();
  }

  return (
    <div className="min-h-screen bg-pine-chrome text-foreground">
      <header className="sticky top-0 z-40 bg-pine-chrome">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            to="/"
            className="flex min-h-11 items-center gap-2.5 text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
          >
            <CogniMascot size={28} mood="happy" />
            <span className="font-display text-lg font-semibold tracking-tight">{BRAND.name}</span>
          </Link>

          <nav
            aria-label="Main"
            className="hidden items-center gap-7 text-base text-white/80 md:flex"
          >
            <a
              href="#preview"
              className="inline-flex min-h-11 items-center transition-colors duration-150 ease-out hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lime"
            >
              Inbox
            </a>
            <a
              href="#compare"
              className="inline-flex min-h-11 items-center transition-colors duration-150 ease-out hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lime"
            >
              Interactive UI
            </a>
            <a
              href="#workflow"
              className="inline-flex min-h-11 items-center transition-colors duration-150 ease-out hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lime"
            >
              Workflow
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/sign-in"
              className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-white/90 transition-[color,background-color] duration-150 ease-out hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
            >
              Sign in
            </Link>
            <button
              type="button"
              onClick={() => setDemoOpen(true)}
              className="inline-flex min-h-11 items-center rounded-lg bg-lime px-4 text-sm font-semibold text-pine-chrome transition-transform duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Request demo
            </button>
          </div>
        </div>
      </header>

      <main id="preview" className="scroll-mt-16 px-3 pt-4 pb-16 sm:px-6 sm:pt-8">
        <div className="mx-auto max-w-6xl">
          <div
            role="tablist"
            aria-label="Capabilities"
            className="flex gap-1 overflow-x-auto pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {HERO_TABS.map((tab, index) => {
              const selected = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  ref={(node) => {
                    tabRefs.current[index] = node;
                  }}
                  id={`hero-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls="hero-panel"
                  tabIndex={selected ? 0 : -1}
                  onKeyDown={handleTabKeyDown}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "min-h-11 shrink-0 rounded-t-2xl px-4 text-sm font-semibold text-pine-chrome transition-[transform,opacity] duration-150 ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine-chrome sm:flex-1 sm:px-5",
                    tab.color,
                    selected
                      ? "translate-y-0 opacity-100"
                      : "translate-y-1 opacity-80 hover:opacity-100",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <section
            id="hero-panel"
            role="tabpanel"
            aria-labelledby={`hero-tab-${activeTab}`}
            className={cn(
              "rounded-b-3xl rounded-tr-3xl p-5 transition-colors duration-200 ease-out sm:p-10",
              currentTab.color,
            )}
          >
            <div className="mx-auto max-w-3xl text-center">
              <h1 className="font-display text-3xl leading-[1.06] font-bold tracking-[-0.03em] text-pine-chrome sm:text-5xl">
                {currentTab.headline}
              </h1>
              <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-pine-chrome/80 sm:text-lg">
                {currentTab.subcopy}
              </p>
              <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => setDemoOpen(true)}
                  className="inline-flex min-h-12 items-center justify-center rounded-xl bg-pine-chrome px-6 text-sm font-semibold text-white transition-transform duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine-chrome"
                >
                  Request custom demo
                </button>
                <Link
                  to="/sign-in"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-6 text-sm font-semibold text-pine-chrome transition-[transform,background-color] duration-150 ease-out hover:bg-paper active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine-chrome"
                >
                  Agency sign in
                </Link>
              </div>
            </div>

            <HeroInboxPreview activeTab={activeTab} />
          </section>
        </div>

        {/* Flat tonal comparison */}
        <section
          id="compare"
          className="mx-auto mt-14 max-w-6xl scroll-mt-20 rounded-3xl bg-paper px-5 py-10 sm:px-12 sm:py-14"
        >
          <h2 className="text-center font-display text-2xl font-bold tracking-[-0.03em] text-foreground sm:text-4xl">
            Plain answers leak leads. Interactive cards book them.
          </h2>

          <div className="mt-10 grid gap-8 md:grid-cols-2">
            <div className="space-y-3 rounded-2xl bg-muted p-5 sm:p-6">
              <div className="text-xs font-semibold text-muted-foreground">Plain text bot</div>
              <div className="ml-auto max-w-[82%] rounded-2xl rounded-br-sm bg-accent px-4 py-2.5 text-sm text-foreground">
                My roof is leaking after last night&apos;s storm.
              </div>
              <div className="max-w-[92%] rounded-2xl rounded-bl-sm bg-background px-4 py-3 text-sm leading-relaxed text-muted-foreground">
                We handle roof repairs Monday through Friday, 8 AM to 5 PM. Fill out our contact
                form and someone will call you back within 24 to 48 hours.
              </div>
            </div>

            <div className="space-y-3 rounded-2xl bg-background p-5 sm:p-6">
              <div className="text-xs font-semibold text-primary">Cogni OpenUI</div>
              <div className="ml-auto max-w-[82%] rounded-2xl rounded-br-sm bg-pine-chrome px-4 py-2.5 text-sm text-white">
                My roof is leaking after last night&apos;s storm.
              </div>
              <div className="space-y-2.5 rounded-2xl bg-surface-subtle p-4">
                <div className="flex items-center justify-between gap-2 rounded-xl bg-tag-bg px-3 py-2 text-xs font-semibold text-tag-fg">
                  <span>Active leak · Urgent</span>
                  <span className="text-foreground">Call now</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-background px-3 py-2.5 font-medium text-foreground">
                    Tomorrow 8–10 AM
                  </div>
                  <div className="rounded-lg bg-brand-tint px-3 py-2.5 font-semibold text-primary">
                    Today 4–6 PM
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-background px-3 py-2.5 text-xs text-muted-foreground">
                  <span>Upload leak photo</span>
                  <span className="font-semibold text-primary">Confirm slot</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Flat 3-column workflow — no borders, no cards, no decorative numbers */}
        <section
          id="workflow"
          className="mx-auto mt-10 max-w-6xl scroll-mt-20 rounded-3xl bg-paper px-5 py-10 sm:px-12 sm:py-14"
        >
          <div className="grid gap-8 md:grid-cols-3">
            <div>
              <h3 className="font-display text-xl font-semibold text-foreground">
                Paste the website
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Brand palette, logo, hours, service areas, and key pages crawl automatically.
              </p>
            </div>
            <div>
              <h3 className="font-display text-xl font-semibold text-foreground">
                Share the demo link
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Prospects test triage, photo uploads, and booking on their own business data.
              </p>
            </div>
            <div>
              <h3 className="font-display text-xl font-semibold text-foreground">
                Run from one inbox
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Connect Calendar, Jobber, or Housecall Pro and handle escalations on phone or desk.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-pine-chrome px-4 py-8 text-white/75 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-sm sm:flex-row">
          <div className="flex items-center gap-2 text-white">
            <CogniMascot size={22} mood="idle" trackCursor={false} />
            <span className="font-display font-semibold">{BRAND.name}</span>
          </div>
          <div className="flex items-center gap-6">
            <Link
              to="/privacy-policy"
              className="inline-flex min-h-11 items-center transition-colors duration-150 ease-out hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
            >
              Privacy Policy
            </Link>
            <Link
              to="/terms"
              className="inline-flex min-h-11 items-center transition-colors duration-150 ease-out hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
            >
              Terms
            </Link>
          </div>
        </div>
      </footer>

      <DemoRequestModal open={demoOpen} onOpenChange={setDemoOpen} />
    </div>
  );
}

function HeroInboxPreview({ activeTab }: { activeTab: HeroTabId }) {
  const sampleThreads = [
    {
      name: "Hannah Brooks",
      seed: "hannah-brooks",
      preview: "Active leak around skylight",
      time: "2m",
      active: true,
    },
    {
      name: "David Patel",
      seed: "david-patel",
      preview: "No cool air upstairs",
      time: "11m",
      active: false,
    },
    {
      name: "Marcus Lee",
      seed: "marcus-lee",
      preview: "Quote for 200A panel",
      time: "24m",
      active: false,
    },
    {
      name: "Claire Martin",
      seed: "claire-martin",
      preview: "Water heater tune-up",
      time: "1h",
      active: false,
    },
  ];

  return (
    <div className="mx-auto mt-9 overflow-hidden rounded-2xl bg-background" aria-hidden="true">
      <div className="grid min-h-[320px] grid-cols-1 md:grid-cols-[184px_228px_1fr_204px]">
        <div className="hidden bg-surface-rail p-3 md:flex md:flex-col">
          <div className="flex items-center gap-2 px-1.5 py-1">
            <ClientAvatar seed="summit-roofing" alt="" size={24} variant="bauhaus" />
            <span className="truncate text-xs font-semibold text-foreground">Summit Roofing</span>
          </div>
          <div className="mt-4 space-y-1 text-xs">
            <div className="flex items-center justify-between rounded-lg bg-accent px-2.5 py-1.5 font-medium text-foreground">
              <span>Inbox</span>
              <span className="text-[11px] font-semibold text-muted-foreground">14</span>
            </div>
            <div className="px-2.5 py-1 text-muted-foreground">Leads</div>
            <div className="px-2.5 py-1 text-muted-foreground">Cogni</div>
            <div className="px-2.5 py-1 text-muted-foreground">Sources</div>
            <div className="px-2.5 py-1 text-muted-foreground">Integrations</div>
          </div>
          <div className="mt-auto flex items-center gap-2 px-1.5 pt-4 text-xs text-muted-foreground">
            <CogniMascot
              size={18}
              mood={activeTab === "setup" ? "thinking" : "idle"}
              trackCursor={false}
            />
            <span>{activeTab === "setup" ? "Reading site" : "Ready"}</span>
          </div>
        </div>

        <div className="hidden bg-surface-subtle p-2.5 md:block">
          <div className="px-2 pb-2 text-xs font-semibold text-foreground">Inbox · Open</div>
          <div className="px-2 py-1 text-[11px] font-medium text-tag-fg">High · 2</div>
          <div className="space-y-0.5">
            {sampleThreads.map((thread) => (
              <div
                key={thread.name}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-2 py-2 text-left text-xs",
                  thread.active ? "bg-accent" : "",
                )}
              >
                <ClientAvatar
                  seed={thread.seed}
                  alt=""
                  size={26}
                  variant="profiles"
                  shape="circle"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-medium text-foreground">{thread.name}</span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {thread.time}
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-muted-foreground">{thread.preview}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between bg-background p-4 sm:p-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-foreground">
                Active leak around skylight
              </span>
              <span className="rounded-lg bg-muted px-2.5 py-1 text-xs font-medium text-foreground">
                Done
              </span>
            </div>

            <div className="flex items-start gap-2.5">
              <ClientAvatar
                seed="hannah-brooks"
                alt=""
                size={28}
                variant="profiles"
                shape="circle"
              />
              <div>
                <div className="text-xs font-semibold text-foreground">
                  Hannah Brooks <span className="font-normal text-muted-foreground">10:12 AM</span>
                </div>
                <p className="mt-0.5 text-sm text-foreground">
                  Water is dripping near our living room skylight after the storm.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 pl-9 text-xs text-muted-foreground">
              <span>Emergency</span>
              <span className="rounded bg-tag-bg px-1.5 py-0.5 font-medium text-tag-fg">
                Urgent
              </span>
            </div>
          </div>

          <div className="mt-6 rounded-xl bg-surface-subtle p-3.5">
            <div className="flex items-center gap-3 text-xs font-medium text-muted-foreground">
              <span className="text-foreground">Reply</span>
              <span>Note</span>
              <span className="ml-auto text-[11px] font-semibold text-primary">Cogni draft</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-foreground">
              Hi Hannah — we received your skylight photos and reserved our crew for 4–6 PM today.
            </p>
            <div className="mt-3 flex justify-end">
              <span className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
                Send
              </span>
            </div>
          </div>
        </div>

        <div className="hidden bg-surface-subtle p-4 text-xs md:block">
          <div className="flex items-center gap-4 font-medium">
            <span className="text-foreground">Details</span>
            <span className="text-muted-foreground">Cogni</span>
          </div>
          <div className="mt-4 flex items-center gap-2.5">
            <ClientAvatar seed="hannah-brooks" alt="" size={30} variant="profiles" shape="circle" />
            <div className="min-w-0">
              <div className="truncate font-semibold text-foreground">Hannah Brooks</div>
              <div className="truncate text-[11px] text-muted-foreground">hannah@oakstreet.co</div>
            </div>
          </div>
          <dl className="mt-5 space-y-2.5 text-[11px]">
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Priority</dt>
              <dd className="font-semibold text-tag-fg">Emergency</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Phone</dt>
              <dd className="font-mono text-foreground">+1 512-555-0194</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">ZIP</dt>
              <dd className="text-foreground">78704</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Roof age</dt>
              <dd className="text-foreground">14 years</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}

function DemoRequestModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [businessName, setBusinessName] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [trade, setTrade] = useState<TradeVertical>("ROOFING");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const normalizedUrl = websiteUrl.trim().startsWith("http")
        ? websiteUrl.trim()
        : `https://${websiteUrl.trim()}`;
      const result = await submitDemoRequest({
        data: {
          businessName,
          websiteUrl: normalizedUrl,
          contactName,
          email,
          trade,
          notes: notes.trim() || undefined,
        },
      });
      toast.success(result.message);
      setBusinessName("");
      setWebsiteUrl("");
      setContactName("");
      setEmail("");
      setNotes("");
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain border-0 bg-background shadow-none ring-0 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display">
            <CogniMascot size={24} mood="happy" trackCursor={false} />
            Request demo
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="demo-business">Business name</Label>
            <Input
              id="demo-business"
              required
              autoComplete="organization"
              disabled={submitting}
              placeholder="Summit Roofing Co."
              className="min-h-11 border-0 bg-muted text-base sm:text-sm"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="demo-website">Website</Label>
            <Input
              id="demo-website"
              required
              inputMode="url"
              autoComplete="url"
              autoCapitalize="none"
              spellCheck={false}
              disabled={submitting}
              placeholder="https://summitroofing.com"
              className="min-h-11 border-0 bg-muted text-base sm:text-sm"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="demo-name">Your name</Label>
              <Input
                id="demo-name"
                required
                autoComplete="name"
                disabled={submitting}
                placeholder="Alex Morgan"
                className="min-h-11 border-0 bg-muted text-base sm:text-sm"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="demo-trade">Trade</Label>
              <Select
                value={trade}
                disabled={submitting}
                items={DEMO_TRADE_OPTIONS}
                onValueChange={(value) => {
                  if (typeof value === "string") setTrade(value as TradeVertical);
                }}
              >
                <SelectTrigger
                  id="demo-trade"
                  className="h-11 w-full min-w-0 rounded-xl border-0 bg-muted px-3 text-base shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-11 sm:text-sm"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl bg-popover shadow-none ring-0">
                  {DEMO_TRADE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="demo-email">Email</Label>
            <Input
              id="demo-email"
              type="email"
              required
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              disabled={submitting}
              placeholder="alex@summitroofing.com"
              className="min-h-11 border-0 bg-muted text-base sm:text-sm"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="demo-notes">Notes</Label>
            <Textarea
              id="demo-notes"
              rows={2}
              disabled={submitting}
              placeholder="Jobber, Housecall Pro, emergency hours"
              className="border-0 bg-muted text-base sm:text-sm"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <Button
            type="submit"
            className="min-h-11 w-full transition-transform duration-150 ease-out active:scale-[0.97]"
            disabled={submitting}
            aria-busy={submitting}
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Sending…
              </>
            ) : (
              "Send request"
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
