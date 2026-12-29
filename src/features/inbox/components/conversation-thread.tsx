import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { ClientAvatar } from "@/components/brand/client-avatar";
import {
  ArrowLeft,
  Bot,
  CheckCircle,
  MoreHorizontal,
  RotateCcw,
  Sliders,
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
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
import { MessageTimeline } from "./message-timeline";
import { PendingApprovals } from "./pending-approvals";
import { InboxIconButton, Pill } from "./ui";

type ConversationAction =
  | "take_over"
  | "resume_ai"
  | "close"
  | "reopen"
  | "assign"
  | "snooze"
  | "unsnooze";

const ACTION_BUTTON_CLASS =
  "inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-xs font-medium transition-[background-color,transform,opacity] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:active:scale-100 md:min-h-8";

const MENU_ITEM_CLASS = "min-h-11 cursor-pointer md:min-h-10";

const MENU_CONTENT_CLASS =
  "w-64 rounded-xl border-0 bg-muted p-1.5 text-popover-foreground shadow-none";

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

  const tradeLabel =
    TRADE_LABELS[detail.workspace.tradeVertical] ?? formatEnumLabel(detail.workspace.tradeVertical);
  const showPriority = detail.priority !== "NORMAL";
  const hasContextRow =
    showPriority || detail.status === "ESCALATED" || isSnoozed || detail.labels.length > 0;

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
      <header className="shrink-0 bg-background px-3 pt-2.5 pb-2 md:px-6 md:pt-3.5">
        <div className="flex items-center gap-2.5">
          <InboxIconButton
            label="Back to inbox"
            side="bottom"
            onClick={onBack}
            className="-ml-1 text-foreground md:hidden"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </InboxIconButton>

          <ClientAvatar
            seed={detail.contact.id || detail.contact.name}
            imageUrl={detail.contact.avatarUrl}
            alt={detail.contact.name}
            size={36}
            variant="profiles"
            shape="circle"
          />

          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-[15px] font-semibold tracking-tight text-foreground">
              {detail.contact.name}
            </h2>
            <p className="truncate text-xs text-muted-foreground">
              {detail.subject || detail.contact.email || detail.widgetDisplayName}
            </p>
          </div>

          <DropdownMenu>
            <Tooltip>
              <TooltipTrigger
                render={
                  <DropdownMenuTrigger
                    render={
                      <button
                        type="button"
                        aria-label="More actions"
                        className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-muted/60 hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:active:scale-100 md:size-8"
                      >
                        <MoreHorizontal className="size-4" aria-hidden="true" />
                      </button>
                    }
                  />
                }
              />
              <TooltipContent side="bottom">More actions</TooltipContent>
            </Tooltip>
            <DropdownMenuContent align="end" className={MENU_CONTENT_CLASS}>
              <DropdownMenuLabel className="px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground">
                Assign
              </DropdownMenuLabel>
              <DropdownMenuItem
                disabled={actionMutation.isPending}
                className={MENU_ITEM_CLASS}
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
              {detail.members.map((member) => (
                <DropdownMenuItem
                  key={member.id}
                  disabled={actionMutation.isPending}
                  className={MENU_ITEM_CLASS}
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

              <DropdownMenuSeparator className="bg-muted" />
              <DropdownMenuLabel className="px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground">
                Snooze
              </DropdownMenuLabel>
              {isSnoozed && (
                <DropdownMenuItem
                  disabled={actionMutation.isPending}
                  className={MENU_ITEM_CLASS}
                  onClick={() => actionMutation.mutate({ action: "unsnooze" })}
                >
                  Unsnooze
                </DropdownMenuItem>
              )}
              {SNOOZE_PRESET_OPTIONS.map((option) => (
                <DropdownMenuItem
                  key={option.value}
                  disabled={actionMutation.isPending}
                  className={MENU_ITEM_CLASS}
                  onClick={() =>
                    actionMutation.mutate({ action: "snooze", snoozePreset: option.value })
                  }
                >
                  {option.label}
                </DropdownMenuItem>
              ))}

              <DropdownMenuSeparator className="bg-muted" />
              <DropdownMenuLabel className="px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground">
                Macros
              </DropdownMenuLabel>
              {detail.macros.length === 0 ? (
                <DropdownMenuItem disabled className={MENU_ITEM_CLASS}>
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
                      className="min-h-11 cursor-pointer items-start md:min-h-10"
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

              <DropdownMenuSeparator className="bg-muted xl:hidden" />
              <DropdownMenuItem
                className={cn(MENU_ITEM_CLASS, "gap-2 xl:hidden")}
                onClick={() => setDetailsOpen(true)}
              >
                <Sliders className="size-4" aria-hidden="true" />
                Conversation details
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5 md:pl-[46px]">
          {!isClosed &&
            (detail.aiPaused ? (
              <button
                type="button"
                disabled={actionMutation.isPending}
                onClick={() => actionMutation.mutate({ action: "resume_ai" })}
                aria-label="Resume AI"
                className={cn(
                  ACTION_BUTTON_CLASS,
                  "bg-primary text-primary-foreground hover:bg-primary-hover",
                )}
              >
                <Bot className="size-4" aria-hidden="true" />
                Resume AI
              </button>
            ) : (
              <button
                type="button"
                disabled={actionMutation.isPending}
                onClick={() => actionMutation.mutate({ action: "take_over" })}
                aria-label="Take over conversation"
                className={cn(ACTION_BUTTON_CLASS, "bg-muted text-foreground hover:bg-accent")}
              >
                <UserCheck className="size-4" aria-hidden="true" />
                Take over
              </button>
            ))}

          <button
            type="button"
            disabled={actionMutation.isPending}
            onClick={() => actionMutation.mutate({ action: isClosed ? "reopen" : "close" })}
            aria-label={isClosed ? "Reopen conversation" : "Close conversation"}
            className={cn(ACTION_BUTTON_CLASS, "bg-muted text-foreground hover:bg-accent")}
          >
            {isClosed ? (
              <RotateCcw className="size-4" aria-hidden="true" />
            ) : (
              <CheckCircle className="size-4" aria-hidden="true" />
            )}
            {isClosed ? "Reopen" : "Close"}
          </button>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 md:pl-[46px]">
          <span className="text-[11px] font-medium text-muted-foreground">
            {getConversationChannelLabel(detail.channel)} · {tradeLabel} ·{" "}
            {detail.assignee?.name ?? "Unassigned"}
            {isClosed ? " · Closed" : ""}
          </span>
          {hasContextRow && (
            <>
              {showPriority && (
                <Pill tone={getUrgencyTone(detail.priority)}>
                  {formatEnumLabel(detail.priority)}
                </Pill>
              )}
              {detail.status === "ESCALATED" && <Pill tone="tag">Escalated</Pill>}
              {isSnoozed && (
                <Pill tone="tag">
                  Snoozed until {formatSnoozeUntil(detail.snoozedUntil, detail.workspace.timezone)}
                </Pill>
              )}
              {detail.labels.map((label) => (
                <Pill
                  key={label}
                  tone="muted"
                  onRemove={() => {
                    if (!labelMutation.isPending) labelMutation.mutate({ label, action: "remove" });
                  }}
                  removeLabel={`Remove ${label} label`}
                >
                  {label}
                </Pill>
              ))}
            </>
          )}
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
          className="w-[320px] max-w-[92vw] border-0 bg-background p-0 shadow-none sm:max-w-[340px]"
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
