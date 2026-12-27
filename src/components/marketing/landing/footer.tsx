import { Link } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { BRAND } from "@/lib/brand";

const FOOTER_LINKS = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#problem", label: "The problem" },
  { href: "#trades", label: "Trades" },
  { href: "#agency", label: "Agency" },
  { href: "#faq", label: "FAQ" },
  { href: "#contact", label: "Contact" },
] as const;

export function LandingFooter() {
  return (
    <footer className="bg-background px-4 pt-6 pb-10 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2.5">
          <CogniMascot size={26} mood="idle" trackCursor={false} />
          <span className="font-display text-lg font-semibold tracking-[-0.02em] text-foreground">
            {BRAND.name}
          </span>
          <span className="ml-2 text-sm text-muted-foreground">© 2026</span>
        </div>

        <nav
          aria-label="Footer"
          className="flex flex-wrap items-center gap-x-6 gap-y-0 text-sm text-muted-foreground"
        >
          {FOOTER_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="inline-flex min-h-11 items-center rounded-full px-2 transition-[color] duration-150 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {link.label}
            </a>
          ))}
          <Link
            to="/privacy-policy"
            className="inline-flex min-h-11 items-center rounded-full px-2 transition-[color] duration-150 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Privacy Policy
          </Link>
          <Link
            to="/terms"
            className="inline-flex min-h-11 items-center rounded-full px-2 transition-[color] duration-150 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Terms
          </Link>
        </nav>
      </div>
    </footer>
  );
}
