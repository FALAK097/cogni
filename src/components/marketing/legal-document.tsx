import type { ReactNode } from "react";

import { MarketingShell } from "@/components/marketing/marketing-shell";

type LegalSection = {
  title: string;
  content: ReactNode;
};

type LegalDocumentProps = {
  title: string;
  description: string;
  effectiveDate: string;
  sections: LegalSection[];
};

export function LegalDocument({ title, description, effectiveDate, sections }: LegalDocumentProps) {
  const sectionId = (value: string) =>
    value
      .toLowerCase()
      .replace(/^\d+\.\s*/, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

  return (
    <MarketingShell>
      <article className="mx-auto max-w-[1120px] px-5 py-12 sm:px-6 sm:py-16 md:py-20">
        <header className="max-w-3xl border-b border-border pb-10 sm:pb-12">
          <p className="mb-4 text-xs font-bold tracking-[0.14em] text-brand uppercase">
            Cogni / Legal
          </p>
          <h1 className="font-display text-[clamp(2.7rem,6vw,4.5rem)] leading-[1.02] font-[520] tracking-[-0.05em] text-foreground text-balance">
            {title}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground">{description}</p>
          <p className="mt-5 text-sm text-muted-foreground tabular-nums">
            Effective date: <time>{effectiveDate}</time>
          </p>
        </header>

        <div className="grid gap-12 pt-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16 lg:pt-12">
          <details className="rounded-2xl bg-muted/50 p-5 lg:hidden">
            <summary className="cursor-pointer text-sm font-semibold text-foreground">
              On this page
            </summary>
            <ol className="mt-4 space-y-2.5">
              {sections.map((section) => (
                <li key={section.title}>
                  <a
                    href={`#${sectionId(section.title)}`}
                    className="text-sm leading-5 text-foreground/75 transition-colors hover:text-brand"
                  >
                    {section.title.replace(/^\d+\.\s*/, "")}
                  </a>
                </li>
              ))}
            </ol>
          </details>
          <nav
            aria-label={`${title} sections`}
            className="sticky top-24 hidden h-fit rounded-2xl bg-muted/50 p-5 lg:block"
          >
            <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              On this page
            </p>
            <ol className="mt-4 space-y-2.5">
              {sections.map((section) => (
                <li key={section.title}>
                  <a
                    href={`#${sectionId(section.title)}`}
                    className="text-sm leading-5 text-foreground/75 transition-colors hover:text-brand"
                  >
                    {section.title.replace(/^\d+\.\s*/, "")}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <div className="min-w-0 max-w-3xl space-y-12">
            {sections.map((section) => (
              <section key={section.title} id={sectionId(section.title)} className="scroll-mt-28">
                <h2 className="mb-4 font-display text-2xl font-[520] tracking-[-0.03em] text-foreground sm:text-[1.7rem]">
                  {section.title}
                </h2>
                <div className="space-y-4 text-[0.95rem] leading-7 text-muted-foreground [&_a]:text-brand [&_a]:underline [&_a]:underline-offset-4 [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
                  {section.content}
                </div>
              </section>
            ))}
          </div>
        </div>
      </article>
    </MarketingShell>
  );
}
