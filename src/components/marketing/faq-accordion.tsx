import { useId, useState } from "react";

import { ChevronDown } from "@/components/icons";
import { cn } from "@/lib/utils";

export type FaqItem = {
  question: string;
  answer: string;
};

/**
 * Controlled FAQ accordion with a smooth height transition. The first item is
 * open by default, only one item stays open at a time, and the active question
 * shifts forward without a background fill.
 */
export function FaqAccordion({
  items,
  defaultOpen = 0,
}: {
  items: readonly FaqItem[];
  defaultOpen?: number | null;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(defaultOpen);
  const baseId = useId();

  return (
    <div className="space-y-0.5">
      {items.map((faq, index) => {
        const open = openIndex === index;
        const buttonId = `${baseId}-faq-button-${index}`;
        const panelId = `${baseId}-faq-panel-${index}`;
        return (
          <div key={faq.question} className="py-0.5">
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenIndex(open ? null : index)}
                className={cn(
                  "flex min-h-12 w-full cursor-pointer items-center justify-between gap-4 rounded-xl py-2 pr-3 pl-3 text-left text-sm font-semibold transition-[color,transform] duration-200 ease-out hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 motion-reduce:transition-none",
                  open
                    ? "translate-x-1.5 text-foreground sm:translate-x-2"
                    : "text-muted-foreground",
                )}
              >
                <span>{faq.question}</span>
                <ChevronDown
                  className={cn(
                    "size-4 shrink-0 transition-[transform,color] duration-300 ease-out motion-reduce:transition-none",
                    open ? "rotate-180 text-primary" : "text-muted-foreground",
                  )}
                  aria-hidden="true"
                />
              </button>
            </h3>
            <section
              id={panelId}
              aria-labelledby={buttonId}
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
                open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
              )}
            >
              <div className="overflow-hidden">
                <p
                  className={cn(
                    "pr-3 pb-4 pl-3 text-sm leading-relaxed text-muted-foreground transition-transform duration-300 ease-out motion-reduce:transition-none sm:pl-5",
                    open ? "translate-x-1.5 sm:translate-x-2" : "translate-x-0",
                  )}
                >
                  {faq.answer}
                </p>
              </div>
            </section>
          </div>
        );
      })}
    </div>
  );
}
