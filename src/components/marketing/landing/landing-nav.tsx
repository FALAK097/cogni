import { useState } from "react";
import { Link } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { Menu, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { BRAND } from "@/lib/brand";

const NAV_LINKS = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#problem", label: "The problem" },
  { href: "#agency", label: "Agency" },
  { href: "#faq", label: "FAQ" },
  { href: "#contact", label: "Contact" },
] as const;

export function LandingNav({ onRequestDemo }: { onRequestDemo: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-background">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2.5 rounded-full text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <CogniMascot size={30} mood="happy" trackCursor={false} />
          <span className="font-display text-xl font-semibold tracking-[-0.02em]">
            {BRAND.name}
          </span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-muted-foreground transition-[color,background-color] duration-150 ease-out hover:bg-surface-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <Link
            to="/sign-in"
            className="hidden min-h-11 items-center rounded-full px-4 text-sm font-medium text-foreground transition-[color,background-color] duration-150 ease-out hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:inline-flex"
          >
            Sign in
          </Link>
          <Button type="button" onClick={onRequestDemo} className="hidden h-11 px-5 sm:inline-flex">
            Request a walkthrough
          </Button>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={menuOpen}
            className="inline-flex size-11 items-center justify-center rounded-full bg-surface-subtle text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-surface-rail active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none motion-reduce:active:scale-100 lg:hidden"
          >
            <Menu size={20} />
          </button>
        </div>
      </div>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="w-[min(21rem,88vw)] border-0 bg-background p-0 shadow-none"
        >
          <div className="flex items-center justify-between gap-3 px-5 pt-5">
            <SheetTitle className="font-display text-lg font-semibold tracking-[-0.02em] text-foreground">
              Menu
            </SheetTitle>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu"
              className="inline-flex size-11 items-center justify-center rounded-full bg-surface-subtle text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-surface-rail active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none motion-reduce:active:scale-100"
            >
              <X size={20} />
            </button>
          </div>

          <nav aria-label="Mobile" className="mt-4 flex flex-col gap-1 px-3">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="inline-flex min-h-12 items-center rounded-2xl px-4 text-base font-medium text-foreground transition-[background-color,color] duration-150 ease-out hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="mt-auto flex flex-col gap-2 px-4 pt-6 pb-6">
            <Button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onRequestDemo();
              }}
              className="h-12 w-full text-base"
            >
              Request a walkthrough
            </Button>
            <Link
              to="/sign-in"
              onClick={() => setMenuOpen(false)}
              className="inline-flex h-12 items-center justify-center rounded-full bg-surface-subtle px-5 text-base font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-surface-rail active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none motion-reduce:active:scale-100"
            >
              Sign in
            </Link>
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}
