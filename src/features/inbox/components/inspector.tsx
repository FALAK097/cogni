import { useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { ClientAvatar } from "@/components/brand/client-avatar";
import {
  CheckCircle,
  ChevronDown,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  User,
  X,
  Zap,
} from "@/components/icons";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getConversationHandoffStatus } from "@/features/conversations/handoff-expectations";
import { cn } from "@/lib/utils";

import {
  formatEnumLabel,
  formatLocalTime,
  formatSnoozeUntil,
  getUrgencyTone,
  humanizeFieldKey,
  isFutureIso,
  safeHttpUrl,
  TRADE_LABELS,
} from "../format";
import { summarizeMacroActions } from "../macro-types";
import { inboxKeys } from "../query";
import { applyMacro, updateConversation, updateConversationLabel } from "../server-fn";
import type { InboxConversationDetail } from "../types";
import { LabelAddControl } from "./label-add-control";
import { Pill } from "./ui";

const PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"] as const;

const FOCUS_RING = "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

export function Inspector({
  detail,
  onClose,
}: {
  detail: InboxConversationDetail;
  onClose?: () => void;
}) {
  const [tab, setTab] = useState<"details" | "cogni">("details");

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-transparent">
      <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-3 pb-2">
        <fieldset
          aria-label="Inspector sections"
          className="m-0 flex min-w-0 flex-1 items-center gap-0.5 rounded-full bg-muted/40 p-0.5"
        >
          <button
            type="button"
            aria-pressed={tab === "details"}
            onClick={() => setTab("details")}
            className={cn(
              "inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-full px-3 text-xs transition-[background-color,color] duration-150 ease-out md:min-h-8",
              FOCUS_RING,
              tab === "details"
                ? "bg-primary/[0.08] font-semibold text-primary"
                : "font-medium text-muted-foreground hover:bg-primary/[0.06] hover:text-foreground",
            )}
          >
            Details
          </button>
          <button
            type="button"
            aria-pressed={tab === "cogni"}
            onClick={() => setTab("cogni")}
            className={cn(
              "inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-full px-3 text-xs transition-[background-color,color] duration-150 ease-out md:min-h-8",
              FOCUS_RING,
              tab === "cogni"
                ? "bg-primary/[0.08] font-semibold text-primary"
                : "font-medium text-muted-foreground hover:bg-primary/[0.06] hover:text-foreground",
            )}
          >
            Cogni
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
                  className={cn(
                    "flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-primary/[0.06] hover:text-foreground active:scale-[0.97] motion-reduce:active:scale-100 md:size-8",
                    FOCUS_RING,
                  )}
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              }
            />
            <TooltipContent side="left">Close details</TooltipContent>
          </Tooltip>
        )}
      </div>

      <div className="chat-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-2">
        {tab === "details" ? <DetailsTab detail={detail} /> : <CogniTab detail={detail} />}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2.5">
      <h3 className="text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
        {title}
      </h3>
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

function ContactRow({
  icon,
  href,
  external,
  children,
}: {
  icon: ReactNode;
  href?: string;
  external?: boolean;
  children: ReactNode;
}) {
  const className = cn(
    "-mx-2 flex min-h-11 items-center gap-2.5 rounded-lg px-2 text-xs text-muted-foreground transition-[background-color,color] duration-150 ease-out md:min-h-9",
    href && "cursor-pointer hover:bg-primary/[0.06] hover:text-foreground",
    FOCUS_RING,
  );

  if (href) {
    return (
      <a
        href={href}
        {...(external ? { target: "_blank", rel: "noreferrer noopener" } : {})}
        className={className}
      >
        <span className="shrink-0" aria-hidden="true">
          {icon}
        </span>
        <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{children}</span>
        {external && <ExternalLink className="size-3 shrink-0" aria-hidden="true" />}
      </a>
    );
  }

  return (
    <div className={className}>
      <span className="shrink-0" aria-hidden="true">
        {icon}
      </span>
      <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{children}</span>
    </div>
  );
}

function FieldLabel({ children }: { children: ReactNode }) {
  return <div className="text-[11px] font-medium text-muted-foreground">{children}</div>;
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
  const fullAddress = [contact.address, contact.zipCode].filter(Boolean).join(" · ");
  const mapsUrl = fullAddress
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`
    : undefined;
  const isClosed = detail.status === "CLOSED";
  const isSnoozed = isFutureIso(detail.snoozedUntil);
  const snoozeLabel = isSnoozed
    ? formatSnoozeUntil(detail.snoozedUntil, detail.workspace.timezone)
    : "";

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

  const assignMutation = useMutation({
    mutationFn: (memberId: string | null) =>
      updateConversation({
        data: { conversationId: detail.id, action: "assign", memberId },
      }),
    onSuccess: async (_result, memberId) => {
      toast.success(memberId ? "Conversation assigned." : "Conversation unassigned.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: inboxKeys.detail(detail.id) }),
        queryClient.invalidateQueries({ queryKey: inboxKeys.lists() }),
      ]);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not update assignee.");
    },
  });

  const closeMutation = useMutation({
    mutationFn: (action: "close" | "reopen") =>
      updateConversation({ data: { conversationId: detail.id, action } }),
    onSuccess: async (_result, action) => {
      toast.success(action === "close" ? "Conversation closed." : "Conversation reopened.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: inboxKeys.detail(detail.id) }),
        queryClient.invalidateQueries({ queryKey: inboxKeys.lists() }),
      ]);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not update conversation.");
    },
  });

  const macroMutation = useMutation({
    mutationFn: (macroId: string) => applyMacro({ data: { conversationId: detail.id, macroId } }),
    onSuccess: async () => {
      toast.success("Macro applied.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: inboxKeys.detail(detail.id) }),
        queryClient.invalidateQueries({ queryKey: inboxKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: inboxKeys.labels() }),
      ]);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not apply macro.");
    },
  });

  const assigneeOptions = (() => {
    const options = detail.members.map((member) => ({ value: member.id, label: member.name }));
    if (detail.assignee && !options.some((option) => option.value === detail.assignee?.id)) {
      options.push({ value: detail.assignee.id, label: detail.assignee.name });
    }
    return [{ value: "unassigned", label: "Unassigned" }, ...options];
  })();

  const selectedAssignee = detail.assignedMemberId ?? "unassigned";

  return (
    <div className="space-y-6">
      <Section title="Contact">
        <div className="flex items-center gap-3">
          <ClientAvatar
            seed={contact.id || contact.name}
            imageUrl={contact.avatarUrl}
            alt={contact.name}
            size={40}
            variant="profiles"
            shape="circle"
          />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-foreground">{contact.name}</div>
            {contact.serviceType && (
              <div className="truncate text-xs text-muted-foreground">{contact.serviceType}</div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <Pill tone={getUrgencyTone(contact.urgency)}>{formatEnumLabel(contact.urgency)}</Pill>
          <Pill tone="muted">{formatEnumLabel(contact.leadStatus)}</Pill>
          <Pill tone="plain">{formatEnumLabel(contact.source)}</Pill>
        </div>

        {(contact.email || contact.phone || fullAddress) && (
          <div className="space-y-0.5 pt-0.5">
            {contact.email && (
              <ContactRow icon={<Mail className="size-3.5" />} href={`mailto:${contact.email}`}>
                {contact.email}
              </ContactRow>
            )}
            {contact.phone && (
              <ContactRow
                icon={<Phone className="size-3.5" />}
                href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}
              >
                {contact.phone}
              </ContactRow>
            )}
            {fullAddress && (
              <ContactRow icon={<MapPin className="size-3.5" />} href={mapsUrl} external>
                {fullAddress}
              </ContactRow>
            )}
          </div>
        )}
      </Section>

      <Section title="Conversation actions">
        <div className="flex flex-wrap items-center gap-1">
          <Pill tone={isClosed ? "muted" : "accent"}>{formatEnumLabel(detail.status)}</Pill>
          <Pill tone={detail.aiPaused ? "muted" : "primary"}>
            {detail.aiPaused ? "Spark paused" : "Spark active"}
          </Pill>
          {isSnoozed && (
            <Pill tone="tag">
              <Clock className="mr-1 size-3" aria-hidden="true" />
              Snoozed{snoozeLabel ? ` · ${snoozeLabel}` : ""}
            </Pill>
          )}
        </div>

        <div className="space-y-1.5">
          <FieldLabel>Assigned agent</FieldLabel>
          <Select
            value={selectedAssignee}
            items={assigneeOptions}
            disabled={assignMutation.isPending}
            onValueChange={(next) => {
              if (typeof next !== "string" || assignMutation.isPending) return;
              const memberId = next === "unassigned" ? null : next;
              if (memberId === detail.assignedMemberId) return;
              assignMutation.mutate(memberId);
            }}
          >
            <SelectTrigger
              aria-label="Assigned agent"
              className={cn(
                "h-11 min-h-11 w-full min-w-0 rounded-lg border-0 bg-muted/50 px-3 text-sm text-foreground shadow-none transition-[background-color] duration-150 ease-out hover:bg-primary/[0.06] data-[size=default]:h-11 md:h-10 md:min-h-10",
                FOCUS_RING,
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <User className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <SelectValue />
              </span>
            </SelectTrigger>
            <SelectContent className="rounded-xl bg-muted ring-0">
              {assigneeOptions.map((option) => (
                <SelectItem
                  key={option.value}
                  value={option.value}
                  className="min-h-11 rounded-lg focus:bg-foreground/10 focus:text-foreground md:min-h-9"
                >
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <FieldLabel>Priority</FieldLabel>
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
                    "min-h-11 cursor-pointer rounded-full px-3 text-[11px] font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:active:scale-100 md:min-h-8",
                    FOCUS_RING,
                    active
                      ? "bg-primary font-semibold text-primary-foreground hover:bg-primary-hover"
                      : "text-muted-foreground hover:bg-primary/[0.06] hover:text-foreground",
                  )}
                >
                  {formatEnumLabel(priority)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <FieldLabel>Labels</FieldLabel>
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

        <button
          type="button"
          disabled={closeMutation.isPending}
          onClick={() => closeMutation.mutate(isClosed ? "reopen" : "close")}
          className={cn(
            "flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary/[0.06] px-3 text-xs font-medium text-primary transition-[background-color,transform,opacity] duration-150 ease-out hover:bg-primary/[0.1] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:active:scale-100 md:min-h-9",
            FOCUS_RING,
          )}
        >
          {closeMutation.isPending ? (
            <Loader2
              className="size-3.5 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
          ) : isClosed ? (
            <RotateCcw className="size-3.5" aria-hidden="true" />
          ) : (
            <CheckCircle className="size-3.5" aria-hidden="true" />
          )}
          {isClosed ? "Reopen conversation" : "Close conversation"}
        </button>
      </Section>

      <Section title="Macros">
        {detail.macros.length === 0 ? (
          <p className="text-xs text-muted-foreground">No macros saved.</p>
        ) : (
          <div className="space-y-0.5">
            {detail.macros.map((macro) => {
              const preview =
                macro.content.trim() ||
                summarizeMacroActions(macro.actions).join(" · ") ||
                macro.name;
              const pending = macroMutation.isPending && macroMutation.variables === macro.id;
              return (
                <button
                  key={macro.id}
                  type="button"
                  disabled={macroMutation.isPending}
                  onClick={() => macroMutation.mutate(macro.id)}
                  className={cn(
                    "-mx-2 flex min-h-11 w-[calc(100%+1rem)] cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-[background-color,transform] duration-150 ease-out hover:bg-primary/[0.06] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:active:scale-100 md:min-h-10",
                    FOCUS_RING,
                  )}
                >
                  {pending ? (
                    <Loader2
                      className="size-3.5 shrink-0 animate-spin text-primary motion-reduce:animate-none"
                      aria-hidden="true"
                    />
                  ) : (
                    <Zap className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                  )}
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-xs font-medium text-foreground">
                      {macro.name}
                    </span>
                    <span className="truncate text-[11px] text-muted-foreground">{preview}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Section>

      {ticket && (
        <Section title="Ticket">
          <div className="space-y-1.5">
            <InfoRow label="Title">{ticket.title}</InfoRow>
            <InfoRow label="Status">{formatEnumLabel(ticket.status)}</InfoRow>
          </div>
        </Section>
      )}

      {customFieldEntries.length > 0 && (
        <Section title="Custom fields">
          <div className="space-y-1.5">
            {customFieldEntries.map(([key, value]) => (
              <InfoRow key={key} label={humanizeFieldKey(key)}>
                {value}
              </InfoRow>
            ))}
          </div>
        </Section>
      )}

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
                  className={cn(
                    "inline-flex max-w-full cursor-pointer items-center gap-1 rounded break-all text-foreground hover:text-primary",
                    FOCUS_RING,
                  )}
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

      <Section title="Conversation info">
        <div className="space-y-1.5">
          <InfoRow label="Channel">{formatEnumLabel(detail.channel)}</InfoRow>
          <InfoRow label="Trade">
            {TRADE_LABELS[detail.workspace.tradeVertical] ??
              formatEnumLabel(detail.workspace.tradeVertical)}
          </InfoRow>
        </div>
      </Section>
    </div>
  );
}

function CogniStat({ label, value, wide }: { label: string; value: ReactNode; wide?: boolean }) {
  return (
    <div className={cn("min-w-0 space-y-0.5", wide && "col-span-2")}>
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="text-xs font-medium break-words text-foreground [overflow-wrap:anywhere]">
        {value}
      </dd>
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
    <div className="space-y-6">
      <Section title="Summary">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          <CogniStat label="Messages" value={detail.messages.length} />
          <CogniStat label="Spark replies" value={aiMessages.length} />
          <CogniStat label="Visitor messages" value={visitorMessages.length} />
          <CogniStat label="Team replies" value={teamMessages.length} />
          <CogniStat label="Internal notes" value={noteMessages.length} />
          <CogniStat label="Pending approvals" value={detail.approvals.length} />
          <CogniStat label="Escalation" value={handoff.label} wide />
          <CogniStat
            label="Spark feedback"
            value={
              helpful + notHelpful === 0 ? "None" : `${helpful} helpful · ${notHelpful} not helpful`
            }
            wide
          />
        </dl>
      </Section>

      <Section title="Sources">
        {!lastAi ? (
          <p className="text-xs text-muted-foreground">No Spark replies yet.</p>
        ) : citations.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {lastAi.retrievalOutcome === "NO_MATCH" ? "No sources matched." : "No sources cited."}
          </p>
        ) : (
          <div className="space-y-0.5">
            {citations.map((citation, index) => (
              <details
                key={`${citation.documentId}-${index}`}
                className="group text-xs text-muted-foreground"
              >
                <summary
                  className={cn(
                    "-mx-2 flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-2 transition-[background-color,color] duration-150 ease-out hover:bg-primary/[0.06] md:min-h-8 [&::-webkit-details-marker]:hidden",
                    FOCUS_RING,
                  )}
                >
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
                  <p className="mt-1 mb-2 pl-5 text-[11px] leading-relaxed break-words whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">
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
