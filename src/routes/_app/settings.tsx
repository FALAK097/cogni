import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import {
  Code,
  CreditCard,
  MessageSquare,
  User,
  UserCog,
  Users,
  Zap,
  type Hugeicon,
} from "@/components/icons";
import { AutomationSettingsSection } from "@/features/automations/components/automation-settings-section";
import { MacroSettingsSection } from "@/features/inbox/components/macro-settings-section";
import { McpSettingsSection } from "@/features/mcp/components/mcp-settings-section";
import { AccountSection } from "@/features/settings/components/account-section";
import { BillingSection } from "@/features/settings/components/billing-section";
import { TeamSection } from "@/features/settings/components/team-section";
import { WorkspaceProfileSection } from "@/features/settings/components/workspace-profile-section";
import { getWorkspaceSettings } from "@/features/settings/server-fn";
import { cn } from "@/lib/utils";

type SettingsSectionId =
  | "profile"
  | "billing"
  | "members"
  | "macros"
  | "automations"
  | "mcp"
  | "account";

type SettingsSearch = {
  tab?: SettingsSectionId;
  plan?: string;
  interval?: string;
};

const VALID_TABS = new Set<SettingsSectionId>([
  "profile",
  "billing",
  "members",
  "macros",
  "automations",
  "mcp",
  "account",
]);

export const Route = createFileRoute("/_app/settings")({
  validateSearch: (search: Record<string, unknown>): SettingsSearch => {
    const rawTab = typeof search.tab === "string" ? search.tab : undefined;
    const tab =
      rawTab && VALID_TABS.has(rawTab as SettingsSectionId)
        ? (rawTab as SettingsSectionId)
        : undefined;
    const plan = typeof search.plan === "string" ? search.plan : undefined;
    const interval = typeof search.interval === "string" ? search.interval : undefined;
    return {
      ...(tab ? { tab } : {}),
      ...(plan ? { plan } : {}),
      ...(interval ? { interval } : {}),
    };
  },
  loader: async () => getWorkspaceSettings(),
  component: SettingsPage,
});

const SECTIONS: { id: SettingsSectionId; label: string; icon: Hugeicon }[] = [
  { id: "profile", label: "Profile & workspace", icon: UserCog },
  { id: "billing", label: "Billing", icon: CreditCard },
  { id: "members", label: "Members", icon: Users },
  { id: "macros", label: "Macros", icon: MessageSquare },
  { id: "automations", label: "Automations", icon: Zap },
  { id: "mcp", label: "MCP", icon: Code },
  { id: "account", label: "Account", icon: User },
];

function SettingsPage() {
  const initialData = Route.useLoaderData();
  const search = Route.useSearch();
  const [active, setActive] = useState<SettingsSectionId>(search.tab ?? "profile");
  const { data } = useQuery({
    queryKey: ["settings", "workspace"],
    queryFn: () => getWorkspaceSettings(),
    initialData,
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8 sm:py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">Settings</h1>

      <div className="mt-6 grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8">
        <nav aria-label="Settings sections" className="min-w-0">
          <ul className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:sticky lg:top-6 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
            {SECTIONS.map((section) => {
              const Icon = section.icon;
              const isActive = active === section.id;
              return (
                <li key={section.id} className="shrink-0">
                  <button
                    type="button"
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => setActive(section.id)}
                    className={cn(
                      "flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium transition-[background-color,color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      isActive
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">{section.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="min-w-0">
          {active === "profile" && (
            <WorkspaceProfileSection
              key={data.workspace.updatedAt}
              profile={data.workspace}
              canManage={data.canManage}
            />
          )}
          {active === "billing" && (
            <BillingSection initialPlan={search.plan} initialInterval={search.interval} />
          )}
          {active === "members" && <TeamSection data={data} />}
          {active === "macros" && <MacroSettingsSection />}
          {active === "automations" && <AutomationSettingsSection />}
          {active === "mcp" && <McpSettingsSection />}
          {active === "account" && <AccountSection currentUser={data.currentUser} />}
        </div>
      </div>
    </div>
  );
}
