import { ArrowRight, Sparkles } from "@/components/icons";
import { ComparisonHeader } from "@/components/marketing/comparison-page";
import { FEATURE_PAGES } from "@/components/marketing/feature-data";
import { JsonLd } from "@/components/marketing/json-ld";
import { ClosingCta, LandingFooter } from "@/components/marketing/landing/landing-page";
import { breadcrumbSchema, itemListSchema, webPageSchema } from "@/components/marketing/seo-schema";

export function FeatureIndexPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <JsonLd
        data={webPageSchema({
          type: "CollectionPage",
          name: "Cogni Features — AI Support Desk for Local Businesses",
          description:
            "Explore Cogni's AI customer support, website chat widget, shared inbox, knowledge base, support analytics, integrations and remote MCP server.",
          path: "/features",
          dateModified: "2026-12-29",
        })}
      />
      <JsonLd
        data={itemListSchema({
          name: "Cogni features",
          description: "Features of Cogni's AI support desk for local businesses.",
          items: FEATURE_PAGES.map((feature) => ({
            name: feature.name,
            path: `/features/${feature.slug}`,
            description: feature.directAnswer,
          })),
        })}
      />
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Features", path: "/features" },
        ])}
      />
      <ComparisonHeader />
      <main>
        <section className="mx-auto max-w-[1200px] px-4 pt-12 pb-14 sm:px-6 sm:pt-16 lg:px-8 lg:pb-20">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
            <Sparkles className="size-4 text-primary" aria-hidden="true" />
            Cogni features
          </p>
          <h1 className="mt-5 max-w-[16ch] text-[2.9rem] leading-[0.96] font-semibold tracking-[-0.06em] text-foreground sm:text-[4.25rem]">
            One AI support desk, built for local business.
          </h1>
          <p className="mt-6 max-w-[44rem] text-base leading-relaxed text-muted-foreground sm:text-lg">
            Cogni combines a website-trained AI assistant, shared inbox, knowledge base, chat widget
            and integrations so local teams can answer customers, capture leads and book jobs from
            one workspace.
          </p>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURE_PAGES.map((feature) => (
              <a
                key={feature.slug}
                href={`/features/${feature.slug}`}
                className="group flex min-h-52 flex-col rounded-[24px] bg-muted/40 p-5 transition-colors duration-150 ease-out hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <span className="rounded-full bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                    {feature.category}
                  </span>
                  <ArrowRight
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-out group-hover:translate-x-0.5 group-hover:text-foreground"
                    aria-hidden="true"
                  />
                </div>
                <h2 className="mt-5 text-xl font-semibold tracking-[-0.025em] text-foreground">
                  {feature.name}
                </h2>
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                  {feature.directAnswer}
                </p>
                <span className="mt-auto pt-5 text-sm font-semibold text-primary">
                  Explore {feature.name.toLowerCase()}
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
