"use client";

import { ArrowUpRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import { useState } from "react";

import { Menu } from "@/components/icons";
import { ThemeLogo } from "@/components/theme-logo";
import { buttonVariants } from "@/components/ui/button-variants";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { label: "Features", href: "/#features" },
  { label: "Integrations", href: "/#integrations" },
  { label: "FAQ", href: "/#faq" },
  { label: "Docs", href: "/docs" },
  { label: "Support", href: "/support" },
] as const;

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm">
      <nav
        className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between gap-6 px-5 sm:px-6"
        aria-label="Main navigation"
      >
        <Link href="/" aria-label="Cogni home">
          <ThemeLogo showWordmark />
        </Link>

        <div className="hidden items-center gap-7 md:flex">
          {NAV_LINKS.map(({ label, href }) => (
            <Link
              key={label}
              href={href}
              className="inline-flex items-center gap-1 text-[13px] text-muted-foreground transition-colors duration-150 hover:text-foreground"
            >
              {label}
              {label === "Docs" ? (
                <HugeiconsIcon icon={ArrowUpRight01Icon} size={13} aria-hidden="true" />
              ) : null}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <Link
            href="/sign-in"
            className={cn(buttonVariants({ size: "sm" }), "h-9 gap-1.5 px-4 text-[13px]")}
          >
            Get started
            <HugeiconsIcon icon={ArrowUpRight01Icon} size={14} aria-hidden="true" />
          </Link>

          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              className="inline-flex size-11 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted md:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-[min(100vw-2rem,320px)] px-0"
              title="Navigation"
            >
              <SheetHeader className="px-5 pb-4">
                <SheetTitle className="flex items-center text-left">
                  <ThemeLogo showWordmark />
                </SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-1 px-3 py-2">
                {NAV_LINKS.map(({ label, href }) => (
                  <Link
                    key={label}
                    href={href}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl px-4 py-3 text-base text-foreground transition-colors hover:bg-muted"
                  >
                    {label}
                  </Link>
                ))}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </header>
  );
}
