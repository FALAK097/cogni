import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import {
  Building2,
  CreditCard,
  History,
  KeyRound,
  Plug,
  User,
  Users,
  type Hugeicon,
} from "@/components/icons";
import { AutomationSettingsSection } from "@/features/automations/components/automation-settings-section";
import { MacroSettingsSection } from "@/features/inbox/components/macro-settings-section";
import { AccountSection } from "@/features/settings/components/account-section";
import { ApiKeysSettingsSection } from "@/features/settings/components/api-keys-settings-section";
import { AuditLogSection } from "@/features/settings/components/audit-log-section";
import { BillingSection } from "@/features/settings/components/billing-section";
import { IntegrationsSettingsSection } from "@/features/settings/components/integrations-settings-section";
import { TeamSection } from "@/features/settings/components/team-section";
import { WorkspaceProfileSection } from "@/features/settings/components/workspace-profile-section";
import { getWorkspaceSettings } from "@/features/settings/server-fn";
import { cn } from "@/lib/utils";

type SettingsSectionId =
  | "profile"
  | "workspace"
  | "billing"
  | "members"
  | "integrations"
  | "api-keys"
  | "audit";

type SettingsSearch = {
  tab?: SettingsSectionId;
  plan?: string;
  interval?: string;
};

const VALID_TABS = new Set<SettingsSectionId>([
  "profile",
  "workspace",
  "billing",
  "members",
  "integrations",
  "api-keys",
  "audit",
]);

const LEGACY_TAB_MAP: Record<string, SettingsSectionId> = {
  account: "profile",
  automations: "workspace",
  macros: "workspace",
  mcp: "api-keys",
};

export const Route = createFileRoute("/_app/settings")({
  validateSearch: (search: Record<string, unknown>): SettingsSearch => {
    const rawTab = typeof search.tab === "string" ? search.tab : undefined;
    const tab = rawTab
      ? VALID_TABS.has(rawTab as SettingsSectionId)
        ? (rawTab as SettingsSectionId)
        : LEGACY_TAB_MAP[rawTab]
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
  { id: "profile", label: "Profile", icon: User },
  { id: "workspace", label: "Workspace", icon: Building2 },
  { id: "billing", label: "Billing", icon: CreditCard },
  { id: "members", label: "Members", icon: Users },
  { id: "integrations", label: "Integrations", icon: Plug },
  { id: "api-keys", label: "API keys", icon: KeyRound },
  { id: "audit", label: "Audit", icon: History },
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
    <div className="w-full px-4 py-5 sm:px-6 sm:py-6">
      <h1 className="font-display text-lg font-semibold tracking-tight text-foreground">
        Settings
      </h1>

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
                        ? "bg-primary/[0.06] text-foreground"
                        : "text-muted-foreground hover:bg-primary/[0.05] hover:text-foreground",
                    )}
                  >
                    <Icon
                      className={cn("size-4 shrink-0", isActive && "text-primary")}
                      aria-hidden="true"
                    />
                    <span className="whitespace-nowrap">{section.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="min-w-0">
          {active === "profile" && <AccountSection currentUser={data.currentUser} />}
          {active === "workspace" && (
            <div className="space-y-10">
              <WorkspaceProfileSection
                key={data.workspace.updatedAt}
                profile={data.workspace}
                canManage={data.canManage}
              />
              <MacroSettingsSection />
              <AutomationSettingsSection />
            </div>
          )}
          {active === "billing" && (
            <BillingSection initialPlan={search.plan} initialInterval={search.interval} />
          )}
          {active === "members" && <TeamSection data={data} />}
          {active === "integrations" && <IntegrationsSettingsSection />}
          {active === "api-keys" && <ApiKeysSettingsSection />}
          {active === "audit" && <AuditLogSection />}
        </div>
      </div>
    </div>
  );
}
