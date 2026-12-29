import { ArrowRight, Sparkles } from "@/components/icons";
import { ComparisonHeader } from "@/components/marketing/comparison-page";
import { JsonLd } from "@/components/marketing/json-ld";
import { ClosingCta, LandingFooter } from "@/components/marketing/landing/landing-page";
import { breadcrumbSchema, itemListSchema, webPageSchema } from "@/components/marketing/seo-schema";
import { USE_CASE_PAGES } from "@/components/marketing/use-case-data";

export function UseCaseIndexPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <JsonLd
        data={webPageSchema({
          type: "CollectionPage",
          name: "AI Customer Support Use Cases for Local Trades — Cogni",
          description:
            "See how plumbing, HVAC, roofing and electrical companies use Cogni to answer website questions, capture leads and hand off urgent jobs.",
          path: "/use-cases",
          dateModified: "2026-12-29",
        })}
      />
      <JsonLd
        data={itemListSchema({
          name: "Cogni use cases for local trades",
          description: "AI customer support use cases for local service businesses.",
          items: USE_CASE_PAGES.map((useCase) => ({
            name: useCase.metaTitle,
            path: `/use-cases/${useCase.slug}`,
            description: useCase.directAnswer,
          })),
        })}
      />
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Use cases", path: "/use-cases" },
        ])}
      />
      <ComparisonHeader />
      <main>
        <section className="mx-auto max-w-[1200px] px-4 pt-12 pb-14 sm:px-6 sm:pt-16 lg:px-8 lg:pb-20">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
            <Sparkles className="size-4 text-primary" aria-hidden="true" />
            Use cases
          </p>
          <h1 className="mt-5 max-w-[16ch] text-[2.9rem] leading-[0.96] font-semibold tracking-[-0.06em] text-foreground sm:text-[4.25rem]">
            AI support for local service teams.
          </h1>
          <p className="mt-6 max-w-[44rem] text-base leading-relaxed text-muted-foreground sm:text-lg">
            Local businesses answer the same questions every day — service areas, hours, pricing
            policies, emergencies and booking. See how Cogni adapts to plumbing, HVAC, roofing and
            electrical companies.
          </p>
          <div className="mt-12 grid gap-4 sm:grid-cols-2">
            {USE_CASE_PAGES.map((useCase) => (
              <a
                key={useCase.slug}
                href={`/use-cases/${useCase.slug}`}
                className="group flex min-h-52 flex-col rounded-[24px] bg-muted/40 p-5 transition-colors duration-150 ease-out hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <span className="rounded-full bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                    {useCase.category}
                  </span>
                  <ArrowRight
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-out group-hover:translate-x-0.5 group-hover:text-foreground"
                    aria-hidden="true"
                  />
                </div>
                <h2 className="mt-5 text-xl font-semibold tracking-[-0.025em] text-foreground">
                  {useCase.name}
                </h2>
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                  {useCase.directAnswer}
                </p>
                <span className="mt-auto pt-5 text-sm font-semibold text-primary">
                  Explore {useCase.category.toLowerCase()} use case
                </span>
              </a>
            ))}
          </div>
          <p className="mt-8 text-sm leading-relaxed text-muted-foreground">
            Not listed?{" "}
            <a
              href="/features/ai-customer-support"
              className="font-medium text-primary underline underline-offset-4 hover:opacity-80"
            >
              Explore AI customer support
            </a>{" "}
            or read the{" "}
            <a
              href="/guides/ai-chatbot-for-local-business"
              className="font-medium text-primary underline underline-offset-4 hover:opacity-80"
            >
              AI chatbot buyer's guide
            </a>{" "}
            for other local service businesses.
          </p>
        </section>
        <ClosingCta />
      </main>
      <LandingFooter />
    </div>
  );
}
