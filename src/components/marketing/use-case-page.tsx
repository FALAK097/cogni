import { Link } from "@tanstack/react-router";

import { ArrowRight, Check } from "@/components/icons";
import { ComparisonHeader } from "@/components/marketing/comparison-page";
import { FaqSection } from "@/components/marketing/faq-accordion";
import { JsonLd } from "@/components/marketing/json-ld";
import { ClosingCta, LandingFooter } from "@/components/marketing/landing/landing-page";
import { breadcrumbSchema, faqSchema, webPageSchema } from "@/components/marketing/seo-schema";
import { type UseCasePageData } from "@/components/marketing/use-case-data";
import { SignalDither } from "@/components/marketing/visuals/signal-dither";

const FEATURE_LINKS = [
  {
    href: "/features/ai-customer-support",
    title: "AI customer support",
    body: "Spark answers customer questions from your website, documents and saved Q&A.",
  },
  {
    href: "/features/ai-chat-widget",
    title: "AI chat widget",
    body: "A brand-matched website chat launcher with lead capture and booking prompts.",
  },
  {
    href: "/features/shared-inbox",
    title: "Shared inbox",
    body: "Pause Spark, take over, assign and reply with full conversation context.",
  },
  {
    href: "/features/knowledge-base",
    title: "Knowledge base",
    body: "Keep answers grounded in your pages, documents and exact Q&A pairs.",
  },
];

export function UseCasePage({ useCase }: { useCase: UseCasePageData }) {
  const path = `/use-cases/${useCase.slug}`;
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Use cases", path: "/use-cases" },
          { name: useCase.name, path },
        ])}
      />
      <JsonLd
        data={webPageSchema({
          type: "WebPage",
          name: useCase.metaTitle,
          description: useCase.metaDescription,
          path,
          dateModified: "2026-12-29",
          about: "Cogni",
        })}
      />
      <JsonLd data={faqSchema(useCase.faqs)} />
      <ComparisonHeader />
      <main>
        <section className="relative overflow-hidden bg-background">
          <div className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[480px] opacity-45 [mask-image:radial-gradient(ellipse_at_76%_10%,black_0%,transparent_68%)]">
            <SignalDither className="absolute inset-0 size-full" />
          </div>
          <div className="container-page relative z-10 pt-12 pb-12 sm:pt-16 lg:pb-16">
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
            >
              <Link
                to="/use-cases"
                className="inline-flex min-h-11 items-center rounded-md transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-9"
              >
                Use cases
              </Link>
              <span aria-hidden="true">/</span>
              <span className="text-foreground">{useCase.category}</span>
            </nav>
            <h1 className="mt-6 max-w-3xl font-display text-display text-foreground">
              {useCase.title}
            </h1>
            <p className="mt-6 max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              {useCase.description}
            </p>
            <p className="mt-4 max-w-3xl text-base leading-relaxed font-medium text-foreground sm:text-lg">
              {useCase.directAnswer}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                to="/sign-up"
                className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                Get started
                <ArrowRight className="size-4 transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
              </Link>
              <a
                href="/features/ai-customer-support"
                className="inline-flex h-12 items-center justify-center rounded-full bg-muted px-6 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                Explore AI customer support
              </a>
            </div>
            <p className="mt-6 max-w-3xl text-xs leading-relaxed text-muted-foreground">
              Last updated December 29, 2026.
            </p>
          </div>
        </section>

        <section className="bg-background py-16 sm:py-24">
          <div className="container-page">
            <h2 className="max-w-2xl font-display text-heading-1 text-foreground">
              Questions your website can answer for {useCase.name.toLowerCase()}
            </h2>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2">
              {useCase.customerQuestions.map((question) => (
                <li
                  key={question}
                  className="flex items-start gap-3 rounded-2xl bg-surface-subtle px-4 py-4 text-sm leading-relaxed text-foreground sm:text-base"
                >
                  <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{question}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-background py-16 sm:py-24">
          <div className="container-page">
            <h2 className="max-w-2xl font-display text-heading-1 text-foreground">
              Built for {useCase.category.toLowerCase()} service work
            </h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-3">
              {useCase.highlights.map((highlight) => (
                <div key={highlight.title} className="rounded-2xl bg-surface-subtle p-6">
                  <Check className="size-4 text-primary" aria-hidden="true" />
                  <h3 className="mt-3 text-base font-semibold text-foreground">
                    {highlight.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {highlight.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-background py-16 sm:py-24">
          <div className="container-page grid gap-12 lg:grid-cols-2 lg:gap-16">
            <div>
              <h2 className="font-display text-heading-1 text-foreground">
                How {useCase.category.toLowerCase()} teams use Cogni
              </h2>
              <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
                Start with your website, review Spark and publish. Then let real conversations show
                you which answers to improve.
              </p>
            </div>
            <div className="space-y-8">
              {useCase.workflows.map((workflow) => (
                <div key={workflow.title} className="flex items-start gap-3">
                  <span
                    className="mt-2 size-2 shrink-0 rounded-full bg-primary"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="text-base font-semibold text-foreground">{workflow.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {workflow.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-background py-16 sm:py-24">
          <div className="container-page">
            <h2 className="font-display text-heading-2 text-foreground">Explore Cogni features</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURE_LINKS.map((feature) => (
                <a
                  key={feature.href}
                  href={feature.href}
                  className="group flex flex-col rounded-2xl bg-surface-subtle p-6 transition-colors duration-150 ease-out hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                >
                  <span className="text-base font-semibold text-foreground">{feature.title}</span>
                  <span className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {feature.body}
                  </span>
                  <span className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-primary">
                    Learn more
                    <ArrowRight
                      className="size-3.5 transition-transform duration-150 ease-out group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </a>
              ))}
            </div>
          </div>
        </section>

        <FaqSection
          id="faq"
          title={`${useCase.category} questions, answered.`}
          items={useCase.faqs}
          className="py-16 sm:py-24"
        />

        <ClosingCta />
      </main>
      <LandingFooter />
    </div>
  );
}
