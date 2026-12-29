"use client";

import { Plug } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { IntegrationPackRow } from "@/features/integrations/actions/server-fn";
import type { ToolPolicyItem } from "@/features/integrations/components/tool-policies-section";

const ICON_BY_SLUG: Record<string, string> = {
  googlecalendar: "/assets/icons/google-calendar.svg",
  gmail: "/assets/icons/gmail.svg",
  slack: "/assets/icons/slack.svg",
  discordbot: "/assets/icons/discord.svg",
  whatsapp: "/assets/icons/whatsapp.svg",
  googlesheets: "/assets/icons/googlesheets.svg",
  resend: "/assets/icons/resend.svg",
  hubspot: "/assets/icons/hubspot.svg",
  notion: "/assets/icons/notion.svg",
  airtable: "/assets/icons/airtable.svg",
  linear: "/assets/icons/linear.svg",
  typeform: "/assets/icons/typeform.svg",
  cal: "/assets/icons/cal-com.svg",
};

const DESCRIPTION_BY_SLUG: Record<string, string> = {
  googlecalendar: "Check availability and create appointments on Google Calendar.",
  gmail: "Draft and send customer replies from a connected Gmail account.",
  slack: "Post workspace notifications to a Slack channel.",
  discordbot: "Post updates to a Discord channel without triggering mentions.",
  whatsapp: "Send customer messages and approved templates over WhatsApp.",
  googlesheets: "Look up rows and append data to a Google Sheet.",
  resend: "Send customer emails from a connected Resend account.",
  hubspot: "Search and create HubSpot CRM contacts.",
  notion: "Search Notion pages and create a page.",
  airtable: "Read records and add records to an Airtable base.",
  linear: "List teams and issues, and create Linear issues.",
  typeform: "Look up forms and recent Typeform responses.",
  cal: "Review Cal.com event types and bookings.",
};

const GROUP_BY_SLUG: Record<string, string> = {
  gmail: "Communication",
  slack: "Communication",
  discordbot: "Communication",
  whatsapp: "Communication",
  resend: "Communication",
  googlecalendar: "Scheduling",
  cal: "Scheduling",
  hubspot: "CRM & sales",
  googlesheets: "Forms & data",
  typeform: "Forms & data",
  notion: "Forms & data",
  airtable: "Forms & data",
  linear: "Issues & projects",
};

const PROVIDER_BY_SLUG: Record<string, string> = {
  googlecalendar: "GOOGLE_CALENDAR",
  gmail: "GMAIL",
  slack: "SLACK",
  discordbot: "DISCORD",
  whatsapp: "WHATSAPP",
  googlesheets: "GOOGLE_SHEETS",
  resend: "RESEND",
  hubspot: "HUBSPOT",
  notion: "NOTION",
  airtable: "AIRTABLE",
  linear: "LINEAR",
  typeform: "TYPEFORM",
  cal: "CAL",
};

export function integrationIcon(slug: string): { kind: "image"; src: string } | { kind: "icon" } {
  const src = ICON_BY_SLUG[slug];
  return src ? { kind: "image", src } : { kind: "icon" };
}

export function integrationDescription(slug: string, fallbackName: string) {
  return DESCRIPTION_BY_SLUG[slug] ?? `Connect ${fallbackName} to Cogni.`;
}

export function integrationGroup(slug: string) {
  return GROUP_BY_SLUG[slug] ?? "Other";
}

export function integrationProvider(slug: string) {
  return PROVIDER_BY_SLUG[slug] ?? null;
}

function actionSummary(packTools: ToolPolicyItem[]) {
  if (packTools.length === 0) return "No agent actions";
  const enabled = packTools.filter((tool) => tool.enabled);
  const approval = enabled.filter((tool) => tool.executionMode === "APPROVAL").length;
  const mode =
    enabled.length === 0
      ? "Disabled"
      : approval === enabled.length
        ? "Approval required"
        : approval === 0
          ? "Auto"
          : `${approval} ${approval === 1 ? "needs" : "need"} approval`;
  const count = `${packTools.length} agent ${packTools.length === 1 ? "action" : "actions"}`;
  return `${count} · ${mode}`;
}

export function IntegrationGrid({
  packs,
  configured,
  isOwner,
  tools,
  onSelect,
}: {
  packs: IntegrationPackRow[];
  configured: boolean;
  isOwner: boolean;
  tools: ToolPolicyItem[];
  onSelect: (pack: IntegrationPackRow) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {packs.map((pack) => {
        const icon = integrationIcon(pack.slug);
        const provider = integrationProvider(pack.slug);
        const packTools = provider ? tools.filter((tool) => tool.provider === provider) : [];
        const connected = pack.status === "CONNECTED";
        const connecting = pack.status === "CONNECTING";
        const failed = pack.status === "ERROR";
        const actionLabel = connected
          ? `Manage ${pack.name}`
          : connecting
            ? `Connecting ${pack.name}`
            : failed
              ? `Review ${pack.name} connection`
              : `Connect ${pack.name}`;
        const disabled = !configured || !isOwner || connecting;
        return (
          <article
            key={pack.slug}
            className="flex min-h-[190px] flex-col rounded-2xl bg-surface-subtle p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center">
                {icon.kind === "image" ? (
                  <img
                    src={icon.src}
                    alt=""
                    width={28}
                    height={28}
                    className="h-7 w-auto max-w-24 object-contain"
                  />
                ) : (
                  <Plug className="size-6 text-muted-foreground" aria-hidden="true" />
                )}
              </span>
              {connected && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-success">
                  <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                  Connected
                </span>
              )}
              {connecting && (
                <span className="text-[11px] font-semibold text-muted-foreground">Connecting</span>
              )}
              {failed && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-destructive">
                  <span className="size-1.5 rounded-full bg-destructive" aria-hidden="true" />
                  Error
                </span>
              )}
              {!connected && !connecting && !failed && (
                <span className="text-[11px] font-medium text-muted-foreground">Not connected</span>
              )}
            </div>
            <div className="mt-4 flex-1">
              <h3 className="text-sm font-semibold tracking-[-0.01em] text-foreground">
                {pack.name}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {integrationDescription(pack.slug, pack.name)}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">{actionSummary(packTools)}</p>
            </div>
            <div className="mt-5">
              <Button
                type="button"
                variant={connected ? "secondary" : "default"}
                aria-label={actionLabel}
                title={!isOwner ? "Only workspace owners can manage integrations." : undefined}
                disabled={disabled}
                onClick={() => onSelect(pack)}
                className="min-h-11 rounded-lg px-3.5 text-xs font-semibold sm:min-h-9"
              >
                {connected ? "Manage" : connecting ? "Connecting…" : failed ? "Review" : "Connect"}
              </Button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
