import { ArrowRight } from "@/components/icons";
import { ComparisonHeader } from "@/components/marketing/comparison-page";
import { GUIDE_PAGES } from "@/components/marketing/guide-data";
import { JsonLd } from "@/components/marketing/json-ld";
import { ClosingCta, LandingFooter } from "@/components/marketing/landing/landing-page";
import { breadcrumbSchema, itemListSchema, webPageSchema } from "@/components/marketing/seo-schema";

export function GuideIndexPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <JsonLd
        data={webPageSchema({
          type: "CollectionPage",
          name: "AI Customer Support Guides for Local Businesses - Cogni",
          description:
            "Practical guides for local businesses choosing and launching an AI chatbot and AI customer support desk.",
          path: "/guides",
          dateModified: "2026-12-29",
        })}
      />
      <JsonLd
        data={itemListSchema({
          name: "Cogni guides",
          description: "Guides for local businesses adopting AI customer support.",
          items: GUIDE_PAGES.map((guide) => ({
            name: guide.title,
            path: `/guides/${guide.slug}`,
            description: guide.directAnswer,
          })),
        })}
      />
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Guides", path: "/guides" },
        ])}
      />
      <ComparisonHeader />
      <main>
        <section className="container-page pt-12 pb-16 sm:pt-16 lg:pb-24">
          <h1 className="max-w-3xl font-display text-display text-foreground">
            Practical guides for local AI support.
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Plain-language guides for local business owners and office managers choosing an AI
            chatbot, launching a website assistant and improving customer support without a large
            platform rollout.
          </p>
          <div className="mt-12 grid gap-4 sm:grid-cols-2">
            {GUIDE_PAGES.map((guide) => (
              <a
                key={guide.slug}
                href={`/guides/${guide.slug}`}
                className="group flex min-h-56 flex-col rounded-3xl bg-surface-subtle p-6 transition-colors duration-150 ease-out hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                <div className="flex items-start justify-between gap-4">
                  <span className="rounded-full bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
                    {guide.category}
                  </span>
                  <ArrowRight
                    className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-out group-hover:translate-x-0.5 group-hover:text-foreground"
                    aria-hidden="true"
                  />
                </div>
                <h2 className="mt-6 text-xl leading-snug font-semibold tracking-[-0.025em] text-foreground">
                  {guide.title}
                </h2>
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                  {guide.directAnswer}
                </p>
                <span className="mt-auto pt-6 text-sm font-semibold text-primary">
                  Read the guide · {guide.readMinutes} min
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
