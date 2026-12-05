import {
  ArrowDown01Icon,
  ArrowUpRight01Icon,
  BarChartIcon,
  Calendar01Icon,
  Globe02Icon,
  UserGroupIcon,
  UserAdd01Icon,
  WorkHistoryIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Image from "next/image";
import Link from "next/link";

import {
  InboxThreadVisual,
  KnowledgeVisual,
  ProductFrame,
  PublishVisual,
  QueueVisual,
  TestVisual,
} from "@/components/landing/product-visuals";
import { buttonVariants } from "@/components/ui/button-variants";
import { getAllIntegrations } from "@/features/integrations/registry";
import { cn } from "@/lib/utils";

const container = "mx-auto w-full max-w-[1120px] px-5 sm:px-6";
const section = "scroll-mt-20 py-20 sm:py-28";
const eyebrow = "mb-4 text-xs font-bold tracking-[0.14em] text-brand uppercase";
const h2 =
  "font-display text-[clamp(2.15rem,3.7vw,3.05rem)] leading-[1.1] font-[520] tracking-[-0.045em] text-balance";
const textLink =
  "inline-flex min-h-10 items-center gap-1.5 text-[0.97rem] font-medium text-brand hover:underline underline-offset-4";

const steps = [
  {
    number: "01",
    title: "Teach it your knowledge",
    copy: "Import the pages, documents, and answers your team already trusts.",
    href: "/docs/knowledge-sources",
    link: "Knowledge sources",
    visual: <KnowledgeVisual />,
    tone: "mist",
  },
  {
    number: "02",
    title: "Test it before customers do",
    copy: "Ask real questions, check the source behind every answer, and refine the draft.",
    href: "/docs/agent-testing",
    link: "Testing your agent",
    visual: <TestVisual />,
    tone: "sky",
  },
  {
    number: "03",
    title: "Publish it to your site",
    copy: "Match the widget to your brand, then add one line of code to your site.",
    href: "/docs/widget-installation",
    link: "Install the widget",
    visual: <PublishVisual />,
    tone: "stone",
  },
  {
    number: "04",
    title: "Take over when it matters",
    copy: "Customers can ask for a person. Your team picks up the full conversation from a shared inbox.",
    href: "/docs/inbox-conversations",
    link: "Inbox and conversations",
    visual: <QueueVisual />,
    tone: "mist",
  },
] as const;

const details = [
  {
    icon: WorkHistoryIcon,
    title: "Draft, then publish",
    copy: "Your live widget changes only when you publish.",
  },
  {
    icon: Globe02Icon,
    title: "Domain control",
    copy: "Run the widget only on the sites you authorize.",
  },
  {
    icon: UserAdd01Icon,
    title: "Lead capture",
    copy: "Collect contact details when a visitor is ready to talk.",
  },
  {
    icon: Calendar01Icon,
    title: "Booking",
    copy: "Let customers book time without leaving the chat.",
  },
  {
    icon: BarChartIcon,
    title: "Insights",
    copy: "Follow volume, response times, and customer feedback.",
  },
  {
    icon: UserGroupIcon,
    title: "Team roles",
    copy: "Give each teammate the permissions they need.",
  },
] as const;

const faqs = [
  [
    "What does Cogni answer from?",
    "Your knowledge base. Add website pages, documents, or written answers, then test the agent against the questions your customers actually ask.",
  ],
  [
    "Can a customer still talk to a person?",
    "Yes. Customers can ask for a teammate. Your team receives the conversation in the shared inbox with its history intact, and the AI pauses while a teammate takes over.",
  ],
  [
    "Can I make the widget feel like my product?",
    "Yes. Customize its appearance, greeting, suggested questions, and behavior, then preview and publish the version you want.",
  ],
  [
    "How do connections work?",
    "Connect a featured provider for reviewed agent actions, or browse the Composio app catalog. Available apps and supported actions can vary. Only actions reviewed for Cogni are available to your agent.",
  ],
  [
    "Will changes go live as soon as I edit them?",
    "No. Edits save as a draft. An installed widget keeps using the published version until you publish.",
  ],
] as const;

function ArrowIcon({ size = 16 }: { size?: number }) {
  return <HugeiconsIcon icon={ArrowUpRight01Icon} size={size} aria-hidden="true" />;
}

function Hero() {
  return (
    <section className={cn(container, "pt-16 sm:pt-24")} aria-labelledby="hero-title">
      <h1
        id="hero-title"
        className="max-w-[1000px] font-display text-[clamp(2.6rem,5.2vw,4.35rem)] leading-[1.02] font-[520] tracking-[-0.054em] text-balance"
      >
        A support agent your team can trust.
      </h1>
      <p className="mt-6 max-w-[610px] text-[clamp(1.06rem,1.6vw,1.24rem)] leading-[1.52] text-muted-foreground">
        Train Cogni on approved knowledge, test it, publish it to your site, and take over from one
        shared inbox.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/sign-in"
          className={cn(buttonVariants({ size: "lg" }), "h-12 gap-2.5 px-7 text-[0.95rem]")}
        >
          Get started <ArrowIcon />
        </Link>
        <a
          href="#features"
          className={cn(
            buttonVariants({ variant: "secondary", size: "lg" }),
            "h-12 px-7 text-[0.95rem]",
          )}
        >
          How it works
        </a>
      </div>
      <ProductFrame tone="sky" className="mt-14 aspect-[1.1] sm:mt-20 sm:aspect-[1.72]">
        <InboxThreadVisual />
      </ProductFrame>
    </section>
  );
}

function Steps() {
  return (
    <section id="features" className={cn(container, section)} aria-labelledby="features-title">
      <p className={eyebrow}>How it works</p>
      <h2 id="features-title" className={cn(h2, "max-w-[900px]")}>
        From your knowledge to a live conversation.
      </h2>
      <ol className="mt-16 grid gap-20 sm:mt-24 sm:gap-28">
        {steps.map((step, index) => (
          <li key={step.number} className="grid items-center gap-8 md:grid-cols-2 md:gap-16">
            <div className={cn(index % 2 === 1 && "md:order-2")}>
              <span className="font-display text-[clamp(1.7rem,2.4vw,2.2rem)] leading-none tracking-[-0.045em] text-muted-foreground/70">
                {step.number}
              </span>
              <h3 className="mt-4 font-display text-[clamp(1.6rem,2.45vw,2.15rem)] leading-[1.14] font-[520] tracking-[-0.04em]">
                {step.title}
              </h3>
              <p className="mt-4 max-w-[44ch] text-[1.03rem] leading-[1.55] text-muted-foreground">
                {step.copy}
              </p>
              <Link href={step.href} className={cn(textLink, "mt-3")}>
                {step.link} <ArrowIcon />
              </Link>
            </div>
            <ProductFrame tone={step.tone} className={cn(index % 2 === 1 && "md:order-1")}>
              {step.visual}
            </ProductFrame>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Details() {
  return (
    <section className={cn(container, section, "pt-4 sm:pt-4")} aria-labelledby="details-title">
      <p className={eyebrow}>The details</p>
      <h2 id="details-title" className={cn(h2, "max-w-[900px]")}>
        Built for the work after the first answer.
      </h2>
      <ul className="mt-14 grid gap-x-9 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {details.map(({ icon, title, copy }) => (
          <li key={title} className="grid grid-cols-[22px_1fr] gap-x-3">
            <HugeiconsIcon
              icon={icon}
              size={22}
              strokeWidth={1.6}
              className="mt-px text-brand"
              aria-hidden="true"
            />
            <div>
              <h3 className="font-display text-[1.18rem] leading-tight font-semibold tracking-[-0.025em]">
                {title}
              </h3>
              <p className="mt-2 text-[0.95rem] leading-[1.55] text-muted-foreground">{copy}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Integrations() {
  const integrations = getAllIntegrations().filter((item) => !item.isComingSoon);

  return (
    <section
      id="integrations"
      className={cn(container, section, "grid gap-12 lg:grid-cols-2 lg:gap-24")}
      aria-labelledby="integrations-title"
    >
      <div>
        <p className={eyebrow}>Integrations</p>
        <h2 id="integrations-title" className={h2}>
          Works with the tools you already use.
        </h2>
        <Link href="/docs/integrations-channels" className={cn(textLink, "mt-6")}>
          How integrations work <ArrowIcon />
        </Link>
      </div>
      <ul className="grid grid-cols-2 content-start gap-x-6 gap-y-7">
        {integrations.map((item) => (
          <li key={item.slug} className="flex items-center gap-3">
            <Image
              src={item.icon}
              alt=""
              width={28}
              height={28}
              className="size-7 shrink-0 object-contain"
              unoptimized
            />
            <span className="text-[0.95rem] font-medium">{item.name}</span>
          </li>
        ))}
        <li className="flex items-center text-[0.95rem] text-muted-foreground">
          Browse the app catalog
        </li>
      </ul>
    </section>
  );
}

function Faq() {
  return (
    <section id="faq" className={cn(container, section)} aria-labelledby="faq-title">
      <p className={eyebrow}>FAQs</p>
      <h2 id="faq-title" className={h2}>
        Good questions, answered.
      </h2>
      <div className="mt-12 max-w-[820px]">
        {faqs.map(([question, answer]) => (
          <details key={question} className="group py-1">
            <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 font-display text-[1.2rem] tracking-[-0.025em] [&::-webkit-details-marker]:hidden">
              {question}
              <HugeiconsIcon
                icon={ArrowDown01Icon}
                size={20}
                aria-hidden="true"
                className="shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
              />
            </summary>
            <p className="max-w-[62ch] pb-5 text-[1rem] leading-[1.6] text-muted-foreground">
              {answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className={cn(container, "pb-16 sm:pb-24")} aria-labelledby="cta-title">
      <div className="rounded-xl bg-brand-tint px-6 py-16 sm:px-14 sm:py-24">
        <h2
          id="cta-title"
          className="max-w-[760px] font-display text-[clamp(2.2rem,4.1vw,3.5rem)] leading-[1.1] font-[520] tracking-[-0.048em] text-balance"
        >
          Less friction. More conversation.
        </h2>
        <Link
          href="/sign-in"
          className={cn(buttonVariants({ size: "lg" }), "mt-9 h-12 gap-2.5 px-7 text-[0.95rem]")}
        >
          Get started <ArrowIcon />
        </Link>
      </div>
    </section>
  );
}

export function LandingSections() {
  return (
    <>
      <Hero />
      <Steps />
      <Details />
      <Integrations />
      <Faq />
      <FinalCta />
    </>
  );
}
