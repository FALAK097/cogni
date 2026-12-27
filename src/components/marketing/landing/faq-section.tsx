import { useState } from "react";

import { ChevronDown } from "@/components/icons";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

const FAQ_ITEMS = [
  {
    id: "setup",
    question: "What does Cogni need to get started?",
    answer:
      "A website URL. Cogni crawls the site, pulls your services, brand, hours, and service areas, and creates a demo workspace with starter answers. You can add up to three documents during onboarding and edit anything afterward.",
  },
  {
    id: "answers",
    question: "Where does the agent get its answers?",
    answer:
      "From your website pages, uploaded documents, pasted text, and saved Q&A, stored in a hybrid index. Replies can show their sources, and questions it could not answer appear in Insights as knowledge gaps.",
  },
  {
    id: "handoff",
    question: "What happens when a visitor needs a person?",
    answer:
      "The conversation stays in the same thread and moves into your shared inbox with its full history. A teammate can pause the agent, read the summary, leave an internal note, and reply directly.",
  },
  {
    id: "booking",
    question: "Can it book jobs and update my lead list?",
    answer:
      "Yes. The widget captures contact details and booking requests in chat, and Google Calendar can be connected for availability and events. Leads live in the CRM, where you can tag, filter, import, export, and merge records. Composio action packs and signed webhooks cover other tools.",
  },
  {
    id: "after-hours",
    question: "Does it work after hours?",
    answer:
      "Set your business days, hours, and timezone. Outside those hours Cogni can send an automatic reply so visitors know when the team is back, while still capturing the lead and booking request.",
  },
  {
    id: "embed",
    question: "Will the widget clash with my website styles?",
    answer:
      "No. The loader is a small script that mounts the chat inside an isolated Shadow DOM and loads the widget in an iframe, so your site styles and the widget styles stay separate. You choose which domains are authorized in Agent Studio.",
  },
  {
    id: "access",
    question: "Who can access the workspace?",
    answer:
      "Access is invite-only. Production sign-in uses Google and is restricted to approved admin emails plus invited client emails when client login is enabled. There is no public sign-up.",
  },
] as const;

export function FaqSection() {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);

  return (
    <section id="faq" className="scroll-mt-20 bg-surface-subtle py-16 sm:py-24">
      <div className="mx-auto grid max-w-[1200px] gap-8 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16 lg:px-8">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <h2 className="max-w-md font-display text-3xl leading-[1.04] font-semibold tracking-[-0.035em] text-foreground sm:text-4xl">
            Frequently asked questions.
          </h2>
        </div>

        <div className="rounded-[2rem] bg-background p-2 sm:p-3">
          {FAQ_ITEMS.map((item) => {
            const open = openId === item.id;
            return (
              <Collapsible
                key={item.id}
                open={open}
                onOpenChange={(nextOpen) => setOpenId(nextOpen ? item.id : null)}
              >
                <h3>
                  <CollapsibleTrigger className="flex min-h-14 w-full items-center justify-between gap-4 rounded-[1.25rem] px-4 py-3 text-left font-display text-base font-semibold text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-surface-subtle active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary motion-reduce:transition-none motion-reduce:active:scale-100 sm:px-5 sm:text-lg">
                    <span>{item.question}</span>
                    <ChevronDown
                      size={18}
                      className={cn(
                        "shrink-0 text-muted-foreground transition-transform duration-200 ease-out motion-reduce:transition-none",
                        open && "rotate-180",
                      )}
                    />
                  </CollapsibleTrigger>
                </h3>
                <CollapsibleContent className="h-[var(--collapsible-panel-height)] overflow-hidden transition-[height,opacity] duration-200 ease-out data-ending-style:h-0 data-ending-style:opacity-0 data-starting-style:h-0 data-starting-style:opacity-0 motion-reduce:transition-none">
                  <p className="px-4 pb-5 text-[15px] leading-relaxed text-muted-foreground sm:px-5 sm:text-base">
                    {item.answer}
                  </p>
                </CollapsibleContent>
              </Collapsible>
            );
          })}
        </div>
      </div>
    </section>
  );
}
