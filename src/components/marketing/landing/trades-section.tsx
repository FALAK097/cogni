import { useState } from "react";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { CogniMascot } from "@/components/brand/cogni-mascot";
import { Calendar, Check } from "@/components/icons";
import { cn } from "@/lib/utils";

type TradeScenario = {
  id: string;
  label: string;
  headline: string;
  body: string;
  bullets: string[];
  customerName: string;
  customerMessage: string;
  reply: string;
  bookingTitle: string;
  bookingSlot: string;
  tags: string[];
  inboxNote: string;
};

const TRADES: TradeScenario[] = [
  {
    id: "roofing",
    label: "Roofing",
    headline: "Storm calls turn into inspections.",
    body: "Cogni recognizes urgent leaks, collects the ZIP, photos, and insurance context, then offers the next inspection window.",
    bullets: [
      "Answers storm-damage questions from your service pages",
      "Collects photos and ZIP before booking",
      "Tags the lead urgent and routes it to the on-call crew",
    ],
    customerName: "Hannah Brooks",
    customerMessage: "Water is coming through the ceiling after last night's storm.",
    reply:
      "That needs a same-day look. I can hold tomorrow, 8–10 AM, for a roof leak inspection. Want me to confirm it?",
    bookingTitle: "Roof leak inspection",
    bookingSlot: "Tomorrow · 8–10 AM",
    tags: ["Urgent", "Storm damage"],
    inboxNote: "Assigned to on-call roofer · Lead saved",
  },
  {
    id: "hvac",
    label: "HVAC",
    headline: "No-cool calls get triaged, not parked.",
    body: "Cogni asks the right diagnostic questions, checks your service area, and books the visit that fits the system and the schedule.",
    bullets: [
      "Screens for system age and refrigerant concerns",
      "Checks the ZIP against your service area",
      "Books a diagnostic window and logs the symptoms",
    ],
    customerName: "Priya Shah",
    customerMessage: "Upstairs never gets below 78 and the unit runs all day.",
    reply:
      "Sounds like the system may be low on charge or short cycling. I can book an AC diagnostic for Thursday, 1–3 PM — does that work?",
    bookingTitle: "AC diagnostic",
    bookingSlot: "Thursday · 1–3 PM",
    tags: ["High priority", "Cooling"],
    inboxNote: "Assigned to HVAC dispatch · Lead saved",
  },
  {
    id: "plumbing",
    label: "Plumbing",
    headline: "Leaks and backups get a slot today.",
    body: "Cogni separates emergencies from routine service, accepts photos in chat, and hands the crew the details before they roll.",
    bullets: [
      "Flags active leaks and sewer backups as urgent",
      "Accepts photos of the fixture or drain",
      "Offers today's emergency or standard windows",
    ],
    customerName: "Marcus Lee",
    customerMessage: "The kitchen sink backs up whenever the dishwasher drains.",
    reply:
      "Let's get someone out before it spreads. I can book a drain clearing today between 4 and 6 PM — should I lock that in?",
    bookingTitle: "Drain clearing",
    bookingSlot: "Today · 4–6 PM",
    tags: ["High priority", "Photo attached"],
    inboxNote: "Assigned to plumbing crew · Lead saved",
  },
  {
    id: "electrical",
    label: "Electrical",
    headline: "Safety questions get careful answers.",
    body: "Cogni answers from your licensed electrical content, gathers panel details, and routes anything risky to a person quickly.",
    bullets: [
      "Answers common panel, outlet, and lighting questions",
      "Flags burning smells, sparking, or repeated breaker trips",
      "Escalates safety concerns to an electrician in the inbox",
    ],
    customerName: "Dana Whitfield",
    customerMessage: "The breaker trips whenever the dryer runs. Is that safe?",
    reply:
      "Repeated breaker trips can point to an overloaded circuit or a failing breaker. I'd keep the dryer off until an electrician checks the panel. I can book Friday, 9–11 AM.",
    bookingTitle: "Panel inspection",
    bookingSlot: "Friday · 9–11 AM",
    tags: ["High priority", "Safety"],
    inboxNote: "Escalated to electrician · Lead saved",
  },
  {
    id: "home-service",
    label: "Home service",
    headline: "Estimates and follow-ups stay on track.",
    body: "For multi-trade and general home-service teams, Cogni captures the scope, books the estimate, and keeps every lead in one pipeline.",
    bullets: [
      "Captures service type, location, and timing",
      "Books an on-site estimate window",
      "Pushes the lead to your shared CRM and inbox",
    ],
    customerName: "Claire Martin",
    customerMessage: "Can you quote a garage door repair? The opener runs but the door stays down.",
    reply:
      "We can take a look. I have an on-site estimate window Wednesday between 10 AM and noon — shall I reserve it?",
    bookingTitle: "On-site estimate",
    bookingSlot: "Wednesday · 10 AM–12 PM",
    tags: ["New lead", "Estimate"],
    inboxNote: "Assigned to office team · Lead saved",
  },
];

export function TradesSection() {
  const [activeId, setActiveId] = useState(TRADES[0].id);
  const activeTrade = TRADES.find((trade) => trade.id === activeId) ?? TRADES[0];

  return (
    <section id="trades" className="scroll-mt-20 bg-paper py-16 sm:py-24">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <h2 className="max-w-2xl font-display text-3xl leading-[1.04] font-semibold tracking-[-0.035em] text-foreground sm:text-4xl lg:text-5xl">
          Tuned to how your trade books work.
        </h2>

        <fieldset className="m-0 mt-8 flex min-w-0 flex-wrap gap-2 border-0 p-0">
          <legend className="sr-only">Choose a trade</legend>
          {TRADES.map((trade) => {
            const selected = trade.id === activeId;
            return (
              <button
                key={trade.id}
                type="button"
                aria-pressed={selected}
                aria-controls="trade-scenario"
                onClick={() => setActiveId(trade.id)}
                className={cn(
                  "min-h-11 rounded-full px-5 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none motion-reduce:active:scale-100",
                  selected
                    ? "bg-primary text-primary-foreground"
                    : "bg-background text-foreground hover:bg-surface-rail",
                )}
              >
                {trade.label}
              </button>
            );
          })}
        </fieldset>

        <div id="trade-scenario" className="mt-8 grid gap-8 lg:grid-cols-[0.95fr_1.05fr] lg:gap-12">
          <div className="lg:pt-2">
            <h3 className="font-display text-2xl leading-[1.1] font-semibold tracking-[-0.025em] text-foreground sm:text-3xl">
              {activeTrade.headline}
            </h3>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
              {activeTrade.body}
            </p>
            <ul className="mt-6 space-y-3">
              {activeTrade.bullets.map((bullet) => (
                <li key={bullet} className="flex items-start gap-3 text-[15px] text-foreground">
                  <Check size={17} className="mt-0.5 shrink-0 text-primary" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[2rem] bg-background p-4 sm:p-6">
            <div className="rounded-[1.5rem] bg-surface-subtle p-4 sm:p-5">
              <div className="flex items-center gap-2.5">
                <ClientAvatar
                  seed={activeTrade.customerName.toLowerCase().replaceAll(" ", "-")}
                  alt=""
                  size={32}
                  variant="profiles"
                  shape="circle"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {activeTrade.customerName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    Website widget · {activeTrade.label}
                  </p>
                </div>
                <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                  <span className="size-1.5 rounded-full bg-success" />
                  Live chat
                </span>
              </div>

              <p className="mt-4 ml-auto w-fit max-w-[92%] rounded-2xl rounded-br-md bg-pine-chrome px-3.5 py-2.5 text-sm leading-relaxed text-white">
                {activeTrade.customerMessage}
              </p>

              <div className="mt-3 flex items-start gap-2">
                <CogniMascot size={20} mood="happy" trackCursor={false} />
                <p className="max-w-[88%] rounded-2xl rounded-tl-md bg-background px-3.5 py-2.5 text-sm leading-relaxed text-foreground">
                  {activeTrade.reply}
                </p>
              </div>

              <div className="mt-4 rounded-2xl bg-brand-tint p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Calendar size={18} className="mt-0.5 shrink-0 text-primary" />
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {activeTrade.bookingTitle}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {activeTrade.bookingSlot}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-background px-2.5 py-1 text-[11px] font-semibold text-primary">
                    Slot held
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-3 rounded-[1.5rem] bg-paper p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">Shared inbox</span>
                <div className="flex flex-wrap gap-1.5">
                  {activeTrade.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-background px-2.5 py-1 text-[11px] font-semibold text-tag-fg"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                {activeTrade.inboxNote}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
