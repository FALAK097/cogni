import Link from "next/link";

import { ThemeLogo } from "@/components/theme-logo";

const COPYRIGHT_YEAR = new Date().getUTCFullYear();

const FOOTER_GROUPS = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "/#features" },
      { label: "Integrations", href: "/#integrations" },
      { label: "FAQ", href: "/#faq" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Documentation", href: "/docs" },
      { label: "Support", href: "/support" },
      { label: "Contact", href: "/contact" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy policy", href: "/privacy-policy" },
      { label: "Terms of service", href: "/terms" },
    ],
  },
] as const;

export function Footer() {
  return (
    <footer className="border-t border-border/70 bg-background">
      <div className="mx-auto grid w-full max-w-[1120px] gap-12 px-5 py-14 sm:px-6 md:grid-cols-[1.2fr_2fr] md:py-16">
        <div className="max-w-xs">
          <Link href="/" aria-label="Cogni home">
            <ThemeLogo showWordmark />
          </Link>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            Grounded AI support, with a clear path to your team when a person is needed.
          </p>
          <p className="mt-7 text-xs text-muted-foreground">&copy; {COPYRIGHT_YEAR} Cogni</p>
        </div>
        <nav
          aria-label="Footer navigation"
          className="grid grid-cols-2 gap-x-8 gap-y-9 sm:grid-cols-3"
        >
          {FOOTER_GROUPS.map(({ title, links }) => (
            <div key={title}>
              <h2 className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                {title}
              </h2>
              <ul className="mt-4 space-y-3">
                {links.map(({ label, href }) => (
                  <li key={label}>
                    <Link
                      href={href}
                      className="text-sm text-foreground/80 transition-colors duration-150 hover:text-brand"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    </footer>
  );
}
