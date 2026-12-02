import { ContentLayout } from "@/components/app-nav/content-layout";
import { BookingSettingsCard } from "@/features/integrations/components/booking-settings-card";
import { WidgetIntegrationsPage } from "@/features/integrations/components/widget-integrations-page";
import { APP_PAGES } from "@/features/navigation/app-routes";
import { ProfileSettings } from "@/features/workspaces/components/profile-settings";
import {
  SettingsSectionNav,
  isSettingsSectionKey,
  type SettingsSectionKey,
} from "@/features/workspaces/components/settings-section-nav";
import {
  TeamSettings,
  type PendingWorkspaceInvite,
  type WorkspaceSettingsMember,
} from "@/features/workspaces/components/team-settings";
import { WorkspaceGeneralSettings } from "@/features/workspaces/components/workspace-general-settings";
import { getWorkspaceMembers } from "@/features/workspaces/queries";
import { listWorkspaceInvites } from "@/features/workspaces/server/members";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { SITE_NAME } from "@/lib/constants";

export const metadata = {
  title: `${APP_PAGES.settings.label} | ${SITE_NAME}`,
  description: APP_PAGES.settings.description,
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ db, membership, workspace, session }, resolvedSearchParams] = await Promise.all([
    requireDashboardContext(),
    searchParams,
  ]);

  const rawSection = firstParam(resolvedSearchParams.section);
  const rawIntegration = firstParam(resolvedSearchParams.integration);
  const activeSection: SettingsSectionKey = isSettingsSectionKey(rawSection)
    ? rawSection
    : rawIntegration
      ? "integrations"
      : "workspace";

  const canManage = membership.role === "OWNER";
  const role: "OWNER" | "MEMBER" = canManage ? "OWNER" : "MEMBER";

  let teamMembers: WorkspaceSettingsMember[] = [];
  let teamInvites: PendingWorkspaceInvite[] = [];

  if (activeSection === "team") {
    const [members, pendingInvites] = await Promise.all([
      getWorkspaceMembers(workspace.id),
      canManage ? listWorkspaceInvites(db, workspace.id) : Promise.resolve([]),
    ]);
    teamMembers = members.map((member) => ({
      membershipId: member.id,
      name: member.user.name,
      email: member.user.email,
      image: member.user.image,
      role: member.role === "OWNER" ? "OWNER" : "MEMBER",
    }));
    teamInvites = pendingInvites.map((invite) => ({
      id: invite.id,
      email: invite.email,
      role: invite.role === "OWNER" ? "OWNER" : "MEMBER",
      expiresAt: invite.expiresAt,
    }));
  }

  return (
    <ContentLayout>
      <div className="mx-auto max-w-[1120px] space-y-6 pb-10">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">{APP_PAGES.settings.label}</h1>
        </header>

        <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-12">
          <SettingsSectionNav activeSection={activeSection} />

          <div className="min-w-0 flex-1">
            {activeSection === "workspace" ? (
              <WorkspaceGeneralSettings
                key={workspace.id}
                canManage={canManage}
                workspace={{
                  name: workspace.name,
                  slug: workspace.slug,
                  timezone: workspace.timezone,
                  brandColor: workspace.brandColor,
                  logo: workspace.logo,
                }}
              />
            ) : activeSection === "team" ? (
              <TeamSettings
                canManage={canManage}
                currentMembershipId={membership.id}
                members={teamMembers}
                pendingInvites={teamInvites}
              />
            ) : activeSection === "integrations" ? (
              <WidgetIntegrationsPage canManage={canManage} />
            ) : activeSection === "booking" ? (
              <BookingSettingsCard />
            ) : (
              <ProfileSettings
                user={{
                  name: session.user.name,
                  email: session.user.email,
                  image: session.user.image ?? null,
                }}
                role={role}
              />
            )}
          </div>
        </div>
      </div>
    </ContentLayout>
  );
}
