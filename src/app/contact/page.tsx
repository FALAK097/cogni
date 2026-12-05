import { buttonVariants } from "@/components/ui/button-variants";
import Link from "next/link";
import { MarketingShell } from "@/components/marketing/marketing-shell";
import { cn } from "@/lib/utils";

export const metadata = {
  title: "Contact",
  description: "Contact the Cogni team about your product, workspace, or support question.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <MarketingShell>
      <section className="mx-auto grid w-full max-w-[1120px] gap-12 px-5 py-12 sm:px-6 sm:py-16 md:grid-cols-[1.1fr_0.9fr] md:items-center md:gap-20 md:py-24">
        <div>
          <p className="mb-4 text-xs font-bold tracking-[0.14em] text-brand uppercase">
            Cogni / Contact
          </p>
          <h1 className="font-display text-[clamp(2.8rem,6vw,4.8rem)] leading-[1.02] font-[520] tracking-[-0.05em] text-foreground text-balance">
            Let’s work through it together.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground">
            Reach out about your workspace, product questions, or an issue your team is working
            through. A useful note includes what you were trying to do and what happened instead.
          </p>
          <a href="mailto:hi@falakgala.dev" className={cn(buttonVariants({ size: "lg" }), "mt-8")}>
            Email the Cogni team
          </a>
          <p className="mt-3 text-sm text-muted-foreground">hi@falakgala.dev</p>
        </div>
        <aside className="rounded-3xl bg-brand-tint/55 p-7 sm:p-9">
          <p className="text-xs font-bold tracking-[0.14em] text-brand uppercase">
            Need a quick answer?
          </p>
          <h2 className="mt-3 font-display text-2xl font-[520] tracking-[-0.035em]">
            Browse the product guides.
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Setup steps and workflow guides cover knowledge, publishing, the inbox, integrations,
            and more.
          </p>
          <Link
            href="/support"
            className="mt-6 inline-flex text-sm font-medium text-brand underline-offset-4 hover:underline"
          >
            Visit support{" "}
            <span className="ml-1" aria-hidden="true">
              ↗
            </span>
          </Link>
          <Link
            href="/docs"
            className="mt-3 block text-sm text-foreground/80 underline-offset-4 hover:text-brand hover:underline"
          >
            Open documentation
          </Link>
        </aside>
      </section>
    </MarketingShell>
  );
}
