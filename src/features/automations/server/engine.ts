import { and, asc, eq } from "drizzle-orm";

import type {
  AutomationAction,
  AutomationCondition,
  AutomationConditionField,
  AutomationConditionOperator,
  AutomationTrigger,
} from "@/features/automations/types";
import { parseAutomationActions, parseAutomationConditions } from "@/features/automations/types";
import { changeContactTag } from "@/features/contacts/server/contact-tags";
import {
  setConversationStatus,
  updateConversationState,
} from "@/features/conversations/server/conversation-service";
import {
  changeConversationLabel,
  parseConversationLabels,
} from "@/features/conversations/server/labels";
import { getSnoozeUntil, normalizeTimezone } from "@/features/conversations/snooze-schedule";
import type { Db } from "@/lib/db/client";
import { automationRule, contact, conversation, workspace, workspaceMember } from "@/lib/db/schema";
import { emitDomainEvent } from "@/lib/events/domain-events";
import { logError } from "@/lib/logging/logger";
import { notifyWorkspaceMembers } from "@/lib/notifications/create-notification";

export type AutomationEngineResult = {
  replyText: string | null;
  pausedAi: boolean;
  escalated: boolean;
  matchedRuleIds: string[];
};

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function parseBusinessDays(raw: string | null | undefined): number[] | null {
  if (raw == null) return [1, 2, 3, 4, 5];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const days: number[] = [];
    for (const value of parsed) {
      if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 6) {
        return null;
      }
      days.push(value);
    }
    return days;
  } catch {
    return null;
  }
}

function parseTimeToMinutes(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function isOutsideBusinessHours({
  now = new Date(),
  timezone,
  businessDays,
  businessHoursStart,
  businessHoursEnd,
}: {
  now?: Date;
  timezone?: string | null;
  businessDays?: string | null;
  businessHoursStart?: string | null;
  businessHoursEnd?: string | null;
}): boolean {
  const days = parseBusinessDays(businessDays);
  const startMinutes = parseTimeToMinutes(businessHoursStart);
  const endMinutes = parseTimeToMinutes(businessHoursEnd);
  if (!days || startMinutes === null || endMinutes === null || startMinutes === endMinutes) {
    return false;
  }

  const validTimezone = normalizeTimezone(timezone);
  let weekday = "";
  let hour = 0;
  let minute = 0;
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: validTimezone,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
    for (const part of parts) {
      if (part.type === "weekday") weekday = part.value;
      if (part.type === "hour") hour = Number(part.value);
      if (part.type === "minute") minute = Number(part.value);
    }
  } catch {
    return false;
  }

  if (hour === 24) hour = 0;
  const weekdayIndex = WEEKDAY_INDEX[weekday];
  if (weekdayIndex === undefined || Number.isNaN(hour) || Number.isNaN(minute)) return false;
  if (!days.includes(weekdayIndex)) return true;

  const currentMinutes = hour * 60 + minute;
  const open =
    startMinutes < endMinutes
      ? currentMinutes >= startMinutes && currentMinutes < endMinutes
      : currentMinutes >= startMinutes || currentMinutes < endMinutes;
  return !open;
}

type AutomationContext = {
  messageText: string;
  conversationPriority: string;
  conversationStatus: string;
  labels: Set<string>;
  contactUrgency: string;
  contactSource: string;
  leadStatus: string;
  trade: string;
  isFirstMessage: boolean;
  outsideBusinessHours: boolean;
};

function normalizeText(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

function compareText(
  actual: string | null | undefined,
  operator: AutomationConditionOperator,
  expected: string,
): boolean {
  const left = normalizeText(actual);
  const right = normalizeText(expected);
  switch (operator) {
    case "contains":
      return left.includes(right);
    case "not_contains":
      return !left.includes(right);
    case "equals":
      return left === right;
    case "not_equals":
      return left !== right;
  }
}

function compareBoolean(
  actual: boolean,
  operator: AutomationConditionOperator,
  expected: string,
): boolean {
  const expectedValue = normalizeText(expected);
  if (expectedValue !== "true" && expectedValue !== "false") return false;
  const actualValue = actual ? "true" : "false";
  if (operator === "equals") return actualValue === expectedValue;
  if (operator === "not_equals") return actualValue !== expectedValue;
  return false;
}

function stringFieldValue(field: AutomationConditionField, context: AutomationContext): string {
  switch (field) {
    case "priority":
      return context.conversationPriority;
    case "status":
      return context.conversationStatus;
    case "contact_urgency":
      return context.contactUrgency;
    case "contact_source":
      return context.contactSource;
    case "lead_status":
      return context.leadStatus;
    default:
      return "";
  }
}

function evaluateCondition(condition: AutomationCondition, context: AutomationContext): boolean {
  const expected = condition.value;
  switch (condition.field) {
    case "message":
      return compareText(context.messageText, condition.operator, expected);
    case "priority":
    case "status":
    case "contact_urgency":
    case "contact_source":
    case "lead_status": {
      if (condition.operator !== "equals" && condition.operator !== "not_equals") return false;
      const actual = stringFieldValue(condition.field, context);
      return compareText(actual, condition.operator, expected);
    }
    case "label": {
      const wanted = normalizeText(expected);
      const labels = [...context.labels];
      switch (condition.operator) {
        case "equals":
          return labels.includes(wanted);
        case "not_equals":
          return !labels.includes(wanted);
        case "contains":
          return labels.some((label) => label.includes(wanted));
        case "not_contains":
          return !labels.some((label) => label.includes(wanted));
      }
      return false;
    }
    case "trade":
      if (condition.operator !== "equals" && condition.operator !== "not_equals") return false;
      return compareText(context.trade, condition.operator, expected);
    case "first_message":
      return compareBoolean(context.isFirstMessage, condition.operator, expected);
    case "outside_business_hours":
      return compareBoolean(context.outsideBusinessHours, condition.operator, expected);
  }
  return false;
}

function emptyResult(): AutomationEngineResult {
  return { replyText: null, pausedAi: false, escalated: false, matchedRuleIds: [] };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function runAutomationRules(input: {
  db: Db;
  workspaceId: string;
  event: AutomationTrigger;
  conversationId: string;
  contactId?: string | null;
  messageText?: string;
  isFirstMessage?: boolean;
  timezone?: string;
  workspaceTrade?: string;
}): Promise<AutomationEngineResult> {
  const { db, workspaceId, event, conversationId } = input;

  const rules = await db
    .select()
    .from(automationRule)
    .where(
      and(
        eq(automationRule.workspaceId, workspaceId),
        eq(automationRule.trigger, event),
        eq(automationRule.active, true),
      ),
    )
    .orderBy(asc(automationRule.createdAt), asc(automationRule.id));

  if (rules.length === 0) return emptyResult();

  const [conversationRow] = await db
    .select()
    .from(conversation)
    .where(and(eq(conversation.id, conversationId), eq(conversation.workspaceId, workspaceId)))
    .limit(1);
  if (!conversationRow) return emptyResult();

  const [workspaceRow] = await db
    .select({
      timezone: workspace.timezone,
      tradeVertical: workspace.tradeVertical,
      businessDays: workspace.businessDays,
      businessHoursStart: workspace.businessHoursStart,
      businessHoursEnd: workspace.businessHoursEnd,
    })
    .from(workspace)
    .where(eq(workspace.id, workspaceId))
    .limit(1);

  const resolvedContactId = input.contactId ?? conversationRow.contactId ?? null;
  const contactRow = resolvedContactId
    ? ((
        await db
          .select()
          .from(contact)
          .where(and(eq(contact.id, resolvedContactId), eq(contact.workspaceId, workspaceId)))
          .limit(1)
      )[0] ?? null)
    : null;

  const effectiveTimezone = input.timezone ?? workspaceRow?.timezone ?? "UTC";
  const effectiveTrade = input.workspaceTrade ?? workspaceRow?.tradeVertical ?? "";
  const outsideBusinessHours = workspaceRow
    ? isOutsideBusinessHours({
        timezone: effectiveTimezone,
        businessDays: workspaceRow.businessDays,
        businessHoursStart: workspaceRow.businessHoursStart,
        businessHoursEnd: workspaceRow.businessHoursEnd,
      })
    : false;

  const labels = new Set(parseConversationLabels(conversationRow.labels));
  const context: AutomationContext = {
    messageText: input.messageText ?? "",
    conversationPriority: conversationRow.priority,
    conversationStatus: conversationRow.status,
    labels,
    contactUrgency: contactRow?.urgency ?? "",
    contactSource: contactRow?.source ?? "",
    leadStatus: contactRow?.leadStatus ?? "",
    trade: effectiveTrade,
    isFirstMessage: Boolean(input.isFirstMessage),
    outsideBusinessHours,
  };

  const replyParts: string[] = [];
  const matchedRuleIds: string[] = [];
  let pausedAi = false;
  let escalated = false;
  const nowIso = new Date().toISOString();

  for (const rule of rules) {
    try {
      const conditions = parseAutomationConditions(rule.conditions);
      const matched = conditions.every((condition) => evaluateCondition(condition, context));
      if (!matched) continue;

      matchedRuleIds.push(rule.id);
      const actions = parseAutomationActions(rule.actions);

      for (const action of actions) {
        try {
          await applyAction({
            db,
            workspaceId,
            conversationId,
            contactRow,
            rule,
            action,
            context,
            timezone: effectiveTimezone,
            nowIso,
            replyParts,
            onPausedAiChange: (paused) => {
              pausedAi = paused;
            },
            onEscalated: () => {
              escalated = true;
            },
          });
        } catch (error) {
          logError("automation.action.failed", {
            workspaceId,
            ruleId: rule.id,
            conversationId,
            actionType: action.type,
            message: errorMessage(error),
          });
        }
      }

      try {
        await db
          .update(automationRule)
          .set({ lastRunAt: new Date().toISOString() })
          .where(and(eq(automationRule.id, rule.id), eq(automationRule.workspaceId, workspaceId)));
      } catch (error) {
        logError("automation.rule.last_run_failed", {
          workspaceId,
          ruleId: rule.id,
          conversationId,
          message: errorMessage(error),
        });
      }
    } catch (error) {
      logError("automation.rule.failed", {
        workspaceId,
        ruleId: rule.id,
        conversationId,
        event,
        message: errorMessage(error),
      });
    }
  }

  return {
    replyText: replyParts.length > 0 ? replyParts.join("\n\n") : null,
    pausedAi,
    escalated,
    matchedRuleIds,
  };
}

async function applyAction({
  db,
  workspaceId,
  conversationId,
  contactRow,
  rule,
  action,
  context,
  timezone,
  nowIso,
  replyParts,
  onPausedAiChange,
  onEscalated,
}: {
  db: Db;
  workspaceId: string;
  conversationId: string;
  contactRow: typeof contact.$inferSelect | null;
  rule: typeof automationRule.$inferSelect;
  action: AutomationAction;
  context: AutomationContext;
  timezone: string;
  nowIso: string;
  replyParts: string[];
  onPausedAiChange: (paused: boolean) => void;
  onEscalated: () => void;
}) {
  switch (action.type) {
    case "add_label":
    case "remove_label": {
      const result = await changeConversationLabel({
        db,
        workspaceId,
        conversationId,
        action: action.type === "add_label" ? "add" : "remove",
        label: action.label,
      });
      if (result.kind === "not-found") throw new Error("Conversation not found.");
      if (result.kind === "limit") throw new Error("Conversation label limit reached.");
      context.labels.clear();
      for (const label of result.labels) context.labels.add(label);
      return;
    }
    case "set_priority": {
      await db
        .update(conversation)
        .set({ priority: action.priority, updatedAt: nowIso })
        .where(and(eq(conversation.id, conversationId), eq(conversation.workspaceId, workspaceId)));
      context.conversationPriority = action.priority;
      return;
    }
    case "assign_member": {
      const [member] = await db
        .select({ id: workspaceMember.id })
        .from(workspaceMember)
        .where(
          and(
            eq(workspaceMember.id, action.memberId),
            eq(workspaceMember.workspaceId, workspaceId),
          ),
        )
        .limit(1);
      if (!member) throw new Error("Teammate is not in this workspace.");
      const nextStatus = context.conversationStatus === "CLOSED" ? "CLOSED" : "ASSIGNED";
      const updated = await updateConversationState({
        db,
        workspaceId,
        conversationId,
        changes: {
          assignedMemberId: member.id,
          status: nextStatus,
          updatedAt: nowIso,
        },
      });
      if (!updated) throw new Error("Conversation not found.");
      context.conversationStatus = nextStatus;
      return;
    }
    case "snooze": {
      const snoozedUntil = getSnoozeUntil(action.preset, timezone);
      const updated = await updateConversationState({
        db,
        workspaceId,
        conversationId,
        changes: { snoozedUntil, updatedAt: nowIso },
      });
      if (!updated) throw new Error("Conversation not found.");
      return;
    }
    case "set_status": {
      const updated = await setConversationStatus({
        db,
        workspaceId,
        conversationId,
        status: action.status,
      });
      if (!updated) throw new Error("Conversation not found.");
      context.conversationStatus = updated.status || action.status;
      return;
    }
    case "pause_ai": {
      const updated = await updateConversationState({
        db,
        workspaceId,
        conversationId,
        changes: { aiPaused: action.paused, updatedAt: nowIso },
      });
      if (!updated) throw new Error("Conversation not found.");
      onPausedAiChange(action.paused);
      return;
    }
    case "send_message": {
      replyParts.push(action.message);
      return;
    }
    case "notify": {
      await notifyWorkspaceMembers({
        db,
        workspaceId,
        type: "automation.rule",
        title: action.title || rule.name,
        body: action.body || `Automation rule "${rule.name}" matched a conversation.`,
      });
      return;
    }
    case "escalate": {
      const updated = await updateConversationState({
        db,
        workspaceId,
        conversationId,
        changes: { status: "ESCALATED", aiPaused: true, updatedAt: nowIso },
      });
      if (!updated) throw new Error("Conversation not found.");
      await notifyWorkspaceMembers({
        db,
        workspaceId,
        type: "conversation.escalated",
        title: rule.name,
        body: `Escalated by automation rule "${rule.name}".`,
      });
      await emitDomainEvent({
        db,
        workspaceId,
        type: "escalation.triggered",
        entityId: conversationId,
        payload: { ruleId: rule.id, ruleName: rule.name },
      });
      context.conversationStatus = "ESCALATED";
      onPausedAiChange(true);
      onEscalated();
      return;
    }
    case "set_lead_status": {
      if (!contactRow) throw new Error("Contact not found.");
      const updated = await db
        .update(contact)
        .set({ leadStatus: action.status, updatedAt: nowIso })
        .where(and(eq(contact.id, contactRow.id), eq(contact.workspaceId, workspaceId)))
        .returning({ id: contact.id });
      if (updated.length === 0) throw new Error("Contact not found.");
      context.leadStatus = action.status;
      return;
    }
    case "set_urgency": {
      if (!contactRow) throw new Error("Contact not found.");
      const updated = await db
        .update(contact)
        .set({ urgency: action.urgency, updatedAt: nowIso })
        .where(and(eq(contact.id, contactRow.id), eq(contact.workspaceId, workspaceId)))
        .returning({ id: contact.id });
      if (updated.length === 0) throw new Error("Contact not found.");
      context.contactUrgency = action.urgency;
      return;
    }
    case "add_tag": {
      if (!contactRow) throw new Error("Contact not found.");
      const result = await changeContactTag({
        db,
        workspaceId,
        contactId: contactRow.id,
        action: "add",
        tag: action.tag,
      });
      if (result.kind === "not-found") throw new Error("Contact not found.");
      if (result.kind === "limit") throw new Error("Contact tag limit reached.");
      return;
    }
  }
}
