import { Link } from "@tanstack/react-router";

import { ArrowRight, Check, Sparkles } from "@/components/icons";
import { ComparisonHeader } from "@/components/marketing/comparison-page";
import { getComparison } from "@/components/marketing/comparison-data";
import { FaqAccordion } from "@/components/marketing/faq-accordion";
import { getFeaturePage, type FeaturePageData } from "@/components/marketing/feature-data";
import { JsonLd } from "@/components/marketing/json-ld";
import { ClosingCta, LandingFooter } from "@/components/marketing/landing/landing-page";
import { breadcrumbSchema, faqSchema, webPageSchema } from "@/components/marketing/seo-schema";
import { SignalDither } from "@/components/marketing/visuals/signal-dither";

const TRADE_NAMES: Record<string, string> = {
  plumbing: "Plumbing companies",
  hvac: "HVAC companies",
  roofing: "Roofing companies",
  electrical: "Electrical contractors",
};

function FeatureLinkCard({ href, title, body }: { href: string; title: string; body: string }) {
  return (
    <a
      href={href}
      className="group flex flex-col rounded-2xl bg-muted/35 p-5 transition-colors duration-150 ease-out hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
    >
      <span className="text-base font-semibold text-foreground">{title}</span>
      <span className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{body}</span>
      <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
        Learn more
        <ArrowRight
          className="size-3.5 transition-transform duration-150 ease-out group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </span>
    </a>
  );
}

export function FeaturePage({ feature }: { feature: FeaturePageData }) {
  const path = `/features/${feature.slug}`;
  const relatedFeatures = feature.relatedFeatureSlugs
    .map((slug) => getFeaturePage(slug))
    .filter((item): item is FeaturePageData => Boolean(item));
  const comparisons = feature.compareSlugs
    .map((slug) => getComparison(slug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Features", path: "/features" },
          { name: feature.name, path },
        ])}
      />
      <JsonLd
        data={webPageSchema({
          type: "WebPage",
          name: feature.metaTitle,
          description: feature.metaDescription,
          path,
          dateModified: "2026-12-29",
          about: "Cogni",
        })}
      />
      <JsonLd data={faqSchema(feature.faqs)} />
      <ComparisonHeader />

      <main>
        <section className="relative overflow-hidden bg-background">
          <div className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[480px] opacity-45 [mask-image:radial-gradient(ellipse_at_76%_10%,black_0%,transparent_68%)]">
            <SignalDither className="absolute inset-0 size-full" />
          </div>
          <div className="relative z-10 mx-auto max-w-[1200px] px-4 pt-10 pb-12 sm:px-6 sm:pt-14 lg:px-8 lg:pb-16">
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
            >
              <Link
                to="/features"
                className="inline-flex min-h-9 items-center rounded-md transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                Features
              </Link>
              <span aria-hidden="true">/</span>
              <span className="text-foreground">{feature.name}</span>
            </nav>
            <p className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-foreground">
              <Sparkles className="size-4 text-primary" aria-hidden="true" />
              {feature.eyebrow}
            </p>
            <h1 className="mt-5 max-w-[18ch] text-[2.75rem] leading-[1] font-semibold tracking-[-0.04em] text-foreground sm:text-[3.85rem] lg:text-[4.5rem]">
              {feature.title}
            </h1>
            <p className="mt-6 max-w-[46rem] text-base leading-relaxed text-muted-foreground sm:text-lg">
              {feature.description}
            </p>
            <p className="mt-5 max-w-[46rem] text-base leading-relaxed font-medium text-foreground sm:text-lg">
              {feature.directAnswer}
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
                href="#faq"
                className="inline-flex h-12 items-center justify-center rounded-full bg-muted px-6 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                Read the FAQ
              </a>
            </div>
            <p className="mt-6 max-w-[46rem] text-xs leading-relaxed text-muted-foreground">
              Last updated December 29, 2026.
            </p>
          </div>
        </section>

        <section className="bg-background py-14 sm:py-20">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <h2 className="max-w-2xl text-3xl leading-[1.08] font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
              What {feature.name} does
            </h2>
            <div className="mt-8 grid gap-5 sm:grid-cols-3">
              {feature.highlights.map((highlight) => (
                <div key={highlight.title} className="rounded-2xl bg-muted/35 p-5 sm:p-6">
                  <Check className="size-4 text-primary" aria-hidden="true" />
                  <h3 className="mt-3 text-base font-semibold text-foreground">
                    {highlight.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {highlight.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-background py-14 sm:py-20">
          <div className="mx-auto grid max-w-[1200px] gap-10 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16 lg:px-8">
            <div>
              <h2 className="text-3xl leading-[1.08] font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
                How it works
              </h2>
              <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
                A short setup path from your website to a working AI support desk your team can
                manage.
              </p>
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              {feature.steps.map((step) => (
                <div key={step.title}>
                  <h3 className="text-base font-semibold text-foreground">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {step.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-background py-14 sm:py-20">
          <div className="mx-auto grid max-w-[1200px] gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8">
            <div>
              <h2 className="text-2xl leading-[1.1] font-semibold tracking-[-0.03em] text-foreground sm:text-3xl">
                Built for local trades
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
                See how local service teams use Cogni to answer questions, capture leads and book
                more jobs.
              </p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {feature.useCaseSlugs.map((slug) => (
                  <a
                    key={slug}
                    href={`/use-cases/${slug}`}
                    className="inline-flex min-h-11 items-center justify-between gap-3 rounded-xl bg-muted/35 px-4 py-3 text-sm font-medium text-foreground transition-colors duration-150 ease-out hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  >
                    {TRADE_NAMES[slug] ?? slug}
                    <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
                  </a>
                ))}
              </div>
              <a
                href="/use-cases"
                className="mt-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
              >
                All use cases
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>
            </div>
            <div>
              <h2 className="text-2xl leading-[1.1] font-semibold tracking-[-0.03em] text-foreground sm:text-3xl">
                Compare Cogni
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
                Evaluating another support platform? Compare Cogni with common alternatives for
                local businesses.
              </p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {comparisons.map((competitor) => (
                  <a
                    key={competitor.slug}
                    href={`/compare/${competitor.slug}`}
                    className="inline-flex min-h-11 items-center justify-between gap-3 rounded-xl bg-muted/35 px-4 py-3 text-sm font-medium text-foreground transition-colors duration-150 ease-out hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  >
                    Cogni vs {competitor.name}
                    <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
                  </a>
                ))}
              </div>
              <a
                href="/compare"
                className="mt-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
              >
                All comparisons
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>

        <section id="faq" className="scroll-mt-20 bg-background py-14 sm:py-20">
          <div className="mx-auto grid max-w-[1200px] gap-10 px-4 sm:px-6 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16 lg:px-8">
            <h2 className="text-3xl leading-[1.08] font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
              {feature.name} questions, answered.
            </h2>
            <FaqAccordion items={feature.faqs} />
          </div>
        </section>

        {relatedFeatures.length > 0 && (
          <section className="bg-background py-14 sm:py-20">
            <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
              <h2 className="text-2xl leading-[1.1] font-semibold tracking-[-0.03em] text-foreground sm:text-3xl">
                Related features
              </h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                {relatedFeatures.map((related) => (
                  <FeatureLinkCard
                    key={related.slug}
                    href={`/features/${related.slug}`}
                    title={related.name}
                    body={related.directAnswer}
                  />
                ))}
              </div>
            </div>
          </section>
        )}

        <ClosingCta />
      </main>
      <LandingFooter />
    </div>
  );
}
