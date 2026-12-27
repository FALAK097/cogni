import {
  Check,
  Clock,
  Eye,
  FileText,
  MessageCircle,
  PhoneOff,
  type Hugeicon,
} from "@/components/icons";

const PROBLEMS: Array<{
  icon: Hugeicon;
  painTitle: string;
  painBody: string;
  fixTitle: string;
  fixBody: string;
}> = [
  {
    icon: PhoneOff,
    painTitle: "After-hours calls and messages go unanswered.",
    painBody:
      "A leaking roof or a dead furnace does not wait for office hours. Voicemail and contact forms sit until the team is back in the morning.",
    fixTitle: "Cogni answers and books while the office is closed.",
    fixBody:
      "The widget replies from your own website content, collects details and photos, and offers a service slot in the same chat.",
  },
  {
    icon: Clock,
    painTitle: "Slow replies hand leads to the next company.",
    painBody:
      "Homeowners usually contact more than one contractor. The business that answers first with a clear next step gets the job.",
    fixTitle: "Every visitor gets an immediate answer and next step.",
    fixBody:
      "Cogni responds in chat right away, captures the lead, and puts the conversation in your shared inbox with the context attached.",
  },
  {
    icon: MessageCircle,
    painTitle: "Repetitive questions wear out the office team.",
    painBody:
      "Hours, service areas, financing, and insurance questions reach the same people every day.",
    fixTitle: "Routine questions and actions run on rules and macros.",
    fixBody:
      "Cogni answers common questions, sends after-hours auto-replies, and lets teammates reply with a macro that also labels, assigns, prioritizes, snoozes, or closes.",
  },
  {
    icon: FileText,
    painTitle: "Knowledge is scattered across the website.",
    painBody:
      "Services, service areas, photos, and policies live on separate pages, in documents, and in the office's memory.",
    fixTitle: "Cogni learns from one URL and cites its sources.",
    fixBody:
      "It crawls your website, accepts uploaded documents and saved Q&A, and can show the source behind an answer. Missing answers appear in Insights so you can add them.",
  },
  {
    icon: Eye,
    painTitle: "Nobody can see what customers actually ask.",
    painBody:
      "Questions disappear into personal phones and inboxes, so content gaps and service demand stay invisible.",
    fixTitle: "Every conversation becomes visible feedback.",
    fixBody:
      "Insights shows top questions, answer feedback, CSAT ratings and comments, and unanswered gaps you can turn into new answers.",
  },
];

export function ProblemSection() {
  return (
    <section
      id="problem"
      aria-labelledby="problem-heading"
      className="scroll-mt-20 bg-background py-16 sm:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <h2
          id="problem-heading"
          className="max-w-3xl font-display text-3xl leading-[1.04] font-semibold tracking-[-0.035em] text-foreground sm:text-4xl lg:text-5xl"
        >
          The problem: leads don&apos;t wait for office hours.
        </h2>

        <div className="mt-10 rounded-[2rem] bg-paper p-2 sm:p-3">
          {PROBLEMS.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.painTitle}
                className="grid gap-5 rounded-[1.5rem] px-4 py-6 even:bg-background sm:px-6 lg:grid-cols-2 lg:gap-10"
              >
                <div className="flex items-start gap-3">
                  <Icon size={18} className="mt-0.5 shrink-0 text-muted-foreground" />
                  <div>
                    <h3 className="font-display text-lg font-semibold tracking-[-0.015em] text-foreground">
                      {item.painTitle}
                    </h3>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">
                      {item.painBody}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Check size={18} className="mt-0.5 shrink-0 text-primary" />
                  <div>
                    <h3 className="font-display text-lg font-semibold tracking-[-0.015em] text-foreground">
                      {item.fixTitle}
                    </h3>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">
                      {item.fixBody}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
