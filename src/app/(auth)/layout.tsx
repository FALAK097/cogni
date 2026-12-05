import Link from "next/link";

import { InboxThreadVisual, ProductFrame } from "@/components/landing/product-visuals";
import { ThemeLogo } from "@/components/theme-logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="light grid min-h-svh bg-background text-foreground lg:grid-cols-2">
      <div className="flex min-h-svh flex-col gap-8 px-6 py-8 sm:px-10 lg:px-16">
        <Link href="/" className="w-fit" aria-label="Cogni home">
          <ThemeLogo showWordmark />
        </Link>
        <div className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-[380px]">{children}</div>
        </div>
      </div>
      <div className="hidden flex-col justify-center gap-10 bg-brand-tint p-12 lg:flex">
        <h2 className="max-w-md font-display text-[clamp(2rem,3.1vw,2.6rem)] leading-[1.1] font-[520] tracking-[-0.045em] text-balance">
          A helpful answer. A human connection.
        </h2>
        <ProductFrame tone="sky" className="aspect-[1.1] max-w-xl">
          <InboxThreadVisual />
        </ProductFrame>
      </div>
    </main>
  );
}
