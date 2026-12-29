import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { ClientAvatar } from "@/components/brand/client-avatar";
import {
  ArrowLeft,
  Bot,
  CheckCircle,
  ChevronDown,
  MoreHorizontal,
  RotateCcw,
  Sliders,
  User,
  UserCheck,
} from "@/components/icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { getConversationChannelLabel } from "@/features/conversations/channel-label";
import { SNOOZE_PRESET_OPTIONS, type SnoozePreset } from "@/features/conversations/snooze-schedule";
import { cn } from "@/lib/utils";

import {
  formatEnumLabel,
  formatSnoozeUntil,
  getUrgencyTone,
  isFutureIso,
  TRADE_LABELS,
} from "../format";
import { isInboxShortcutBlocked } from "../keyboard";
import { summarizeMacroActions } from "../macro-types";
import { inboxKeys } from "../query";
import { applyMacro, updateConversation, updateConversationLabel } from "../server-fn";
import type { InboxConversationDetail } from "../types";
import { Composer } from "./composer";
import { Inspector } from "./inspector";
import { LabelAddControl } from "./label-add-control";
import { MessageTimeline } from "./message-timeline";
import { PendingApprovals } from "./pending-approvals";
import { Pill } from "./ui";

type ConversationAction =
  | "take_over"
  | "resume_ai"
  | "close"
  | "reopen"
  | "assign"
  | "snooze"
  | "unsnooze";

export function ConversationThread({
  detail,
  onBack,
}: {
  detail: InboxConversationDetail;
  onBack: () => void;
}) {
  const queryClient = useQueryClient();
  const [detailsOpen, setDetailsOpen] = useState(false);

  const actionMutation = useMutation({
    mutationFn: (payload: {
      action: ConversationAction;
      memberId?: string | null;
      snoozePreset?: SnoozePreset;
    }) =>
      updateConversation({
        data: {
          conversationId: detail.id,
          action: payload.action,
          ...(payload.action === "assign" ? { memberId: payload.memberId ?? null } : {}),
          ...(payload.action === "snooze" && payload.snoozePreset
            ? { snoozePreset: payload.snoozePreset }
            : {}),
        },
      }),
    onSuccess: async (result, payload) => {
      const snoozedUntil =
        result && typeof result === "object" && "snoozedUntil" in result
          ? result.snoozedUntil
          : null;
      const message =
        payload.action === "take_over"
          ? "You took over this conversation."
          : payload.action === "resume_ai"
            ? "AI resumed."
            : payload.action === "close"
              ? "Conversation closed."
              : payload.action === "reopen"
                ? "Conversation reopened."
                : payload.action === "snooze"
                  ? formatSnoozeUntil(snoozedUntil, detail.workspace.timezone)
                    ? `Snoozed until ${formatSnoozeUntil(snoozedUntil, detail.workspace.timezone)}`
                    : "Snoozed."
                  : payload.action === "unsnooze"
                    ? "Snooze cleared."
                    : "Assignee updated.";
      toast.success(message);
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
      toast.success("Macro applied");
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

  const labelMutation = useMutation({
    mutationFn: (payload: { label: string; action: "add" | "remove" }) =>
      updateConversationLabel({
        data: { conversationId: detail.id, label: payload.label, action: payload.action },
      }),
    onSuccess: async (_result, payload) => {
      toast.success(payload.action === "add" ? "Label added." : "Label removed.");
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

  const isClosed = detail.status === "CLOSED";
  const isSnoozed = isFutureIso(detail.snoozedUntil);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "e") return;
      if (isInboxShortcutBlocked(event)) return;
      event.preventDefault();
      if (actionMutation.isPending) return;
      actionMutation.mutate({ action: isClosed ? "reopen" : "close" });
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [actionMutation, isClosed]);

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
      <header className="shrink-0 bg-background px-3 pt-2.5 pb-2.5 md:px-6 md:pt-3.5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to inbox"
            className="flex size-11 shrink-0 items-center justify-center rounded-full text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:hidden"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </button>

          <ClientAvatar
            seed={detail.contact.id || detail.contact.name}
            imageUrl={detail.contact.avatarUrl}
            alt={detail.contact.name}
            size={36}
            variant="profiles"
            shape="circle"
          />

          <div className="min-w-[7rem] flex-1">
            <h2 className="truncate font-display text-[15px] font-semibold tracking-tight text-foreground">
              {detail.contact.name}
            </h2>
            <p className="truncate text-xs text-muted-foreground">
              {detail.subject || detail.contact.email || detail.widgetDisplayName}
            </p>
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-1">
            {!isClosed &&
              (detail.aiPaused ? (
                <button
                  type="button"
                  disabled={actionMutation.isPending}
                  onClick={() => actionMutation.mutate({ action: "resume_ai" })}
                  aria-label="Resume AI"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full bg-primary px-3 text-xs font-medium text-primary-foreground transition-[background-color,transform,opacity] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 md:min-h-8 md:min-w-0"
                >
                  <Bot className="size-4" aria-hidden="true" />
                  <span className="hidden 2xl:inline">Resume AI</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={actionMutation.isPending}
                  onClick={() => actionMutation.mutate({ action: "take_over" })}
                  aria-label="Take over"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full bg-muted px-3 text-xs font-medium text-foreground transition-[background-color,transform,opacity] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 md:min-h-8 md:min-w-0"
                >
                  <UserCheck className="size-4" aria-hidden="true" />
                  <span className="hidden 2xl:inline">Take over</span>
                </button>
              ))}

            <button
              type="button"
              disabled={actionMutation.isPending}
              onClick={() => actionMutation.mutate({ action: isClosed ? "reopen" : "close" })}
              aria-label={isClosed ? "Reopen conversation" : "Close conversation"}
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full bg-muted px-3 text-xs font-medium text-foreground transition-[background-color,transform,opacity] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 md:min-h-8 md:min-w-0"
            >
              {isClosed ? (
                <RotateCcw className="size-4" aria-hidden="true" />
              ) : (
                <CheckCircle className="size-4" aria-hidden="true" />
              )}
              <span className="hidden 2xl:inline">{isClosed ? "Reopen" : "Close"}</span>
            </button>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    aria-label={`Assignee: ${detail.assignee?.name ?? "Unassigned"}`}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full bg-muted px-3 text-xs font-medium text-foreground transition-[background-color,transform,opacity] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 md:min-h-8 md:min-w-0"
                  >
                    <User className="size-4" aria-hidden="true" />
                    <span className="hidden max-w-24 truncate 2xl:inline">
                      {detail.assignee?.name ?? "Unassigned"}
                    </span>
                    <ChevronDown className="size-3.5" aria-hidden="true" />
                  </button>
                }
              />
              <DropdownMenuContent align="end" className="w-56 border-0 bg-muted ">
                <DropdownMenuItem
                  disabled={actionMutation.isPending}
                  className="min-h-11 md:min-h-10"
                  onClick={() => actionMutation.mutate({ action: "assign", memberId: null })}
                >
                  <span
                    className={cn(
                      "min-w-0 flex-1 truncate",
                      detail.assignedMemberId === null && "font-semibold",
                    )}
                  >
                    Unassigned
                  </span>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="bg-accent" />
                {detail.members.map((member) => (
                  <DropdownMenuItem
                    key={member.id}
                    disabled={actionMutation.isPending}
                    className="min-h-11 md:min-h-10"
                    onClick={() => actionMutation.mutate({ action: "assign", memberId: member.id })}
                  >
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate",
                        detail.assignedMemberId === member.id && "font-semibold",
                      )}
                    >
                      {member.name}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {formatEnumLabel(member.role)}
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    aria-label="More actions"
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-muted text-foreground transition-[background-color,transform,opacity] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 md:min-h-8 md:min-w-8"
                  >
                    <MoreHorizontal className="size-4" aria-hidden="true" />
                  </button>
                }
              />
              <DropdownMenuContent align="end" className="w-64 border-0 bg-muted p-1.5 ">
                <DropdownMenuLabel className="px-3 py-1.5 text-[11px] font-semibold text-muted-foreground">
                  Macros
                </DropdownMenuLabel>
                {detail.macros.length === 0 ? (
                  <DropdownMenuItem disabled className="min-h-11 md:min-h-10">
                    No macros
                  </DropdownMenuItem>
                ) : (
                  detail.macros.map((macro) => {
                    const preview =
                      macro.content.trim() ||
                      summarizeMacroActions(macro.actions).join(" · ") ||
                      macro.name;
                    return (
                      <DropdownMenuItem
                        key={macro.id}
                        disabled={macroMutation.isPending}
                        className="min-h-11 items-start md:min-h-10"
                        onClick={() => macroMutation.mutate(macro.id)}
                      >
                        <span className="flex min-w-0 flex-1 flex-col text-left">
                          <span className="truncate text-sm font-medium">{macro.name}</span>
                          <span className="truncate text-[11px] font-normal text-muted-foreground">
                            {preview}
                          </span>
                        </span>
                      </DropdownMenuItem>
                    );
                  })
                )}

                <DropdownMenuSeparator className="bg-accent" />
                <DropdownMenuLabel className="px-3 py-1.5 text-[11px] font-semibold text-muted-foreground">
                  Snooze
                </DropdownMenuLabel>
                {isSnoozed && (
                  <DropdownMenuItem
                    disabled={actionMutation.isPending}
                    className="min-h-11 md:min-h-10"
                    onClick={() => actionMutation.mutate({ action: "unsnooze" })}
                  >
                    Unsnooze
                  </DropdownMenuItem>
                )}
                {SNOOZE_PRESET_OPTIONS.map((option) => (
                  <DropdownMenuItem
                    key={option.value}
                    disabled={actionMutation.isPending}
                    className="min-h-11 md:min-h-10"
                    onClick={() =>
                      actionMutation.mutate({ action: "snooze", snoozePreset: option.value })
                    }
                  >
                    {option.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <button
              type="button"
              aria-label="Conversation details"
              onClick={() => setDetailsOpen(true)}
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none xl:hidden"
            >
              <Sliders className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5 md:pl-[46px]">
          <span className="text-[11px] font-medium text-muted-foreground">
            {getConversationChannelLabel(detail.channel)} ·{" "}
            {TRADE_LABELS[detail.workspace.tradeVertical] ??
              formatEnumLabel(detail.workspace.tradeVertical)}
          </span>
          <Pill tone={getUrgencyTone(detail.priority)}>{formatEnumLabel(detail.priority)}</Pill>
          {detail.status === "ESCALATED" && <Pill tone="tag">Escalated</Pill>}
          {detail.aiPaused && !isClosed && <Pill tone="tag">AI paused</Pill>}
          {isClosed && <Pill tone="muted">Closed</Pill>}
          {isSnoozed && (
            <Pill tone="tag">
              Snoozed until {formatSnoozeUntil(detail.snoozedUntil, detail.workspace.timezone)}
            </Pill>
          )}
          {detail.labels.map((label) => (
            <Pill
              key={label}
              tone="accent"
              onRemove={() => {
                if (!labelMutation.isPending) labelMutation.mutate({ label, action: "remove" });
              }}
              removeLabel={`Remove ${label} label`}
            >
              {label}
            </Pill>
          ))}
          <LabelAddControl conversationId={detail.id} existingLabels={detail.labels} />
        </div>
      </header>

      <MessageTimeline
        key={detail.id}
        messages={detail.messages}
        aiName={detail.widgetDisplayName}
      />

      <PendingApprovals
        key={`approvals-${detail.id}`}
        approvals={detail.approvals}
        canApprove={detail.canApprove}
        conversationId={detail.id}
      />

      <Composer key={`composer-${detail.id}`} conversationId={detail.id} macros={detail.macros} />

      <Sheet open={detailsOpen} onOpenChange={setDetailsOpen}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="w-[320px] max-w-[92vw] border-0 bg-surface-subtle p-0 sm:max-w-[340px]"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Conversation details</SheetTitle>
            <SheetDescription>Contact, conversation and AI context</SheetDescription>
          </SheetHeader>
          <Inspector key={detail.id} detail={detail} onClose={() => setDetailsOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
