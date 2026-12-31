import { Link } from "@tanstack/react-router";

import { ArrowRight } from "@/components/icons";
import { ComparisonHeader } from "@/components/marketing/comparison-page";
import { FaqAccordion } from "@/components/marketing/faq-accordion";
import { type GuidePageData } from "@/components/marketing/guide-data";
import { JsonLd } from "@/components/marketing/json-ld";
import { ClosingCta, LandingFooter } from "@/components/marketing/landing/landing-page";
import { breadcrumbSchema, faqSchema, webPageSchema } from "@/components/marketing/seo-schema";
import { SignalDither } from "@/components/marketing/visuals/signal-dither";

export function GuidePage({ guide }: { guide: GuidePageData }) {
  const path = `/guides/${guide.slug}`;
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Guides", path: "/guides" },
          { name: guide.title, path },
        ])}
      />
      <JsonLd
        data={webPageSchema({
          type: "Article",
          name: guide.title,
          description: guide.metaDescription,
          path,
          datePublished: "2026-12-29",
          dateModified: "2026-12-29",
        })}
      />
      <JsonLd data={faqSchema(guide.faqs)} />
      <ComparisonHeader />
      <main>
        <article>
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
                  to="/guides"
                  className="inline-flex min-h-11 items-center rounded-md transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-9"
                >
                  Guides
                </Link>
                <span aria-hidden="true">/</span>
                <span className="text-foreground">{guide.category}</span>
              </nav>
              <h1 className="mt-6 max-w-3xl font-display text-display text-foreground">
                {guide.title}
              </h1>
              <p className="mt-6 max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                {guide.description}
              </p>
              <p className="mt-6 max-w-3xl rounded-2xl bg-surface-subtle p-6 text-base leading-relaxed font-medium text-foreground sm:text-lg">
                {guide.directAnswer}
              </p>
              <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
                By Morrowood Studio · Last updated December 29, 2026 · {guide.readMinutes} min read
              </p>
            </div>
          </section>

          <div className="container-page pb-12">
            <div className="grid gap-12 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] lg:gap-16">
              <aside className="hidden lg:block">
                <div className="sticky top-24 space-y-3">
                  <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    On this page
                  </p>
                  <ul className="space-y-1">
                    {guide.sections.map((section, index) => (
                      <li key={section.heading}>
                        <a
                          href={`#section-${index + 1}`}
                          className="inline-flex min-h-9 items-center text-sm text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground"
                        >
                          {section.heading}
                        </a>
                      </li>
                    ))}
                    {guide.steps && (
                      <li>
                        <a
                          href="#how-to-launch"
                          className="inline-flex min-h-9 items-center text-sm text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground"
                        >
                          How to launch
                        </a>
                      </li>
                    )}
                    <li>
                      <a
                        href="#faq"
                        className="inline-flex min-h-9 items-center text-sm text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground"
                      >
                        FAQ
                      </a>
                    </li>
                  </ul>
                </div>
              </aside>

              <div className="min-w-0 space-y-12">
                {guide.sections.map((section, index) => (
                  <section
                    key={section.heading}
                    id={`section-${index + 1}`}
                    className="scroll-mt-24"
                  >
                    <h2 className="font-display text-heading-2 text-foreground">
                      {section.heading}
                    </h2>
                    <div className="mt-4 space-y-4 text-base leading-7 text-muted-foreground">
                      {section.paragraphs.map((paragraph) => (
                        <p key={paragraph}>{paragraph}</p>
                      ))}
                      {section.bullets && (
                        <ul className="space-y-3">
                          {section.bullets.map((bullet) => (
                            <li key={bullet} className="flex items-start gap-3">
                              <span
                                className="mt-3 size-2 shrink-0 rounded-full bg-primary"
                                aria-hidden="true"
                              />
                              <span>{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                      {section.codeBlock && (
                        <div className="mt-4 overflow-hidden rounded-2xl bg-muted">
                          {section.codeBlock.label ? (
                            <div className="px-4 pt-3 text-xs font-semibold text-muted-foreground">
                              {section.codeBlock.label}
                            </div>
                          ) : null}
                          <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-foreground sm:text-sm">
                            <code>{section.codeBlock.code}</code>
                          </pre>
                        </div>
                      )}
                    </div>
                  </section>
                ))}

                {guide.steps && (
                  <section id="how-to-launch" className="scroll-mt-24">
                    <h2 className="font-display text-heading-2 text-foreground">
                      How to launch your website AI assistant
                    </h2>
                    <div className="mt-6 grid gap-6 sm:grid-cols-2">
                      {guide.steps.map((step) => (
                        <div key={step.title}>
                          <h3 className="text-base font-semibold text-foreground">{step.title}</h3>
                          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                            {step.body}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <section className="scroll-mt-24">
                  <h2 className="font-display text-heading-2 text-foreground">Keep reading</h2>
                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    {guide.relatedLinks.map((link) => (
                      <a
                        key={link.href}
                        href={link.href}
                        className="group flex flex-col rounded-2xl bg-surface-subtle p-6 transition-colors duration-150 ease-out hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                      >
                        <span className="text-base font-semibold text-foreground">
                          {link.label}
                        </span>
                        <span className="mt-2 text-sm leading-relaxed text-muted-foreground">
                          {link.body}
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
                </section>

                <section id="faq" className="scroll-mt-24">
                  <h2 className="font-display text-heading-2 text-foreground">
                    Frequently asked questions
                  </h2>
                  <div className="mt-4">
                    <FaqAccordion items={guide.faqs} />
                  </div>
                </section>
              </div>
            </div>
          </div>
        </article>
        <ClosingCta />
      </main>
      <LandingFooter />
    </div>
  );
}
