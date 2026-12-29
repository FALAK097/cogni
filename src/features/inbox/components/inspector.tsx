import { useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { ChevronDown, ExternalLink, FileText, Mail, MapPin, Phone, X } from "@/components/icons";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getConversationHandoffStatus } from "@/features/conversations/handoff-expectations";
import { cn } from "@/lib/utils";

import {
  formatEnumLabel,
  formatLocalTime,
  getUrgencyTone,
  humanizeFieldKey,
  safeHttpUrl,
  TRADE_LABELS,
} from "../format";
import { inboxKeys } from "../query";
import { updateConversation, updateConversationLabel } from "../server-fn";
import type { InboxConversationDetail } from "../types";
import { LabelAddControl } from "./label-add-control";
import { Pill } from "./ui";

const PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"] as const;

export function Inspector({
  detail,
  onClose,
}: {
  detail: InboxConversationDetail;
  onClose?: () => void;
}) {
  const [tab, setTab] = useState<"details" | "cogni">("details");

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-background">
      <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-3 pb-1">
        <fieldset
          aria-label="Inspector sections"
          className="m-0 flex min-w-0 flex-1 items-center gap-1"
        >
          <button
            type="button"
            aria-pressed={tab === "details"}
            onClick={() => setTab("details")}
            className={cn(
              "relative inline-flex min-h-11 cursor-pointer items-center px-2 text-xs transition-[color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8",
              tab === "details"
                ? "font-semibold text-foreground"
                : "font-medium text-muted-foreground hover:text-foreground",
            )}
          >
            Details
            {tab === "details" && (
              <span
                className="absolute inset-x-2 bottom-0.5 h-0.5 rounded-full bg-primary"
                aria-hidden="true"
              />
            )}
          </button>
          <button
            type="button"
            aria-pressed={tab === "cogni"}
            onClick={() => setTab("cogni")}
            className={cn(
              "relative inline-flex min-h-11 cursor-pointer items-center px-2 text-xs transition-[color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8",
              tab === "cogni"
                ? "font-semibold text-foreground"
                : "font-medium text-muted-foreground hover:text-foreground",
            )}
          >
            Cogni
            {tab === "cogni" && (
              <span
                className="absolute inset-x-2 bottom-0.5 h-0.5 rounded-full bg-primary"
                aria-hidden="true"
              />
            )}
          </button>
        </fieldset>
        {onClose && (
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  aria-label="Close details"
                  onClick={onClose}
                  className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-muted/60 hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:active:scale-100 md:size-8"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              }
            />
            <TooltipContent side="left">Close details</TooltipContent>
          </Tooltip>
        )}
      </div>

      <div className="chat-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-5 pt-1">
        {tab === "details" ? <DetailsTab detail={detail} /> : <CogniTab detail={detail} />}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2 py-3">
      <h3 className="text-[11px] font-semibold tracking-wide text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 text-xs">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="min-w-0 text-right break-words text-foreground [overflow-wrap:anywhere]">
        {children}
      </span>
    </div>
  );
}

function DetailsTab({ detail }: { detail: InboxConversationDetail }) {
  const queryClient = useQueryClient();
  const { contact, visitorSession, ticket } = detail;
  const customFieldEntries = Object.entries(contact.customFields);
  const pageUrl = safeHttpUrl(visitorSession?.pageUrl);
  const localTime = formatLocalTime(visitorSession?.timezone);
  const visitorLocation = [visitorSession?.city, visitorSession?.country]
    .filter(Boolean)
    .join(", ");
  const visitorDevice = [visitorSession?.browser, visitorSession?.os, visitorSession?.deviceType]
    .filter(Boolean)
    .join(" · ");

  const priorityMutation = useMutation({
    mutationFn: (priority: (typeof PRIORITIES)[number]) =>
      updateConversation({
        data: { conversationId: detail.id, action: "set_priority", priority },
      }),
    onSuccess: async () => {
      toast.success("Priority updated.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: inboxKeys.detail(detail.id) }),
        queryClient.invalidateQueries({ queryKey: inboxKeys.lists() }),
      ]);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not update priority.");
    },
  });

  const labelMutation = useMutation({
    mutationFn: (label: string) =>
      updateConversationLabel({
        data: { conversationId: detail.id, label, action: "remove" },
      }),
    onSuccess: async () => {
      toast.success("Label removed.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: inboxKeys.detail(detail.id) }),
        queryClient.invalidateQueries({ queryKey: inboxKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: inboxKeys.labels() }),
      ]);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not update label.");
    },
  });

  return (
    <div className="space-y-1">
      <Section title="Contact">
        <div className="flex items-center gap-2.5">
          <ClientAvatar
            seed={contact.id || contact.name}
            imageUrl={contact.avatarUrl}
            alt={contact.name}
            size={36}
            variant="profiles"
            shape="circle"
          />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-foreground">{contact.name}</div>
            {contact.serviceType && (
              <div className="truncate text-xs text-muted-foreground">{contact.serviceType}</div>
            )}
          </div>
        </div>

        <div className="space-y-1.5 pt-1">
          {contact.email && (
            <a
              href={`mailto:${contact.email}`}
              className="flex cursor-pointer items-start gap-2 text-xs text-muted-foreground transition-[color] duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <Mail className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 break-all">{contact.email}</span>
            </a>
          )}
          {contact.phone && (
            <a
              href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}
              className="flex cursor-pointer items-start gap-2 text-xs text-muted-foreground transition-[color] duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <Phone className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 break-all">{contact.phone}</span>
            </a>
          )}
          {(contact.address || contact.zipCode) && (
            <div className="flex items-start gap-2 text-xs text-muted-foreground">
              <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                {[contact.address, contact.zipCode].filter(Boolean).join(" · ")}
              </span>
            </div>
          )}
        </div>

        <div className="space-y-1.5 pt-1">
          <InfoRow label="Urgency">
            <Pill tone={getUrgencyTone(contact.urgency)}>{formatEnumLabel(contact.urgency)}</Pill>
          </InfoRow>
          <InfoRow label="Lead status">
            <Pill tone="muted">{formatEnumLabel(contact.leadStatus)}</Pill>
          </InfoRow>
          <InfoRow label="Source">{formatEnumLabel(contact.source)}</InfoRow>
        </div>
      </Section>

      {customFieldEntries.length > 0 && (
        <Section title="Custom fields">
          <div className="space-y-1.5">
            {customFieldEntries.map(([key, value]) => (
              <div key={key} className="flex items-start justify-between gap-3 text-xs">
                <span className="min-w-0 text-muted-foreground">{humanizeFieldKey(key)}</span>
                <span className="min-w-0 text-right break-words text-foreground [overflow-wrap:anywhere]">
                  {value}
                </span>
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section title="Conversation">
        <div className="space-y-1.5">
          <InfoRow label="Status">
            <Pill tone={detail.status === "CLOSED" ? "muted" : "accent"}>
              {formatEnumLabel(detail.status)}
            </Pill>
          </InfoRow>
          <InfoRow label="Assignee">{detail.assignee?.name ?? "Unassigned"}</InfoRow>
          <InfoRow label="Channel">{formatEnumLabel(detail.channel)}</InfoRow>
          <InfoRow label="Trade">
            {TRADE_LABELS[detail.workspace.tradeVertical] ??
              formatEnumLabel(detail.workspace.tradeVertical)}
          </InfoRow>
        </div>

        <div className="pt-1">
          <div className="mb-1.5 text-xs text-muted-foreground">Priority</div>
          <div className="flex flex-wrap items-center gap-1">
            {PRIORITIES.map((priority) => {
              const active = detail.priority === priority;
              return (
                <button
                  key={priority}
                  type="button"
                  disabled={priorityMutation.isPending}
                  aria-pressed={active}
                  onClick={() => {
                    if (!active && !priorityMutation.isPending) priorityMutation.mutate(priority);
                  }}
                  className={cn(
                    "min-h-11 cursor-pointer rounded-full px-2.5 text-[11px] font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:active:scale-100 md:min-h-8",
                    active
                      ? "bg-primary font-semibold text-primary-foreground hover:bg-primary-hover"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                  )}
                >
                  {formatEnumLabel(priority)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="text-xs text-muted-foreground">Labels</div>
          <div className="flex flex-wrap items-center gap-1">
            {detail.labels.map((label) => (
              <Pill
                key={label}
                tone="muted"
                onRemove={() => {
                  if (!labelMutation.isPending) labelMutation.mutate(label);
                }}
                removeLabel={`Remove ${label} label`}
              >
                {label}
              </Pill>
            ))}
            <LabelAddControl conversationId={detail.id} existingLabels={detail.labels} />
          </div>
        </div>

        {ticket && (
          <div className="space-y-1.5 pt-1">
            <InfoRow label="Ticket">{ticket.title}</InfoRow>
            <InfoRow label="Ticket status">{formatEnumLabel(ticket.status)}</InfoRow>
          </div>
        )}
      </Section>

      {visitorSession && (
        <Section title="Visitor">
          <div className="space-y-1.5">
            <InfoRow label="Hostname">{visitorSession.hostname || "—"}</InfoRow>
            {pageUrl && (
              <InfoRow label="Page">
                <a
                  href={pageUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex max-w-full cursor-pointer items-center gap-1 break-all text-foreground hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <span className="min-w-0 break-all">{visitorSession.hostname || pageUrl}</span>
                  <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
                </a>
              </InfoRow>
            )}
            {localTime && <InfoRow label="Local time">{localTime}</InfoRow>}
            {visitorSession.timezone && (
              <InfoRow label="Timezone">{visitorSession.timezone}</InfoRow>
            )}
            {visitorSession.language && (
              <InfoRow label="Language">{visitorSession.language}</InfoRow>
            )}
            {visitorLocation && <InfoRow label="Location">{visitorLocation}</InfoRow>}
            {visitorDevice && <InfoRow label="Device">{visitorDevice}</InfoRow>}
          </div>
        </Section>
      )}
    </div>
  );
}

function CogniTab({ detail }: { detail: InboxConversationDetail }) {
  const aiMessages = detail.messages.filter(
    (message) => message.authorType === "AI" && (message.visibility ?? "PUBLIC") !== "INTERNAL",
  );
  const visitorMessages = detail.messages.filter((message) => message.authorType === "VISITOR");
  const teamMessages = detail.messages.filter(
    (message) => message.authorType === "TEAM" && (message.visibility ?? "PUBLIC") !== "INTERNAL",
  );
  const noteMessages = detail.messages.filter(
    (message) => message.authorType === "TEAM" && (message.visibility ?? "PUBLIC") === "INTERNAL",
  );
  const lastAi = [...aiMessages].reverse()[0] ?? null;
  const helpful = aiMessages.filter((message) => message.feedback === "positive").length;
  const notHelpful = aiMessages.filter((message) => message.feedback === "negative").length;
  const handoff = getConversationHandoffStatus({
    status: detail.status,
    aiPaused: detail.aiPaused,
    assigneeName: detail.assignee?.name ?? null,
  });
  const citations = lastAi?.citations ?? [];

  return (
    <div className="space-y-1">
      <Section title="Summary">
        <div className="space-y-1.5">
          <InfoRow label="Messages">{detail.messages.length}</InfoRow>
          <InfoRow label="Spark replies">{aiMessages.length}</InfoRow>
          <InfoRow label="Visitor messages">{visitorMessages.length}</InfoRow>
          <InfoRow label="Team replies">{teamMessages.length}</InfoRow>
          <InfoRow label="Internal notes">{noteMessages.length}</InfoRow>
          <InfoRow label="Escalation">{handoff.label}</InfoRow>
          <InfoRow label="Spark feedback">
            {helpful + notHelpful === 0 ? "None" : `${helpful} helpful · ${notHelpful} not helpful`}
          </InfoRow>
          <InfoRow label="Pending approvals">{detail.approvals.length}</InfoRow>
        </div>
      </Section>

      <Section title="Sources">
        {!lastAi ? (
          <p className="text-xs text-muted-foreground">No Spark replies yet.</p>
        ) : citations.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {lastAi.retrievalOutcome === "NO_MATCH" ? "No sources matched." : "No sources cited."}
          </p>
        ) : (
          <div className="space-y-1.5">
            {citations.map((citation, index) => (
              <details
                key={`${citation.documentId}-${index}`}
                className="group text-xs text-muted-foreground"
              >
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-8 [&::-webkit-details-marker]:hidden">
                  <FileText className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                    {citation.title}
                  </span>
                  <ChevronDown
                    className="size-3.5 shrink-0 transition-transform duration-150 ease-out group-open:rotate-180 motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </summary>
                {citation.excerpt && (
                  <p className="mt-1 mb-1 pl-5 text-[11px] leading-relaxed break-words whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">
                    {citation.excerpt}
                  </p>
                )}
              </details>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}
