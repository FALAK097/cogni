import { useId, useState } from "react";

import { Plus, X } from "@/components/icons";
import { cn } from "@/lib/utils";

export type FaqItem = {
  question: string;
  answer: string;
};

/**
 * Controlled FAQ accordion with a smooth height transition. The first item is
 * open by default, only one item stays open at a time, and rows use a clean
 * plus/cross indicator with no background fill.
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
    <div className="divide-y divide-divider">
      {items.map((faq, index) => {
        const open = openIndex === index;
        const buttonId = `${baseId}-faq-button-${index}`;
        const panelId = `${baseId}-faq-panel-${index}`;
        return (
          <div key={faq.question}>
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenIndex(open ? null : index)}
                className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-6 py-4 text-left text-base font-medium text-foreground transition-colors duration-150 ease-out hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-4 motion-reduce:transition-none"
              >
                <span>{faq.question}</span>
                {open ? (
                  <X className="size-4 shrink-0 text-primary" aria-hidden="true" />
                ) : (
                  <Plus className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                )}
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
                <p className="max-w-xl pr-8 pb-6 text-base leading-relaxed text-muted-foreground">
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

export function FaqSection({
  id,
  title,
  items,
  defaultOpen = 0,
  className,
}: {
  id?: string;
  title: string;
  items: readonly FaqItem[];
  defaultOpen?: number | null;
  className?: string;
}) {
  return (
    <section id={id} className={cn("scroll-mt-24 bg-background py-16 sm:py-24", className)}>
      <div className="container-page grid gap-12 lg:grid-cols-2 lg:gap-16">
        <div className="max-w-md">
          <h2 className="font-display text-heading-1 text-foreground">{title}</h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            Still curious? Email{" "}
            <a
              href="mailto:hello@morrowoodstudio.dev"
              className="font-medium text-primary underline underline-offset-4 transition-opacity duration-150 ease-out hover:opacity-80"
            >
              hello@morrowoodstudio.dev
            </a>{" "}
            or open an issue on{" "}
            <a
              href="https://github.com/FALAK097/cogni"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-primary underline underline-offset-4 transition-opacity duration-150 ease-out hover:opacity-80"
            >
              GitHub
            </a>
            .
          </p>
        </div>
        <FaqAccordion items={items} defaultOpen={defaultOpen} />
      </div>
    </section>
  );
}
