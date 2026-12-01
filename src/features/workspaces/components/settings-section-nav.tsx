"use client";

import Link from "next/link";

import { APP_ROUTES } from "@/features/navigation/app-routes";
import { cn } from "@/lib/utils";

export const SETTINGS_SECTIONS = [
  { key: "workspace", label: "Workspace" },
  { key: "team", label: "Team" },
  { key: "integrations", label: "Integrations" },
  { key: "booking", label: "Booking" },
  { key: "profile", label: "Profile" },
] as const;

export type SettingsSectionKey = (typeof SETTINGS_SECTIONS)[number]["key"];

export function isSettingsSectionKey(value: string | undefined): value is SettingsSectionKey {
  return SETTINGS_SECTIONS.some((section) => section.key === value);
}

export function SettingsSectionNav({ activeSection }: { activeSection: SettingsSectionKey }) {
  return (
    <nav aria-label="Settings sections" className="w-full shrink-0 lg:w-52">
      <div className="flex gap-1 overflow-x-auto border-b border-border pb-2 lg:hidden">
        {SETTINGS_SECTIONS.map((section) => {
          const isActive = section.key === activeSection;
          return (
            <Link
              key={section.key}
              href={`${APP_ROUTES.settings}?section=${section.key}`}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "shrink-0 rounded-md px-3 py-1.5 text-sm transition-colors",
                isActive
                  ? "bg-muted font-medium text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {section.label}
            </Link>
          );
        })}
      </div>

      <div className="hidden lg:sticky lg:top-8 lg:flex lg:flex-col lg:gap-0.5">
        {SETTINGS_SECTIONS.map((section) => {
          const isActive = section.key === activeSection;
          return (
            <Link
              key={section.key}
              href={`${APP_ROUTES.settings}?section=${section.key}`}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-2 text-sm transition-colors",
                isActive
                  ? "bg-muted font-medium text-foreground"
                  : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
              )}
            >
              {section.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
