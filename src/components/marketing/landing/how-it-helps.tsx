import { BarChart3, Clock, Inbox, Sparkles, type Hugeicon } from "@/components/icons";

const OUTCOMES: Array<{ icon: Hugeicon; title: string; body: string }> = [
  {
    icon: Clock,
    title: "Capture demand outside office hours",
    body: "After-hours visitors get answers from your site and can request a slot or leave their details instead of hitting voicemail.",
  },
  {
    icon: Sparkles,
    title: "Free the office team from repeats",
    body: "Automation rules, macros, and a grounded agent handle routine questions and hand over only the threads that need a person.",
  },
  {
    icon: Inbox,
    title: "Keep every lead and handoff together",
    body: "Conversations, contact details, notes, tags, and booked visits live in one workspace instead of across personal phones and inboxes.",
  },
  {
    icon: BarChart3,
    title: "See what customers ask and act on it",
    body: "Top questions, answer feedback, CSAT, and unanswered gaps show what to fix in your knowledge, hours, or service pages next.",
  },
];

export function HowItHelpsSection() {
  return (
    <section
      id="outcomes"
      aria-labelledby="outcomes-heading"
      className="bg-background py-16 sm:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="rounded-[2.25rem] bg-paper px-5 py-10 sm:px-10 sm:py-12">
          <div className="grid gap-8 lg:grid-cols-[0.8fr_1.55fr] lg:gap-12">
            <h2
              id="outcomes-heading"
              className="font-display text-3xl leading-[1.05] font-semibold tracking-[-0.035em] text-foreground sm:text-4xl"
            >
              How Cogni helps your business.
            </h2>
            <ul className="grid gap-x-8 gap-y-8 sm:grid-cols-2">
              {OUTCOMES.map((outcome) => {
                const Icon = outcome.icon;
                return (
                  <li key={outcome.title}>
                    <div className="flex items-center gap-2.5">
                      <Icon size={18} className="shrink-0 text-primary" />
                      <h3 className="font-display text-lg font-semibold tracking-[-0.015em] text-foreground">
                        {outcome.title}
                      </h3>
                    </div>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">
                      {outcome.body}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
