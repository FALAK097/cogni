import { useRef, useState, type KeyboardEvent } from "react";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { CogniMascot } from "@/components/brand/cogni-mascot";
import {
  Calendar,
  Check,
  Clock,
  LinkIcon,
  Plus,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Upload,
} from "@/components/icons";
import { cn } from "@/lib/utils";

const TOUR_TABS = [
  {
    id: "answers",
    label: "Answers with sources",
    summary: "Replies stay grounded in your pages, documents, and saved answers.",
  },
  {
    id: "bookings",
    label: "Booked jobs",
    summary: "Visitors pick a slot, confirm the visit, and become a lead in the same chat.",
  },
  {
    id: "handoff",
    label: "Team handoff",
    summary: "A person can pick up any thread with the full history, labels, and macros.",
  },
  {
    id: "insights",
    label: "Insights",
    summary: "See what customers ask, how they rated the answer, and where knowledge is missing.",
  },
] as const;

type TourTabId = (typeof TOUR_TABS)[number]["id"];

export function ProductTour() {
  const [activeId, setActiveId] = useState<TourTabId>("answers");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeTab = TOUR_TABS.find((tab) => tab.id === activeId) ?? TOUR_TABS[0];

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const currentIndex = TOUR_TABS.findIndex((tab) => tab.id === activeId);
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (currentIndex + 1) % TOUR_TABS.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (currentIndex - 1 + TOUR_TABS.length) % TOUR_TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = TOUR_TABS.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const nextTab = TOUR_TABS[nextIndex];
    setActiveId(nextTab.id);
    tabRefs.current[nextIndex]?.focus();
  }

  return (
    <section
      id="product"
      aria-labelledby="tour-heading"
      className="scroll-mt-20 bg-pine-chrome py-16 text-white sm:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
          <h2
            id="tour-heading"
            className="max-w-xl font-display text-3xl leading-[1.04] font-semibold tracking-[-0.035em] text-white sm:text-4xl lg:text-5xl"
          >
            Look inside the workspace.
          </h2>

          <div
            role="tablist"
            aria-label="Product areas"
            className="grid w-full grid-cols-2 gap-1 rounded-[1.5rem] bg-white/10 p-1.5 sm:flex sm:w-auto sm:flex-wrap sm:justify-end sm:rounded-full"
          >
            {TOUR_TABS.map((tab, index) => {
              const selected = tab.id === activeId;
              return (
                <button
                  key={tab.id}
                  ref={(node) => {
                    tabRefs.current[index] = node;
                  }}
                  id={`tour-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls="tour-panel"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveId(tab.id)}
                  onKeyDown={handleTabKeyDown}
                  className={cn(
                    "min-h-11 rounded-full px-4 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none motion-reduce:active:scale-100",
                    selected
                      ? "bg-background text-foreground"
                      : "text-white/70 hover:bg-white/10 hover:text-white",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          id="tour-panel"
          role="tabpanel"
          aria-labelledby={`tour-tab-${activeId}`}
          className="mt-8 rounded-[2rem] bg-background p-3 text-foreground sm:mt-10 sm:p-4"
        >
          <div className="rounded-[1.6rem] bg-surface-subtle p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">{activeTab.summary}</p>
              <span className="rounded-full bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                Sample workspace
              </span>
            </div>

            <div className="mt-4">
              {activeId === "answers" && <AnswersPreview />}
              {activeId === "bookings" && <BookingsPreview />}
              {activeId === "handoff" && <HandoffPreview />}
              {activeId === "insights" && <InsightsPreview />}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function AnswersPreview() {
  return (
    <div aria-hidden="true" className="grid gap-3 md:grid-cols-[1.15fr_0.85fr]">
      <div className="rounded-2xl bg-background p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CogniMascot size={20} mood="happy" trackCursor={false} />
            <span className="text-xs font-semibold text-foreground">Cogni · Summit Roofing</span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-success" />
            Replying
          </span>
        </div>

        <p className="mt-4 ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-md bg-pine-chrome px-3.5 py-2.5 text-sm leading-relaxed text-white">
          Do you handle insurance claims for storm damage?
        </p>

        <div className="mt-3 flex items-start gap-2">
          <CogniMascot size={20} mood="happy" trackCursor={false} />
          <div className="max-w-[88%]">
            <p className="rounded-2xl rounded-tl-md bg-surface-subtle px-3.5 py-2.5 text-sm leading-relaxed text-foreground">
              Yes. We document the damage, meet your adjuster on site, and handle the paperwork.
              Most storm repairs start with a free inspection.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-rail px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                <LinkIcon size={12} />
                Storm damage · Services
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-rail px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                <LinkIcon size={12} />
                Insurance claims · FAQ
              </span>
            </div>
            <div className="mt-2 flex items-center gap-3 text-[11px] text-muted-foreground">
              <span>Was this helpful?</span>
              <ThumbsUp size={14} />
              <ThumbsDown size={14} />
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-full bg-surface-subtle px-4 py-2.5 text-xs text-muted-foreground">
          <span className="truncate">Ask about services, pricing, or availability…</span>
          <Send size={15} className="ml-auto shrink-0 text-primary" />
        </div>
      </div>

      <div className="rounded-2xl bg-background p-4">
        <p className="text-sm font-semibold text-foreground">Sources used</p>
        <div className="mt-3 space-y-2">
          <div className="rounded-xl bg-surface-subtle p-3.5">
            <p className="text-[11px] font-medium text-muted-foreground">Website page</p>
            <p className="mt-1 text-sm font-semibold text-foreground">
              Storm damage &amp; insurance claims
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              We document the damage, meet your adjuster, and handle the paperwork.
            </p>
          </div>
          <div className="rounded-xl bg-surface-subtle p-3.5">
            <p className="text-[11px] font-medium text-muted-foreground">Saved answer</p>
            <p className="mt-1 text-sm font-semibold text-foreground">
              Do you handle insurance claims?
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Yes — from the first inspection through the final invoice.
            </p>
          </div>
        </div>
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-brand-tint p-3.5 text-xs leading-relaxed text-foreground">
          <Sparkles size={15} className="mt-0.5 shrink-0 text-primary" />
          Answers stay tied to your knowledge. Gaps show up in Insights.
        </p>
      </div>
    </div>
  );
}

function BookingsPreview() {
  return (
    <div aria-hidden="true" className="grid gap-3 md:grid-cols-[1.1fr_0.9fr]">
      <div className="rounded-2xl bg-background p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-foreground">Website widget</span>
          <span className="rounded-full bg-surface-subtle px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
            Booking flow
          </span>
        </div>

        <p className="mt-4 ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-md bg-pine-chrome px-3.5 py-2.5 text-sm leading-relaxed text-white">
          Upstairs never gets below 78 and the unit runs all day.
        </p>

        <div className="mt-3 flex items-start gap-2">
          <CogniMascot size={20} mood="happy" trackCursor={false} />
          <p className="max-w-[88%] rounded-2xl rounded-tl-md bg-surface-subtle px-3.5 py-2.5 text-sm leading-relaxed text-foreground">
            Sounds like it could be low refrigerant or a failing capacitor. I can book an AC
            diagnostic for Thursday, 1–3 PM.
          </p>
        </div>

        <div className="mt-4 rounded-2xl bg-brand-tint p-3.5">
          <div className="flex items-start gap-2.5">
            <Calendar size={18} className="mt-0.5 shrink-0 text-primary" />
            <div>
              <p className="text-sm font-semibold text-foreground">AC diagnostic</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Thursday · 1–3 PM</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
              Thu 1–3 PM
            </span>
            <span className="rounded-full bg-background px-3 py-1.5 text-xs font-medium text-foreground">
              Fri 8–10 AM
            </span>
          </div>
          <div className="mt-3 rounded-full bg-primary px-4 py-2.5 text-center text-sm font-semibold text-primary-foreground">
            Confirm Thursday visit
          </div>
        </div>

        <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-surface-subtle px-3.5 py-2 text-xs text-muted-foreground">
          <Upload size={14} className="shrink-0" />
          Add a photo of the unit
        </p>
      </div>

      <div className="rounded-2xl bg-background p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-foreground">Job card</p>
          <span className="inline-flex items-center gap-1 rounded-full bg-success-muted px-2.5 py-1 text-[11px] font-semibold text-success">
            <Check size={12} />
            Booked
          </span>
        </div>
        <dl className="mt-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Customer</dt>
            <dd className="font-medium text-foreground">Priya Shah</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Address</dt>
            <dd className="font-medium text-foreground">4412 Cedar Bend</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Trade</dt>
            <dd className="font-medium text-foreground">HVAC</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Slot</dt>
            <dd className="font-medium text-foreground">Thursday · 1–3 PM</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Assigned</dt>
            <dd className="font-medium text-foreground">HVAC dispatch</dd>
          </div>
        </dl>
        <div className="mt-4 space-y-2 rounded-xl bg-surface-subtle p-3.5 text-xs text-foreground">
          <p className="flex items-center gap-2">
            <Check size={14} className="shrink-0 text-primary" />
            Lead saved to CRM
          </p>
          <p className="flex items-center gap-2">
            <Check size={14} className="shrink-0 text-primary" />
            Thread added to shared inbox
          </p>
          <p className="flex items-center gap-2">
            <Check size={14} className="shrink-0 text-primary" />
            Calendar hold created
          </p>
        </div>
      </div>
    </div>
  );
}

function HandoffPreview() {
  const threads = [
    { name: "Dana Whitfield", preview: "Quote for roof replacement", time: "2m", active: true },
    { name: "Marcus Lee", preview: "Breaker tripping on dryer", time: "18m", active: false },
    { name: "Claire Martin", preview: "Water heater tune-up", time: "1h", active: false },
  ];

  return (
    <div aria-hidden="true" className="grid gap-3 md:grid-cols-[0.8fr_1.2fr]">
      <div className="rounded-2xl bg-background p-3.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <p className="text-sm font-semibold text-foreground">Inbox · Open</p>
          <span className="text-[11px] font-medium text-muted-foreground">3 threads</span>
        </div>
        <div className="mt-2 space-y-1">
          {threads.map((thread) => (
            <div
              key={thread.name}
              className={cn(
                "flex items-center gap-2.5 rounded-xl px-2.5 py-2.5",
                thread.active ? "bg-surface-subtle" : "",
              )}
            >
              <ClientAvatar
                seed={thread.name.toLowerCase().replaceAll(" ", "-")}
                alt=""
                size={28}
                variant="profiles"
                shape="circle"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-foreground">
                    {thread.name}
                  </span>
                  <span className="shrink-0 text-[10px] text-muted-foreground">{thread.time}</span>
                </div>
                <p className="truncate text-[11px] text-muted-foreground">{thread.preview}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5 px-1">
          <span className="rounded-full bg-surface-subtle px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
            Views
          </span>
          <span className="rounded-full bg-surface-subtle px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
            Snoozed
          </span>
          <span className="rounded-full bg-surface-subtle px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
            Assigned
          </span>
        </div>
      </div>

      <div className="rounded-2xl bg-background p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <ClientAvatar
              seed="dana-whitfield"
              alt=""
              size={30}
              variant="profiles"
              shape="circle"
            />
            <div>
              <p className="text-sm font-semibold text-foreground">Dana Whitfield</p>
              <p className="text-[11px] text-muted-foreground">
                Roof replacement quote · via website
              </p>
            </div>
          </div>
          <span className="rounded-full bg-tag-bg px-2.5 py-1 text-[11px] font-semibold text-tag-fg">
            Agent paused
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {["Quote", "Follow-up", "Roofing"].map((label) => (
            <span
              key={label}
              className="rounded-full bg-surface-subtle px-2.5 py-1 text-[11px] font-medium text-foreground"
            >
              {label}
            </span>
          ))}
        </div>

        <div className="mt-3 rounded-2xl bg-surface-subtle p-3.5">
          <p className="text-sm leading-relaxed text-foreground">
            Can you hold the Tuesday estimate? I need to check with my husband.
          </p>
        </div>

        <div className="mt-2 rounded-xl bg-brand-tint p-3 text-xs leading-relaxed text-foreground">
          <span className="font-semibold">Cogni summary · </span>
          2-story asphalt roof, about 2,400 sq ft, insurance claim open.
        </div>
        <div className="mt-2 rounded-xl bg-tab-butter p-3 text-xs leading-relaxed text-pine-chrome">
          <span className="font-semibold">Internal note · Maya · </span>
          Called Dana, holding Tuesday at 4 PM.
        </div>

        <div className="mt-3 rounded-2xl bg-surface-subtle p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-background px-2.5 py-1 text-[11px] font-medium text-primary">
              Macro: Follow-up + snooze 3d
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
              <Clock size={12} />
              Snooze
            </span>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-foreground">
            I&apos;ve held Tuesday at 4 PM for you — no rush.
          </p>
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">Replying as Maya</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground">
              Send
              <Send size={12} />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function InsightsPreview() {
  const distribution = [
    { stars: "5", width: "w-[68%]" },
    { stars: "4", width: "w-[22%]" },
    { stars: "3", width: "w-[7%]" },
    { stars: "2", width: "w-[2%]" },
    { stars: "1", width: "w-[1%]" },
  ];

  return (
    <div aria-hidden="true" className="grid gap-3 md:grid-cols-[0.9fr_1.1fr]">
      <div className="space-y-3">
        <div className="rounded-2xl bg-background p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">CSAT</p>
            <span className="rounded-full bg-surface-subtle px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
              Sample data
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-display text-4xl font-semibold tracking-[-0.03em] text-foreground">
              4.6
            </span>
            <span className="text-sm text-muted-foreground">/ 5</span>
            <span className="ml-auto text-xs text-muted-foreground">24 ratings</span>
          </div>
          <div className="mt-4 space-y-1.5">
            {distribution.map((row) => (
              <div key={row.stars} className="flex items-center gap-2.5">
                <span className="w-3 text-[11px] font-medium text-muted-foreground">
                  {row.stars}
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-subtle">
                  <div className={cn("h-full rounded-full bg-primary", row.width)} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-background p-4">
          <p className="text-sm font-semibold text-foreground">Top questions</p>
          <div className="mt-2.5 space-y-2">
            {[
              { question: "Do you handle insurance claims?", count: "11" },
              { question: "How much does a full replacement cost?", count: "8" },
              { question: "Are you open on Saturday?", count: "5" },
            ].map((item, index) => (
              <div key={item.question} className="flex items-center gap-3 text-xs">
                <span className="font-medium text-muted-foreground">{index + 1}</span>
                <span className="min-w-0 flex-1 truncate text-foreground">{item.question}</span>
                <span className="shrink-0 font-semibold text-muted-foreground">{item.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-background p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-foreground">Knowledge gaps</p>
          <span className="rounded-full bg-tag-bg px-2.5 py-1 text-[11px] font-semibold text-tag-fg">
            3 open
          </span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          Questions Cogni could not answer from your sources.
        </p>
        <div className="mt-3 space-y-2">
          {[
            "Do you offer military discounts?",
            "Is financing available for rentals?",
            "Do you service mobile homes?",
          ].map((question) => (
            <div
              key={question}
              className="flex items-center justify-between gap-3 rounded-xl bg-surface-subtle px-3.5 py-3"
            >
              <span className="min-w-0 truncate text-xs font-medium text-foreground">
                {question}
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary">
                <Plus size={13} />
                Add answer
              </span>
            </div>
          ))}
        </div>
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-brand-tint p-3.5 text-xs leading-relaxed text-foreground">
          <Sparkles size={15} className="mt-0.5 shrink-0 text-primary" />
          Fix a gap once and the next visitor gets the right answer.
        </p>
      </div>
    </div>
  );
}
