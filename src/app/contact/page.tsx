import { buttonVariants } from "@/components/ui/button-variants";
import { MarketingShell } from "@/components/marketing/marketing-shell";
import { cn } from "@/lib/utils";

export const metadata = {
  title: "Contact",
  description: "Contact the cogni team.",
};

export default function ContactPage() {
  return (
    <MarketingShell>
      <section className="mx-auto max-w-2xl px-5 py-20 md:py-28">
        <h1 className="font-display text-4xl font-[520] tracking-[-0.045em] text-foreground sm:text-5xl">
          Contact us
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          Questions about the product, billing, or a workspace? Email the team and we will get back
          to you.
        </p>
        <a href="mailto:hi@falakgala.dev" className={cn(buttonVariants({ size: "lg" }), "mt-8")}>
          hi@falakgala.dev
        </a>
      </section>
    </MarketingShell>
  );
}
