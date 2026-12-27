import {
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Calendar,
  Clock,
  Inbox,
  Moon,
  ShieldCheck,
  Sliders,
  Users,
  type Hugeicon,
} from "@/components/icons";

const CAPABILITIES: Array<{ icon: Hugeicon; title: string; body: string }> = [
  {
    icon: Inbox,
    title: "Shared inbox and views",
    body: "Live widget conversations with labels, priority, assignment, saved views, and mobile-friendly drill-down.",
  },
  {
    icon: Clock,
    title: "Snooze and macro actions",
    body: "Snooze a thread with presets, or send a reply and apply labels, priority, assignment, snooze, pause AI, or close in one action.",
  },
  {
    icon: Sliders,
    title: "Automation rules",
    body: "Trigger on new messages, conversations, lead capture, or escalation. Match on hours, priority, labels, trade, and lead status, then apply the actions you choose.",
  },
  {
    icon: Moon,
    title: "After-hours auto-reply",
    body: "Set business days, hours, and timezone. Outside those hours Cogni can send an automatic reply while still capturing the lead.",
  },
  {
    icon: BarChart3,
    title: "CSAT and conversation insights",
    body: "Post-chat 1–5 ratings and comments, AI answer feedback, top questions, sources, and unanswered knowledge gaps.",
  },
  {
    icon: Users,
    title: "Lead CRM",
    body: "Search and filter leads, edit notes, tags, and custom fields, import and export CSV, and merge duplicate records.",
  },
  {
    icon: BookOpen,
    title: "Knowledge with citations",
    body: "Website pages, uploaded documents, pasted text, and saved Q&A in a hybrid index. Replies cite what they used.",
  },
  {
    icon: Calendar,
    title: "Booking and integrations",
    body: "Google Calendar availability and events, Composio action packs, signed outbound webhooks, and per-tool policies.",
  },
  {
    icon: ShieldCheck,
    title: "Workspace and access controls",
    body: "Invite teammates, manage workspace settings, set authorized domains, and keep every record scoped to the right workspace.",
  },
];

export function CapabilitiesSection({ onRequestDemo }: { onRequestDemo: () => void }) {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="scroll-mt-20 bg-background py-16 sm:py-24"
    >
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.3fr] lg:gap-16 lg:px-8">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <h2
            id="features-heading"
            className="max-w-md font-display text-3xl leading-[1.04] font-semibold tracking-[-0.035em] text-foreground sm:text-4xl"
          >
            Features that cover the whole front desk.
          </h2>
          <button
            type="button"
            onClick={onRequestDemo}
            className="mt-6 inline-flex min-h-11 items-center gap-1.5 rounded-full text-base font-semibold text-primary transition-[color,opacity,transform] duration-150 ease-out hover:opacity-80 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none motion-reduce:active:scale-100"
          >
            See it on your site
            <ArrowUpRight size={18} />
          </button>
        </div>

        <div className="rounded-[2rem] bg-paper p-2 sm:p-3">
          {CAPABILITIES.map((capability) => {
            const Icon = capability.icon;
            return (
              <div
                key={capability.title}
                className="grid gap-2 rounded-[1.4rem] px-4 py-5 even:bg-background sm:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] sm:items-start sm:gap-8 sm:px-6"
              >
                <div className="flex items-center gap-2.5">
                  <Icon size={18} className="shrink-0 text-primary" />
                  <h3 className="font-display text-lg font-semibold tracking-[-0.015em] text-foreground">
                    {capability.title}
                  </h3>
                </div>
                <p className="text-[15px] leading-relaxed text-muted-foreground">
                  {capability.body}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
