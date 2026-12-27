import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { AutomationSettingsSection } from "@/features/automations/components/automation-settings-section";
import { MacroSettingsSection } from "@/features/inbox/components/macro-settings-section";
import { AccountSection } from "@/features/settings/components/account-section";
import { TeamSection } from "@/features/settings/components/team-section";
import { WorkspaceProfileSection } from "@/features/settings/components/workspace-profile-section";
import { getWorkspaceSettings } from "@/features/settings/server-fn";

export const Route = createFileRoute("/_app/settings")({
  loader: async () => getWorkspaceSettings(),
  component: SettingsPage,
});

function SettingsPage() {
  const initialData = Route.useLoaderData();
  const { data } = useQuery({
    queryKey: ["settings", "workspace"],
    queryFn: () => getWorkspaceSettings(),
    initialData,
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-8 sm:py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">Settings</h1>
      <div className="mt-6 space-y-8">
        <WorkspaceProfileSection
          key={data.workspace.updatedAt}
          profile={data.workspace}
          canManage={data.canManage}
        />
        <TeamSection data={data} />
        <MacroSettingsSection />
        <AutomationSettingsSection />
        <AccountSection currentUser={data.currentUser} />
      </div>
    </div>
  );
}
