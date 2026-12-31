import { useEffect } from "react";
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
import { Button } from "@/components/ui/button";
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
import {
  SNOOZE_PRESET_OPTIONS,
  getSnoozeUntil,
  type SnoozePreset,
} from "@/features/conversations/snooze-schedule";
import { cn } from "@/lib/utils";

import { formatEnumLabel, formatSnoozeUntil, isFutureIso } from "../format";
import { isInboxShortcutBlocked } from "../keyboard";
import { summarizeMacroActions } from "../macro-types";
import { inboxKeys } from "../query";
import { applyMacro, updateConversation } from "../server-fn";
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

const MENU_ITEM_CLASS = "min-h-11 cursor-pointer md:min-h-9";

const SUB_TRIGGER_CLASS = "min-h-11 cursor-pointer px-3 py-2 text-sm font-medium md:min-h-9";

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
  detailsOpen,
  detailsSheetOpen,
  onDetailsSheetOpenChange,
  onDetailsClick,
}: {
  detail: InboxConversationDetail;
  onBack: () => void;
  detailsOpen: boolean;
  detailsSheetOpen: boolean;
  onDetailsSheetOpenChange: (open: boolean) => void;
  onDetailsClick: () => void;
}) {
  const queryClient = useQueryClient();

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

  const isClosed = detail.status === "CLOSED";
  const isSnoozed = isFutureIso(detail.snoozedUntil);
  const snoozeLabel = isSnoozed
    ? formatSnoozeUntil(detail.snoozedUntil, detail.workspace.timezone)
    : null;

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
      <header className="@container shrink-0 bg-background px-3 py-2 md:px-6 md:py-3">
        <div className="flex items-center gap-3">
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
            <div className="flex min-w-0 items-center gap-2">
              <h2 className="truncate font-display text-base font-semibold tracking-tight text-foreground">
                {detail.contact.name}
              </h2>
              {(isClosed || detail.status === "ESCALATED") && (
                <Pill tone={isClosed ? "muted" : "tag"} className="shrink-0">
                  {formatEnumLabel(detail.status)}
                </Pill>
              )}
              {isSnoozed && (
                <Pill tone="tag" className="hidden shrink-0 @md:inline-flex">
                  {snoozeLabel ? `Snoozed until ${snoozeLabel}` : "Snoozed"}
                </Pill>
              )}
              {!isClosed && detail.aiPaused && (
                <Pill tone="muted" className="hidden shrink-0 sm:inline-flex">
                  Spark paused
                </Pill>
              )}
            </div>
            <p className="truncate text-xs text-muted-foreground">
              {detail.subject || detail.contact.email || detail.widgetDisplayName}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {!isClosed && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant={detail.aiPaused ? "secondary" : "ghost"}
                      size="sm"
                      disabled={actionMutation.isPending}
                      aria-label={detail.aiPaused ? "Resume Spark" : "Take over conversation"}
                      onClick={() =>
                        actionMutation.mutate({
                          action: detail.aiPaused ? "resume_ai" : "take_over",
                        })
                      }
                      className={cn(
                        "size-11 px-0 md:size-9 @lg:w-auto @lg:px-3",
                        detail.aiPaused && "bg-active-subtle text-primary hover:bg-info-muted",
                      )}
                    >
                      {detail.aiPaused ? (
                        <Bot className="size-4" aria-hidden="true" />
                      ) : (
                        <UserCheck className="size-4" aria-hidden="true" />
                      )}
                      <span className="hidden @lg:inline">
                        {detail.aiPaused ? "Resume Spark" : "Take over"}
                      </span>
                    </Button>
                  }
                />
                <TooltipContent side="bottom" className="@lg:hidden">
                  {detail.aiPaused ? "Resume Spark" : "Take over conversation"}
                </TooltipContent>
              </Tooltip>
            )}

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={actionMutation.isPending}
                    aria-label={isClosed ? "Reopen conversation" : "Close conversation"}
                    onClick={() => actionMutation.mutate({ action: isClosed ? "reopen" : "close" })}
                    className="size-11 px-0 md:size-9 @lg:w-auto @lg:px-3"
                  >
                    {isClosed ? (
                      <RotateCcw className="size-4" aria-hidden="true" />
                    ) : (
                      <CheckCircle className="size-4" aria-hidden="true" />
                    )}
                    <span className="hidden @lg:inline">{isClosed ? "Reopen" : "Close"}</span>
                  </Button>
                }
              />
              <TooltipContent side="bottom" className="@lg:hidden">
                {isClosed ? "Reopen conversation" : "Close conversation"}
              </TooltipContent>
            </Tooltip>

            <InboxIconButton
              label={detailsOpen ? "Hide details" : "Show details"}
              tooltip={detailsOpen ? "Hide details" : "Show details"}
              side="bottom"
              aria-expanded={detailsOpen}
              onClick={onDetailsClick}
              className={cn(
                detailsOpen &&
                  "bg-active-subtle text-primary hover:bg-info-muted hover:text-primary",
              )}
            >
              <Sliders className="size-4" aria-hidden="true" />
            </InboxIconButton>

            <DropdownMenu>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <DropdownMenuTrigger
                      render={
                        <button
                          type="button"
                          aria-label="More actions"
                          className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-hover-subtle hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:active:scale-100 md:size-9"
                        >
                          <MoreHorizontal className="size-4" aria-hidden="true" />
                        </button>
                      }
                    />
                  }
                />
                <TooltipContent side="bottom">More actions</TooltipContent>
              </Tooltip>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger
                    disabled={actionMutation.isPending}
                    className={SUB_TRIGGER_CLASS}
                  >
                    <UserCheck className="size-4" aria-hidden="true" />
                    Assign
                    <span className="ml-auto max-w-24 truncate text-xs font-normal text-muted-foreground">
                      {detail.assignedMemberId
                        ? (detail.members.find((member) => member.id === detail.assignedMemberId)
                            ?.name ?? "Assigned")
                        : "Unassigned"}
                    </span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-60">
                    <DropdownMenuItem
                      disabled={actionMutation.isPending}
                      className={MENU_ITEM_CLASS}
                      onClick={() => actionMutation.mutate({ action: "assign", memberId: null })}
                    >
                      <span className="min-w-0 flex-1 truncate">Unassigned</span>
                      {detail.assignedMemberId === null ? (
                        <Check className="ml-auto size-4 text-primary" aria-hidden="true" />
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
                          <Check className="ml-auto size-4 text-primary" aria-hidden="true" />
                        ) : (
                          <span className="text-xs font-normal text-muted-foreground">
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
                      <span className="ml-auto text-xs font-normal text-muted-foreground">
                        Snoozed
                      </span>
                    ) : null}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-64">
                    {isSnoozed && (
                      <>
                        <DropdownMenuItem
                          disabled={actionMutation.isPending}
                          className={MENU_ITEM_CLASS}
                          onClick={() => actionMutation.mutate({ action: "unsnooze" })}
                        >
                          Unsnooze
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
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
                        <span className="ml-auto text-xs font-normal text-muted-foreground tabular-nums">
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
                      <span className="ml-auto text-xs font-normal text-muted-foreground tabular-nums">
                        {detail.macros.length}
                      </span>
                    ) : null}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-60">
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
                              <span className="truncate text-xs font-normal text-muted-foreground">
                                {preview}
                              </span>
                            </span>
                          </DropdownMenuItem>
                        );
                      })
                    )}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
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

      <Sheet open={detailsSheetOpen} onOpenChange={onDetailsSheetOpenChange}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="w-80 max-w-[92vw] border-0 bg-surface-subtle p-0 sm:max-w-sm"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Conversation details</SheetTitle>
            <SheetDescription>Contact, conversation and Spark context</SheetDescription>
          </SheetHeader>
          <Inspector
            key={detail.id}
            detail={detail}
            onClose={() => onDetailsSheetOpenChange(false)}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}
