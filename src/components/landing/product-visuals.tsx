import type { ReactNode } from "react";

import { ThemeLogo } from "@/components/theme-logo";
import { generateAvatarUrl } from "@/lib/avatar-generator";
import { cn } from "@/lib/utils";

/**
 * Illustrative product screens for the public site. They use fictional data
 * only and never read workspace content.
 */

const TONES = {
  sky: "bg-[#d6f0fd]",
  mist: "bg-brand-tint",
  stone: "bg-[#eceff2]",
} as const;

type FrameTone = keyof typeof TONES;

/** A flat tinted backdrop that holds a product window bleeding off its bottom edge. */
export function ProductFrame({
  tone = "mist",
  className,
  children,
}: {
  tone?: FrameTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative aspect-[1.22] overflow-hidden rounded-xl px-[4%] pt-[5%] sm:aspect-[1.36]",
        TONES[tone],
        className,
      )}
    >
      <div className="h-full overflow-hidden rounded-t-xl bg-background text-left shadow-[0_24px_60px_rgb(6_20_31/0.14)]">
        {children}
      </div>
    </div>
  );
}

const TABS = ["Inbox", "Agent", "Insights", "Settings"] as const;

function AppBar({ active }: { active: (typeof TABS)[number] }) {
  return (
    <div className="flex items-center justify-between px-5 py-3.5">
      <ThemeLogo className="size-5" />
      <nav className="flex items-center gap-5 text-[11px]" aria-hidden="true">
        {TABS.map((tab) => (
          <span
            key={tab}
            className={cn(
              tab === active
                ? "font-semibold text-foreground underline decoration-primary decoration-2 underline-offset-[10px]"
                : "text-muted-foreground",
            )}
          >
            {tab}
          </span>
        ))}
      </nav>
      <span className="size-5 rounded-full bg-primary" />
    </div>
  );
}

function Avatar({ seed, className }: { seed: string; className?: string }) {
  return (
    // Locally generated decorative identity for a fictional example.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={generateAvatarUrl(seed)}
      alt=""
      width={28}
      height={28}
      className={cn("size-7 shrink-0 rounded-full", className)}
    />
  );
}

const CONVERSATIONS = [
  { name: "Alex", preview: "Could someone help me with a custom export?", meta: "Maya", on: true },
  { name: "Priya", preview: "Do I need a credit card for the trial?", meta: "AI", on: false },
  { name: "Sam", preview: "Where can I find my March invoice?", meta: "AI", on: false },
  { name: "Jordan", preview: "Can I add a teammate to my plan?", meta: "Open", on: false },
] as const;

/** Inbox with one conversation handed from the agent to a teammate. */
export function InboxThreadVisual() {
  return (
    <>
      <AppBar active="Inbox" />
      <div className="grid text-[12px] sm:grid-cols-[210px_1fr]">
        <ul className="hidden space-y-1 px-3 pb-4 sm:block">
          {CONVERSATIONS.map((item) => (
            <li
              key={item.name}
              className={cn(
                "flex items-start gap-2.5 rounded-lg px-2.5 py-2.5",
                item.on && "bg-brand-tint",
              )}
            >
              <Avatar seed={`atlas ${item.name.toLowerCase()}`} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{item.name}</span>
                  <span className="text-[10px] text-muted-foreground">{item.meta}</span>
                </div>
                <p className="mt-0.5 truncate text-muted-foreground">{item.preview}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="space-y-4 px-5 pb-6 sm:pl-6">
          <div className="flex items-start gap-2.5">
            <Avatar seed="atlas alex" />
            <p className="rounded-2xl rounded-tl-sm bg-muted px-3.5 py-2.5 leading-5">
              How do I export my workspace?
            </p>
          </div>
          <div className="ml-9 space-y-1.5 text-right">
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-tr-sm bg-brand-tint px-3.5 py-2.5 text-left leading-5">
              Open Settings, then choose Export data. You can download your workspace as a CSV.
            </p>
            <p className="text-[10px] text-muted-foreground">Source · Exporting your workspace</p>
          </div>
          <div className="flex items-start gap-2.5">
            <Avatar seed="atlas alex" />
            <p className="rounded-2xl rounded-tl-sm bg-muted px-3.5 py-2.5 leading-5">
              Could someone help me with a custom export?
            </p>
          </div>
          <p className="flex items-center justify-center gap-2 text-[10px] text-muted-foreground">
            <span className="size-1.5 rounded-full bg-success" />
            Assigned to Maya · AI paused
          </p>
          <div className="ml-9 flex flex-row-reverse items-start gap-2.5">
            <Avatar seed="atlas maya" />
            <p className="w-fit rounded-2xl rounded-tr-sm bg-brand-tint px-3.5 py-2.5 leading-5">
              I have the conversation here. What would you like to include?
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

const SOURCES = [
  { name: "Exporting your workspace", type: "Website page", ready: true },
  { name: "Getting started guide", type: "Document", ready: true },
  { name: "Can I invite my team?", type: "Written answer", ready: true },
  { name: "Pricing and billing", type: "Website page", ready: false },
] as const;

/** Agent Build: knowledge sources and their status. */
export function KnowledgeVisual() {
  return (
    <>
      <AppBar active="Agent" />
      <div className="px-6 pb-6 text-[12px]">
        <div className="flex items-center justify-between">
          <p className="font-display text-lg font-semibold tracking-tight">Knowledge</p>
          <span className="rounded-full bg-primary px-3.5 py-1.5 text-[11px] font-semibold text-primary-foreground">
            Add source
          </span>
        </div>
        <ul className="mt-4 space-y-1.5">
          {SOURCES.map((source) => (
            <li
              key={source.name}
              className="flex items-center justify-between gap-4 rounded-lg bg-muted/70 px-4 py-3.5"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold">{source.name}</p>
                <p className="mt-0.5 text-muted-foreground">{source.type}</p>
              </div>
              <span
                className={cn(
                  "flex shrink-0 items-center gap-1.5 text-[11px] font-medium",
                  source.ready ? "text-success" : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    source.ready ? "bg-success" : "bg-muted-foreground",
                  )}
                />
                {source.ready ? "Ready" : "Syncing"}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

/** Agent Test: a customer question answered from a retrieved source. */
export function TestVisual() {
  return (
    <>
      <AppBar active="Agent" />
      <div className="px-6 pb-6 text-[12px]">
        <p className="font-display text-lg font-semibold tracking-tight">Test your agent</p>
        <div className="mt-4 flex items-center justify-between rounded-full bg-muted px-4 py-2.5">
          <span className="text-muted-foreground">Do I need a credit card to start the trial?</span>
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            ↑
          </span>
        </div>
        <p className="mt-4 w-fit rounded-2xl rounded-tl-sm bg-brand-tint px-4 py-3 leading-5">
          No. The 14-day trial does not require a credit card.
        </p>
        <ul className="mt-5 space-y-2.5">
          <li className="flex items-center gap-2.5">
            <span className="size-1.5 rounded-full bg-success" />
            Knowledge sources retrieved
          </li>
          <li className="flex items-center gap-2.5 text-muted-foreground">
            <span className="size-1.5 rounded-full bg-muted-foreground" />
            Support handbook
          </li>
          <li className="flex items-center gap-2.5">
            <span className="size-1.5 rounded-full bg-success" />
            No handoff needed
          </li>
        </ul>
      </div>
    </>
  );
}

/** Agent Deploy: install snippet and authorized domains. */
export function PublishVisual() {
  return (
    <>
      <AppBar active="Agent" />
      <div className="px-6 pb-6 text-[12px]">
        <div className="flex items-center justify-between">
          <p className="font-display text-lg font-semibold tracking-tight">Deploy</p>
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-success">
            <span className="size-1.5 rounded-full bg-success" />
            Published
          </span>
        </div>
        <pre className="mt-4 overflow-hidden rounded-lg bg-foreground px-4 py-3.5 font-mono text-[10.5px] leading-5 text-background">
          {`<script
  src="https://cogni.falakgala.dev/widget.bundle.js"
  data-widget-key="wk_your_site"
  async
></script>`}
        </pre>
        <p className="mt-5 font-semibold">Authorized domains</p>
        <ul className="mt-2 space-y-1.5 text-muted-foreground">
          <li className="rounded-lg bg-muted/70 px-4 py-2.5">yoursite.com</li>
          <li className="rounded-lg bg-muted/70 px-4 py-2.5">docs.yoursite.com</li>
        </ul>
      </div>
    </>
  );
}

const QUEUE = [
  { name: "Alex", topic: "Custom workspace export", owner: "Maya", state: "Open" },
  { name: "Priya", topic: "Trial and billing", owner: "AI", state: "Resolved" },
  { name: "Sam", topic: "March invoice", owner: "AI", state: "Resolved" },
  { name: "Jordan", topic: "Adding a teammate", owner: "Unassigned", state: "Open" },
  { name: "Lena", topic: "Data retention", owner: "Dev", state: "Snoozed" },
] as const;

/** Shared inbox queue with assignments. */
export function QueueVisual() {
  return (
    <>
      <AppBar active="Inbox" />
      <div className="px-6 pb-6 text-[12px]">
        <div className="flex items-center gap-4 text-[11px]">
          <span className="rounded-full bg-brand-tint px-3 py-1.5 font-semibold">All</span>
          <span className="text-muted-foreground">Mine</span>
          <span className="text-muted-foreground">Unassigned</span>
          <span className="text-muted-foreground">Snoozed</span>
        </div>
        <ul className="mt-3">
          {QUEUE.map((item) => (
            <li key={item.name} className="flex items-center gap-3 py-3">
              <Avatar seed={`atlas ${item.name.toLowerCase()}`} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{item.name}</p>
                <p className="truncate text-muted-foreground">{item.topic}</p>
              </div>
              <span className="hidden w-20 text-muted-foreground sm:block">{item.owner}</span>
              <span className="w-16 text-right text-[11px] text-muted-foreground">
                {item.state}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
