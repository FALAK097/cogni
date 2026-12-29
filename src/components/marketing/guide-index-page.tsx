import { ArrowRight, Sparkles } from "@/components/icons";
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
          name: "AI Customer Support Guides for Local Businesses — Cogni",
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
        <section className="mx-auto max-w-[1200px] px-4 pt-12 pb-14 sm:px-6 sm:pt-16 lg:px-8 lg:pb-20">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
            <Sparkles className="size-4 text-primary" aria-hidden="true" />
            Guides
          </p>
          <h1 className="mt-5 max-w-[16ch] text-[2.9rem] leading-[0.96] font-semibold tracking-[-0.06em] text-foreground sm:text-[4.25rem]">
            Practical guides for local AI support.
          </h1>
          <p className="mt-6 max-w-[44rem] text-base leading-relaxed text-muted-foreground sm:text-lg">
            Plain-language guides for local business owners and office managers choosing an AI
            chatbot, launching a website assistant and improving customer support without a large
            platform rollout.
          </p>
          <div className="mt-12 grid gap-4 sm:grid-cols-2">
            {GUIDE_PAGES.map((guide) => (
              <a
                key={guide.slug}
                href={`/guides/${guide.slug}`}
                className="group flex min-h-56 flex-col rounded-[24px] bg-muted/40 p-5 transition-colors duration-150 ease-out hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <span className="rounded-full bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                    {guide.category}
                  </span>
                  <ArrowRight
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-out group-hover:translate-x-0.5 group-hover:text-foreground"
                    aria-hidden="true"
                  />
                </div>
                <h2 className="mt-5 text-xl leading-snug font-semibold tracking-[-0.025em] text-foreground">
                  {guide.title}
                </h2>
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                  {guide.directAnswer}
                </p>
                <span className="mt-auto pt-5 text-sm font-semibold text-primary">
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
