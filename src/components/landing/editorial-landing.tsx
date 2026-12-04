import Link from "next/link";
import Image from "next/image";
import { buttonVariants } from "@/components/ui/button-variants";
import { SupportStory } from "./support-story";
import { getAllIntegrations } from "@/features/integrations/registry";
import { cn } from "@/lib/utils";

const heading = "font-display text-4xl leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl";
const container = "mx-auto w-full max-w-[1120px] px-6 sm:px-10";
const faqs = [
  [
    "What does Cogni answer from?",
    "Your knowledge base. Add website pages, documents, or written answers, then test the agent against the questions your customers actually ask.",
  ],
  [
    "Can a customer still talk to a person?",
    "Yes. Customers can ask for a teammate. Your team receives the conversation in the shared inbox, with the message history intact. AI pauses while a teammate takes over.",
  ],
  [
    "Can I make the widget feel like my product?",
    "Yes. Customize its appearance, greeting, suggested questions, and behavior. Preview your changes, then publish the version you want customers to use.",
  ],
  [
    "How do connections work?",
    "Connect featured providers for reviewed agent actions, or browse 2,000+ apps in the Composio catalog. Each connection has its own credentials, permissions, and setup requirements. A catalog connection stays separate from agent actions until Cogni reviews them.",
  ],
  [
    "Will changes go live as soon as I edit them?",
    "Agent edits save as a draft. Test and preview that draft before publishing. An installed widget keeps using the published version until you publish changes.",
  ],
] as const;

export function EditorialLanding() {
  return (
    <>
      <section className={cn(container, "pb-20 pt-20 text-center sm:pb-28 sm:pt-28")}>
        <div className="hero-enter">
          <p className="mb-6 text-sm text-muted-foreground">
            AI customer support for small SaaS teams
          </p>
          <h1 className="mx-auto max-w-[920px] text-balance font-display text-[2.6rem] leading-[1.02] tracking-tight sm:text-6xl lg:text-[76px]">
            A support agent
            <br className="hidden sm:block" /> <em>your team can trust.</em>
          </h1>
          <p className="mx-auto mt-7 max-w-[640px] text-pretty text-base leading-7 text-muted-foreground sm:text-lg">
            Train Cogni on approved knowledge, test the questions that matter, publish it to your
            site, and take over with the full conversation in one shared inbox.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/sign-in" className={cn(buttonVariants({ size: "lg" }), "px-7")}>
              Build your agent <span aria-hidden="true">↗</span>
            </Link>
            <a
              href="#how-it-works"
              className={cn(buttonVariants({ variant: "outline", size: "lg" }), "bg-card px-7")}
            >
              See the workflow
            </a>
          </div>
          <figure className="relative mx-auto mt-14 max-w-[1040px] sm:mt-20">
            <div className="image-outline overflow-hidden rounded-2xl bg-[#171716]">
              <Image
                src="/assets/product/agent-test-grounded-answer.png"
                alt="Cogni Agent Test showing the Atlas Guide answering a trial question from the retrieved Atlas support handbook"
                width={1800}
                height={1125}
                sizes="(max-width: 1120px) calc(100vw - 48px), 1000px"
                priority
                className="h-[430px] w-full object-cover object-[78%_center] sm:h-auto sm:object-contain"
              />
            </div>
          </figure>
        </div>
      </section>

      <section
        id="features"
        className="scroll-mt-24 border-y border-border bg-cream py-20 sm:py-28"
      >
        <div className={cn(container, "grid items-center gap-12 lg:grid-cols-2 lg:gap-20")}>
          <div>
            <h2 className={heading}>
              Your knowledge.
              <br />
              <em>Its starting point.</em>
            </h2>
            <p className="mt-6 max-w-md text-base leading-7 text-muted-foreground">
              Bring in the pages, documents, and answers your team already relies on. Give your
              agent useful context before it meets a customer.
            </p>
            <ul className="mt-7 space-y-3 text-sm">
              <li>↗ Import website pages and documents</li>
              <li>↗ Review source status and readiness</li>
              <li>↗ Test real questions before publishing</li>
            </ul>
          </div>
          <div className="rounded-2xl bg-[#282624] p-6 text-[#f8f6f0] sm:p-9">
            <div className="mb-6 flex items-center justify-between">
              <span className="text-sm font-medium">Knowledge base</span>
            </div>
            {[
              ["Exporting your workspace", "Website page"],
              ["Getting started with Atlas", "Document"],
              ["Can I invite my team?", "Written answer"],
            ].map(([name, type]) => (
              <div
                key={name}
                className="flex items-center justify-between gap-4 border-t border-white/15 py-5"
              >
                <div>
                  <p className="text-sm">{name}</p>
                  <p className="mt-1.5 text-xs text-white/60">{type}</p>
                </div>
                <span className="text-xs font-medium text-[#b9dfc8]">Ready</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        className={cn(
          container,
          "grid items-center gap-12 py-20 sm:py-28 lg:grid-cols-2 lg:gap-20",
        )}
      >
        <SupportStory compact />
        <div>
          <h2 className={heading}>
            AI when it helps.
            <br />
            <em>You when it matters.</em>
          </h2>
          <p className="mt-6 max-w-md text-base leading-7 text-muted-foreground">
            Some questions need a human. Pick up right where the agent left off, with the
            conversation, customer details, and source context in one place.
          </p>
          <div className="mt-8 border-t border-border pt-6">
            <p className="text-sm font-medium">A quieter inbox. A clearer next step.</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Assign conversations, leave internal notes, use saved replies, and build views that
              match your team’s workflow.
            </p>
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        className="scroll-mt-24 border-y border-border bg-cream py-20 sm:py-28"
      >
        <div className={container}>
          <div className="max-w-xl">
            <h2 className={heading}>
              Make it yours.
              <br />
              <em>Then make it live.</em>
            </h2>
          </div>
          <ol className="mt-12 grid gap-8 sm:grid-cols-3 sm:gap-10">
            {[
              [
                "01",
                "Build its knowledge",
                "Add sources, set instructions, and decide when your agent should bring in a teammate.",
              ],
              [
                "02",
                "Put it to the test",
                "Try customer questions, review answers and sources, and refine the draft.",
              ],
              [
                "03",
                "Publish with confidence",
                "Customize the widget, authorize your domains, and install it on your site.",
              ],
            ].map(([number, title, copy]) => (
              <li key={number} className="border-t border-input pt-5">
                <span className="text-xs text-muted-foreground tabular-nums">{number}</span>
                <h3 className="mb-3 mt-6 text-lg font-medium">{title}</h3>
                <p className="text-sm leading-6 text-muted-foreground">{copy}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section
        id="integrations"
        className={cn(
          container,
          "scroll-mt-24 grid gap-12 py-20 sm:py-28 lg:grid-cols-[1fr_1fr] lg:items-center lg:gap-20",
        )}
      >
        <div>
          <h2 className={heading}>
            Works alongside
            <br />
            <em>your everyday tools.</em>
          </h2>
          <p className="mt-6 text-base leading-7 text-muted-foreground">
            Connect featured providers for reviewed agent actions and team workflows. Or browse
            2,000+ apps in the Composio catalog and set up each connection with the permissions it
            needs. Unreviewed tools never reach a customer.
          </p>
          <Link
            href="/docs/integrations-channels"
            className="mt-7 inline-flex items-center gap-2 text-sm font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
          >
            How integrations work <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {getAllIntegrations()
            .filter((item) => !item.isComingSoon)
            .map((item) => (
              <div
                key={item.slug}
                className="flex items-center gap-3 rounded-lg bg-muted/40 px-4 py-3.5"
              >
                <Image
                  src={item.icon}
                  alt=""
                  width={28}
                  height={28}
                  className="size-7 object-contain"
                  unoptimized
                />
                <span className="text-sm font-medium">{item.name}</span>
              </div>
            ))}
          <Link
            href="/docs/integrations-channels"
            className="flex items-center gap-3 rounded-lg border border-dashed border-input px-4 py-3.5 transition-colors hover:bg-muted/40"
          >
            <span
              aria-hidden="true"
              className="flex size-7 shrink-0 items-center justify-center text-base text-muted-foreground"
            >
              +
            </span>
            <span className="text-sm font-medium">2,000+ more apps</span>
          </Link>
        </div>
      </section>

      <section id="faq" className="scroll-mt-24 border-t border-border py-20 sm:py-28">
        <div className={cn(container, "grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-20")}>
          <h2 className={heading}>
            A few things
            <br />
            <em>you might ask.</em>
          </h2>
          <div>
            {faqs.map(([question, answer]) => (
              <details key={question} className="group border-b border-border py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-5 text-base font-medium [&::-webkit-details-marker]:hidden">
                  {question}
                  <span aria-hidden="true" className="text-lg font-normal group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-4 pr-6 text-sm leading-7 text-muted-foreground">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-cream px-6 py-20 text-center sm:py-28">
        <h2 className={heading}>
          Less friction.
          <br />
          <em>More conversation.</em>
        </h2>
        <p className="mx-auto mt-6 max-w-md text-base leading-7 text-muted-foreground">
          Give your customers a helpful first answer.
          <br />
          Give your team the context to take it from there.
        </p>
        <Link href="/sign-in" className={cn(buttonVariants({ size: "lg" }), "mt-8 px-7")}>
          Get started <span aria-hidden="true">↗</span>
        </Link>
      </section>
    </>
  );
}
