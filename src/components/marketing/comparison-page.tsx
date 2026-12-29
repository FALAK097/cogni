import { Link } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { ArrowRight, Check, ChevronDown, Sparkles } from "@/components/icons";
import { ClosingCta, LandingFooter } from "@/components/marketing/landing/landing-page";
import { SignalDither } from "@/components/marketing/visuals/signal-dither";
import {
  COMPARISON_COMPETITORS,
  COMPARISON_LAST_UPDATED,
  type ComparisonCompetitor,
} from "@/components/marketing/comparison-data";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

function ComparisonHeader() {
  return (
    <header className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          aria-label={`${BRAND.name} home`}
          className="inline-flex min-h-11 items-center gap-2.5 rounded-lg pr-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <CogniMascot size={44} mood="idle" />
          <span className="text-xl font-semibold tracking-tight">{BRAND.name}</span>
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 sm:flex">
          <Link
            to="/"
            className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            Home
          </Link>
          <Link
            to="/compare"
            className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            Compare
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <Link
            to="/sign-in"
            className="hidden min-h-10 items-center rounded-lg px-3.5 text-sm font-medium text-foreground transition-colors duration-150 ease-out hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:inline-flex"
          >
            Sign in
          </Link>
          <Link
            to="/sign-in"
            className="group inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            Get started
            <ArrowRight className="size-3.5 transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </header>
  );
}

function ComparisonHeading({
  title,
  body,
  align = "left",
}: {
  title: string;
  body?: string;
  align?: "left" | "center";
}) {
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center")}>
      <h2 className="text-3xl leading-[1.08] font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
        {title}
      </h2>
      {body && (
        <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">{body}</p>
      )}
    </div>
  );
}

function ComparisonHero({ competitor }: { competitor: ComparisonCompetitor }) {
  return (
    <section className="relative overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[480px] opacity-45 [mask-image:radial-gradient(ellipse_at_76%_10%,black_0%,transparent_68%)]">
        <SignalDither className="absolute inset-0 size-full" />
      </div>
      <div className="relative z-10 mx-auto max-w-[1200px] px-4 pt-10 pb-12 sm:px-6 sm:pt-14 lg:px-8 lg:pb-16">
        <div className="max-w-[960px]">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
          >
            <Link
              to="/compare"
              className="inline-flex min-h-9 items-center rounded-md transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Compare
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-foreground">{competitor.name}</span>
          </nav>
          <p className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-foreground">
            <Sparkles className="size-4 text-primary" aria-hidden="true" />
            {competitor.eyebrow}
          </p>
          <h1 className="mt-5 max-w-[18ch] text-[2.75rem] leading-[1] font-semibold tracking-[-0.04em] text-foreground sm:text-[3.85rem] lg:text-[4.5rem]">
            {competitor.title}
          </h1>
          <p className="mt-6 max-w-[46rem] text-base leading-relaxed text-muted-foreground sm:text-lg">
            {competitor.description}
          </p>
          <p className="mt-5 max-w-[46rem] text-base leading-relaxed font-medium text-foreground sm:text-lg">
            {competitor.summary}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              to="/sign-in"
              className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Get started
              <ArrowRight className="size-4 transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
            </Link>
            <a
              href="#comparison"
              className="inline-flex h-12 items-center justify-center rounded-full bg-muted px-6 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              See the comparison
            </a>
          </div>
          <p className="mt-6 max-w-[46rem] text-xs leading-relaxed text-muted-foreground">
            Last updated {COMPARISON_LAST_UPDATED}. Competitor details are based on public product
            information and may change — verify current features and pricing with each vendor.
          </p>
        </div>
      </div>
    </section>
  );
}

function ComparisonTable({ competitor }: { competitor: ComparisonCompetitor }) {
  return (
    <section id="comparison" className="scroll-mt-20 bg-background py-14 sm:py-20">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <ComparisonHeading
          title="At a glance"
          body={`How Cogni and ${competitor.name} compare for local-business support.`}
        />
        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="bg-muted/70 text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
                <th scope="col" className="w-[24%] rounded-l-xl px-4 py-3.5 font-semibold">
                  Capability
                </th>
                <th scope="col" className="w-[38%] px-4 py-3.5 font-semibold">
                  Cogni
                </th>
                <th scope="col" className="w-[38%] rounded-r-xl px-4 py-3.5 font-semibold">
                  {competitor.name}
                </th>
              </tr>
            </thead>
            <tbody>
              {competitor.rows.map((row, index) => (
                <tr key={row.label} className={index % 2 === 1 ? "bg-muted/30" : undefined}>
                  <th
                    scope="row"
                    className="rounded-l-xl px-4 py-4 align-top font-medium text-muted-foreground"
                  >
                    {row.label}
                  </th>
                  <td className="px-4 py-4 align-top leading-relaxed text-foreground">
                    {row.cogni}
                  </td>
                  <td className="rounded-r-xl px-4 py-4 align-top leading-relaxed text-muted-foreground">
                    {row.competitor}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function ComparisonDifferences({ competitor }: { competitor: ComparisonCompetitor }) {
  return (
    <section className="bg-background py-14 sm:py-20">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16 lg:px-8">
        <ComparisonHeading
          title="Where Cogni stands apart"
          body={`What a local business gets from Cogni that is different from ${competitor.name}.`}
        />
        <div className="space-y-7">
          {competitor.differences.map((difference) => (
            <div key={difference.title} className="flex items-start gap-3.5">
              <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
              <div>
                <h3 className="text-base font-semibold text-foreground">{difference.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {difference.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ComparisonChoose({ competitor }: { competitor: ComparisonCompetitor }) {
  return (
    <section className="bg-background py-14 sm:py-20">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <ComparisonHeading
          title="Which should you choose?"
          body="Both products can be a good fit depending on how your team works and what you need on day one."
        />
        <div className="mt-9 grid gap-10 sm:grid-cols-2 sm:gap-16">
          <div>
            <h3 className="flex items-center gap-2.5 text-lg font-semibold text-foreground">
              <CogniMascot size={32} mood="idle" />
              Choose Cogni if…
            </h3>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
              {competitor.cogniBestFor.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-foreground">Choose {competitor.name} if…</h3>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
              {competitor.competitorBestFor.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

function ComparisonFaqs({ competitor }: { competitor: ComparisonCompetitor }) {
  return (
    <section className="bg-background py-14 sm:py-20">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 sm:px-6 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16 lg:px-8">
        <ComparisonHeading title={`${competitor.name} questions, answered.`} />
        <div className="space-y-1">
          {competitor.faqs.map((faq) => (
            <details key={faq.question} className="group py-1">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-3 text-left text-sm font-semibold text-foreground transition-colors duration-150 ease-out hover:bg-muted group-open:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40">
                {faq.question}
                <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-out group-open:rotate-180" />
              </summary>
              <p className="px-3 pt-2 pb-4 text-sm leading-relaxed text-muted-foreground">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ComparisonPage({ competitor }: { competitor: ComparisonCompetitor }) {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <ComparisonHeader />
      <main>
        <ComparisonHero competitor={competitor} />
        <ComparisonTable competitor={competitor} />
        <ComparisonDifferences competitor={competitor} />
        <ComparisonChoose competitor={competitor} />
        <ComparisonFaqs competitor={competitor} />
        <ClosingCta />
      </main>
      <LandingFooter />
    </div>
  );
}

export function ComparisonIndexPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <ComparisonHeader />
      <main>
        <section className="mx-auto max-w-[1200px] px-4 pt-12 pb-14 sm:px-6 sm:pt-16 lg:px-8 lg:pb-20">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
            <Sparkles className="size-4 text-primary" aria-hidden="true" />
            Compare Cogni
          </p>
          <h1 className="mt-5 max-w-[14ch] text-[2.9rem] leading-[0.96] font-semibold tracking-[-0.06em] text-foreground sm:text-[4.25rem]">
            See how Cogni compares.
          </h1>
          <p className="mt-6 max-w-[42rem] text-base leading-relaxed text-muted-foreground sm:text-lg">
            Compare Cogni with the support platforms local businesses commonly evaluate. Each page
            covers setup, Spark, knowledge, inbox workflows and where each product fits best.
          </p>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {COMPARISON_COMPETITORS.map((competitor) => (
              <a
                key={competitor.slug}
                href={`/compare/${competitor.slug}`}
                className="group flex min-h-56 flex-col rounded-[24px] bg-muted/40 p-5 transition-colors duration-150 ease-out hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <span className="rounded-full bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                    {competitor.category}
                  </span>
                  <ArrowRight
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-out group-hover:translate-x-0.5 group-hover:text-foreground"
                    aria-hidden="true"
                  />
                </div>
                <h2 className="mt-5 text-xl font-semibold tracking-[-0.025em] text-foreground">
                  Cogni vs {competitor.name}
                </h2>
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                  {competitor.summary}
                </p>
                <span className="mt-auto pt-5 text-sm font-semibold text-primary">
                  Compare {competitor.name}
                </span>
              </a>
            ))}
          </div>
        </section>
        <ClosingCta />
      </main>
      <LandingFooter />
    </div>
  );
}
