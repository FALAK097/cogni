import { ArrowRight } from "@/components/icons";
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
          name: "Cogni Features - AI Support Desk for Local Businesses",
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
        <section className="container-page pt-12 pb-16 sm:pt-16 lg:pb-24">
          <h1 className="max-w-3xl font-display text-display text-foreground">
            One AI support desk, built for local business.
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Cogni combines a website-trained AI assistant, shared inbox, knowledge base, chat widget
            and integrations so local teams can answer customers, capture leads and book jobs from
            one workspace.
          </p>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURE_PAGES.map((feature) => (
              <a
                key={feature.slug}
                href={`/features/${feature.slug}`}
                className="group flex min-h-52 flex-col rounded-3xl bg-surface-subtle p-6 transition-colors duration-150 ease-out hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                <div className="flex items-start justify-between gap-4">
                  <span className="rounded-full bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
                    {feature.category}
                  </span>
                  <ArrowRight
                    className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-out group-hover:translate-x-0.5 group-hover:text-foreground"
                    aria-hidden="true"
                  />
                </div>
                <h2 className="mt-6 text-xl font-semibold tracking-[-0.025em] text-foreground">
                  {feature.name}
                </h2>
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                  {feature.directAnswer}
                </p>
                <span className="mt-auto pt-6 text-sm font-semibold text-primary">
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
