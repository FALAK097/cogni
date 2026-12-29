"use client";

import { Plug } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { IntegrationPackRow } from "@/features/integrations/actions/server-fn";

const ICON_BY_SLUG: Record<string, string> = {
  googlecalendar: "/assets/icons/google-calendar.svg",
  gmail: "/assets/icons/gmail.svg",
  slack: "/assets/icons/slack.svg",
  discordbot: "/assets/icons/discord.svg",
  whatsapp: "/assets/icons/whatsapp.svg",
  googlesheets: "/assets/icons/googlesheets.svg",
  googleforms: "/assets/icons/googleforms.svg",
  resend: "/assets/icons/resend.svg",
  loops: "/assets/icons/loops.svg",
  hubspot: "/assets/icons/hubspot.svg",
  notion: "/assets/icons/notion.svg",
  airtable: "/assets/icons/airtable.svg",
  linear: "/assets/icons/linear.svg",
  typeform: "/assets/icons/typeform.svg",
  tally: "/assets/icons/tally.svg",
  jotform: "/assets/icons/jotform.svg",
  fillout: "/assets/icons/fillout.svg",
  cal: "/assets/icons/cal-com.svg",
};

const DESCRIPTION_BY_SLUG: Record<string, string> = {
  googlecalendar: "Check availability and create appointments on Google Calendar.",
  gmail: "Draft and send customer replies from a connected Gmail account.",
  slack: "Notify a Slack channel when a lead or conversation needs the team.",
  discordbot: "Post updates to a Discord channel without triggering mentions.",
  whatsapp: "Send customer updates and approved templates over WhatsApp.",
  googlesheets: "Send form answers and verified signups to a spreadsheet.",
  googleforms: "Import questions from a Google Form.",
  resend: "Connect Resend for event-triggered email actions.",
  loops: "Connect Loops to sync contacts and trigger email workflows.",
  hubspot: "Create or update CRM contacts and launch pipeline leads.",
  notion: "Send form answers and signups to a Notion database.",
  airtable: "Create Airtable records from form responses and signups.",
  linear: "Create Linear issues from support conversations.",
  typeform: "Import questions from a Typeform.",
  tally: "Import questions from Tally.",
  jotform: "Import questions from Jotform.",
  fillout: "Import questions from Fillout.",
  cal: "Offer Cal.com booking links inside the widget.",
  jobber: "Sync jobs, clients and requests with Jobber.",
  housecall_pro: "Connect Housecall Pro jobs and customers.",
  servicetitan: "Connect ServiceTitan customers and service requests.",
};

const GROUP_BY_SLUG: Record<string, string> = {
  slack: "Communication",
  discordbot: "Communication",
  whatsapp: "Communication",
  gmail: "Communication",
  resend: "Communication",
  loops: "Communication",
  googlecalendar: "Scheduling",
  cal: "Scheduling",
  jobber: "Field service",
  housecall_pro: "Field service",
  servicetitan: "Field service",
  googlesheets: "Forms & data",
  googleforms: "Forms & data",
  typeform: "Forms & data",
  tally: "Forms & data",
  jotform: "Forms & data",
  fillout: "Forms & data",
  notion: "Forms & data",
  airtable: "Forms & data",
  hubspot: "CRM & sales",
  linear: "CRM & sales",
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

export function IntegrationGrid({
  packs,
  configured,
  isOwner,
  onSelect,
}: {
  packs: IntegrationPackRow[];
  configured: boolean;
  isOwner: boolean;
  onSelect: (pack: IntegrationPackRow) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {packs.map((pack) => {
        const icon = integrationIcon(pack.slug);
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
        return (
          <article
            key={pack.slug}
            className="flex min-h-[178px] flex-col rounded-2xl bg-surface-subtle p-5"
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
            </div>
            <div className="mt-4 flex-1">
              <h3 className="text-sm font-semibold tracking-[-0.01em] text-foreground">
                {pack.name}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {integrationDescription(pack.slug, pack.name)}
              </p>
            </div>
            <div className="mt-5">
              <Button
                type="button"
                variant={connected ? "secondary" : "default"}
                aria-label={actionLabel}
                disabled={!configured || !isOwner || connecting}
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
