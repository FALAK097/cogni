import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { ArrowRight, ChevronRight, Menu, X } from "@/components/icons";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

const LANDING_NAV_LINKS = [
  { href: "/#spark", label: "Spark" },
  { href: "/#inbox", label: "Inbox" },
  { href: "/#knowledge", label: "Knowledge" },
  { href: "/#integrations", label: "Integrations" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/guides/self-hosting-cogni", label: "Self-host" },
] as const;

const SUBPAGE_NAV_LINKS = [
  { href: "/features", label: "Features" },
  { href: "/use-cases", label: "Use cases" },
  { href: "/guides", label: "Guides" },
  { href: "/compare", label: "Compare" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/guides/self-hosting-cogni", label: "Self-host" },
] as const;

export function MarketingLogo({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      aria-label={`${BRAND.name} home`}
      className={cn(
        "inline-flex min-h-11 items-center gap-2.5 rounded-lg pr-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        className,
      )}
    >
      <CogniMascot size={40} mood="idle" />
      <span className="text-xl font-semibold tracking-tight">{BRAND.name}</span>
    </Link>
  );
}

export function MarketingHeader({ variant = "landing" }: { variant?: "landing" | "subpage" }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const links = variant === "landing" ? LANDING_NAV_LINKS : SUBPAGE_NAV_LINKS;

  useEffect(() => {
    if (!menuOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }

    const media = window.matchMedia("(min-width: 1024px)");
    function handleResize(event: MediaQueryListEvent) {
      if (event.matches) setMenuOpen(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    media.addEventListener("change", handleResize);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      media.removeEventListener("change", handleResize);
    };
  }, [menuOpen]);

  return (
    <>
      <div className="bg-primary text-primary-foreground">
        <a
          href="/mcp"
          className="mx-auto flex min-h-10 max-w-[1200px] items-center justify-center px-4 py-2 text-center text-[13px] leading-snug transition-opacity duration-150 ease-out hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-foreground/80 sm:px-6 sm:text-sm lg:px-8"
        >
          <span>New: Cogni now speaks MCP — your AI agent can run your support desk.</span>
          <span className="ml-2.5 hidden items-center gap-1 font-medium underline decoration-primary-foreground/60 underline-offset-[3px] transition-[text-decoration-color] duration-150 ease-out hover:decoration-primary-foreground sm:inline-flex">
            See how it works
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </span>
        </a>
      </div>
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <MarketingLogo />

          <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-[background-color,color] duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/sign-in"
              className="hidden min-h-10 items-center rounded-lg px-3.5 text-sm font-medium text-foreground transition-[background-color,color] duration-150 ease-out hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 lg:inline-flex"
            >
              Sign in
            </Link>
            <Link
              to="/sign-in"
              className="group hidden min-h-10 items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 lg:inline-flex"
            >
              Get started
              <ArrowRight className="size-3.5 transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
            </Link>
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMenuOpen((open) => !open)}
              className="inline-flex size-11 cursor-pointer items-center justify-center rounded-xl bg-muted/70 text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-muted active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 lg:hidden"
            >
              {menuOpen ? (
                <X className="size-5" aria-hidden="true" />
              ) : (
                <Menu className="size-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {menuOpen ? (
          <div id="mobile-menu" className="bg-background px-4 pt-2 pb-5 lg:hidden">
            <div className="mx-auto max-w-[1200px]">
              <nav aria-label="Mobile" className="flex flex-col gap-1">
                {links.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-[50px] items-center justify-between rounded-xl px-3 text-base font-medium text-foreground transition-[background-color,color] duration-150 ease-out hover:bg-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  >
                    <span>{link.label}</span>
                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                  </a>
                ))}
              </nav>
              <div className="mt-4 grid gap-2.5">
                <Link
                  to="/sign-in"
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-muted text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                >
                  Sign in
                </Link>
                <Link
                  to="/sign-in"
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex h-12 w-full items-center justify-center gap-1.5 rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                >
                  Get started
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        ) : null}
      </header>
    </>
  );
}
