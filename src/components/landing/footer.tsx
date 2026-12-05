import Link from "next/link";

import { ThemeLogo } from "@/components/theme-logo";

const COPYRIGHT_YEAR = new Date().getUTCFullYear();

const FOOTER_LINKS = [
  { label: "Features", href: "/#features" },
  { label: "Integrations", href: "/#integrations" },
  { label: "FAQ", href: "/#faq" },
  { label: "Docs", href: "/docs" },
  { label: "Contact", href: "/contact" },
  { label: "Privacy", href: "/privacy-policy" },
  { label: "Terms", href: "/terms" },
] as const;

export function Footer() {
  return (
    <footer className="bg-background pt-8 pb-10">
      <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-10 px-5 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div>
          <Link href="/" aria-label="Cogni home">
            <ThemeLogo showWordmark />
          </Link>
          <p className="mt-5 text-[13px] text-muted-foreground">&copy; {COPYRIGHT_YEAR} cogni</p>
        </div>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-8 gap-y-3 md:max-w-lg">
          {FOOTER_LINKS.map(({ label, href }) => (
            <Link
              key={label}
              href={href}
              className="text-[13px] text-foreground transition-colors duration-150 hover:text-brand"
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
