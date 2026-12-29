import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { ClientAvatar } from "@/components/brand/client-avatar";
import {
  ArrowLeft,
  Bot,
  Check,
  CheckCircle,
  Clock,
  MoreHorizontal,
  RotateCcw,
  Sliders,
  UserCheck,
  Zap,
} from "@/components/icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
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
import {
  SNOOZE_PRESET_OPTIONS,
  getSnoozeUntil,
  type SnoozePreset,
} from "@/features/conversations/snooze-schedule";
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

const MENU_ITEM_CLASS = "min-h-11 cursor-pointer rounded-xl md:min-h-9";

const MENU_CONTENT_CLASS =
  "w-64 rounded-2xl border-0 bg-popover p-1.5 text-popover-foreground shadow-[0_12px_32px_rgba(18,26,54,0.12)]";

const SUBMENU_CONTENT_CLASS =
  "w-60 rounded-2xl border-0 bg-popover p-1.5 text-popover-foreground shadow-[0_12px_32px_rgba(18,26,54,0.12)]";

const SUB_TRIGGER_CLASS =
  "min-h-11 cursor-pointer rounded-xl px-3 py-2 text-sm font-medium md:min-h-9";

function formatSnoozePreview(preset: SnoozePreset, timezone: string) {
  const iso = getSnoozeUntil(preset, timezone);
  const date = new Date(iso);
  const hoursUntil = (date.getTime() - Date.now()) / 3_600_000;
  const options: Intl.DateTimeFormatOptions = {
    timeZone: timezone,
    hour: "numeric",
    minute: "2-digit",
  };
  if (hoursUntil >= 20) options.weekday = "short";
  return new Intl.DateTimeFormat("en-US", options).format(date);
}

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
            ? "Spark resumed."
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
              <DropdownMenuSub>
                <DropdownMenuSubTrigger
                  disabled={actionMutation.isPending}
                  className={SUB_TRIGGER_CLASS}
                >
                  <UserCheck className="size-4" aria-hidden="true" />
                  Assign
                  <span className="ml-auto max-w-24 truncate text-[11px] font-normal text-muted-foreground">
                    {detail.assignedMemberId
                      ? (detail.members.find((member) => member.id === detail.assignedMemberId)
                          ?.name ?? "Assigned")
                      : "Unassigned"}
                  </span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className={SUBMENU_CONTENT_CLASS}>
                  <DropdownMenuItem
                    disabled={actionMutation.isPending}
                    className={MENU_ITEM_CLASS}
                    onClick={() => actionMutation.mutate({ action: "assign", memberId: null })}
                  >
                    <span className="min-w-0 flex-1 truncate">Unassigned</span>
                    {detail.assignedMemberId === null ? (
                      <Check className="ml-auto size-3.5 text-primary" aria-hidden="true" />
                    ) : null}
                  </DropdownMenuItem>
                  {detail.members.map((member) => (
                    <DropdownMenuItem
                      key={member.id}
                      disabled={actionMutation.isPending}
                      className={MENU_ITEM_CLASS}
                      onClick={() =>
                        actionMutation.mutate({ action: "assign", memberId: member.id })
                      }
                    >
                      <span className="min-w-0 flex-1 truncate">{member.name}</span>
                      {detail.assignedMemberId === member.id ? (
                        <Check className="ml-auto size-3.5 text-primary" aria-hidden="true" />
                      ) : (
                        <span className="text-[11px] font-normal text-muted-foreground">
                          {formatEnumLabel(member.role)}
                        </span>
                      )}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>

              <DropdownMenuSub>
                <DropdownMenuSubTrigger
                  disabled={actionMutation.isPending}
                  className={SUB_TRIGGER_CLASS}
                >
                  <Clock className="size-4" aria-hidden="true" />
                  Snooze
                  {isSnoozed ? (
                    <span className="ml-auto text-[11px] font-normal text-muted-foreground">
                      Snoozed
                    </span>
                  ) : null}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-64 rounded-2xl border-0 bg-popover p-1.5 text-popover-foreground shadow-[0_12px_32px_rgba(18,26,54,0.12)]">
                  {isSnoozed && (
                    <>
                      <DropdownMenuItem
                        disabled={actionMutation.isPending}
                        className={MENU_ITEM_CLASS}
                        onClick={() => actionMutation.mutate({ action: "unsnooze" })}
                      >
                        Unsnooze
                      </DropdownMenuItem>
                      <DropdownMenuSeparator className="bg-muted" />
                    </>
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
                      <span className="min-w-0 flex-1 truncate">{option.label}</span>
                      <span className="ml-auto text-[11px] font-normal text-muted-foreground tabular-nums">
                        {formatSnoozePreview(option.value, detail.workspace.timezone)}
                      </span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>

              <DropdownMenuSub>
                <DropdownMenuSubTrigger
                  disabled={actionMutation.isPending}
                  className={SUB_TRIGGER_CLASS}
                >
                  <Zap className="size-4" aria-hidden="true" />
                  Macros
                  {detail.macros.length > 0 ? (
                    <span className="ml-auto text-[11px] font-normal text-muted-foreground tabular-nums">
                      {detail.macros.length}
                    </span>
                  ) : null}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className={SUBMENU_CONTENT_CLASS}>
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
                          className="min-h-11 cursor-pointer items-start rounded-xl md:min-h-10"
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
                </DropdownMenuSubContent>
              </DropdownMenuSub>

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
                aria-label="Resume Spark"
                className={cn(
                  ACTION_BUTTON_CLASS,
                  "bg-primary text-primary-foreground hover:bg-primary-hover",
                )}
              >
                <Bot className="size-4" aria-hidden="true" />
                Resume Spark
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
            <SheetDescription>Contact, conversation and Spark context</SheetDescription>
          </SheetHeader>
          <Inspector key={detail.id} detail={detail} onClose={() => setDetailsOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
