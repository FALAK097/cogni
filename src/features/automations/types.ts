import { z } from "zod";

export const AUTOMATION_TRIGGERS = [
  "MESSAGE_RECEIVED",
  "CONVERSATION_CREATED",
  "LEAD_CAPTURED",
  "CONVERSATION_ESCALATED",
] as const;
export type AutomationTrigger = (typeof AUTOMATION_TRIGGERS)[number];

export const AUTOMATION_CONDITION_FIELDS = [
  "message",
  "priority",
  "status",
  "label",
  "contact_urgency",
  "contact_source",
  "lead_status",
  "trade",
  "first_message",
  "outside_business_hours",
] as const;
export type AutomationConditionField = (typeof AUTOMATION_CONDITION_FIELDS)[number];

export const AUTOMATION_CONDITION_OPERATORS = [
  "contains",
  "not_contains",
  "equals",
  "not_equals",
] as const;
export type AutomationConditionOperator = (typeof AUTOMATION_CONDITION_OPERATORS)[number];

export const AUTOMATION_PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"] as const;
export type AutomationPriority = (typeof AUTOMATION_PRIORITIES)[number];

export const AUTOMATION_SNOOZE_PRESETS = [
  "one-hour",
  "four-hours",
  "tomorrow-morning",
  "next-monday",
] as const;
export type AutomationSnoozePreset = (typeof AUTOMATION_SNOOZE_PRESETS)[number];

export const AUTOMATION_CONVERSATION_STATUSES = ["OPEN", "CLOSED"] as const;
export type AutomationConversationStatus = (typeof AUTOMATION_CONVERSATION_STATUSES)[number];

export const AUTOMATION_LEAD_STATUSES = ["NEW", "CONTACTED", "BOOKED", "WON", "LOST"] as const;
export type AutomationLeadStatus = (typeof AUTOMATION_LEAD_STATUSES)[number];

export const AUTOMATION_URGENCIES = ["LOW", "NORMAL", "URGENT", "EMERGENCY"] as const;
export type AutomationUrgency = (typeof AUTOMATION_URGENCIES)[number];

export const AUTOMATION_ACTION_TYPES = [
  "add_label",
  "remove_label",
  "set_priority",
  "assign_member",
  "snooze",
  "set_status",
  "pause_ai",
  "send_message",
  "notify",
  "escalate",
  "set_lead_status",
  "set_urgency",
  "add_tag",
] as const;
export type AutomationActionType = (typeof AUTOMATION_ACTION_TYPES)[number];

export const AUTOMATION_LIMITS = {
  maxConditions: 10,
  maxActions: 10,
  nameMax: 80,
  textValueMax: 200,
  labelMax: 40,
  messageMax: 500,
  notifyMax: 200,
  memberIdMax: 80,
} as const;

export const automationConditionSchema = z.object({
  field: z.enum(AUTOMATION_CONDITION_FIELDS),
  operator: z.enum(AUTOMATION_CONDITION_OPERATORS),
  value: z
    .string()
    .trim()
    .min(1, "Enter a value for each condition.")
    .max(AUTOMATION_LIMITS.textValueMax, "Condition values must be 200 characters or fewer."),
});

export type AutomationCondition = {
  field: AutomationConditionField;
  operator: AutomationConditionOperator;
  value: string;
};

const labelValueSchema = z
  .string()
  .trim()
  .min(1, "Enter a label.")
  .max(AUTOMATION_LIMITS.labelMax, "Labels must be 40 characters or fewer.");

const tagValueSchema = z
  .string()
  .trim()
  .min(1, "Enter a tag.")
  .max(AUTOMATION_LIMITS.labelMax, "Tags must be 40 characters or fewer.");

export const automationActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("add_label"), label: labelValueSchema }),
  z.object({ type: z.literal("remove_label"), label: labelValueSchema }),
  z.object({ type: z.literal("set_priority"), priority: z.enum(AUTOMATION_PRIORITIES) }),
  z.object({
    type: z.literal("assign_member"),
    memberId: z
      .string()
      .trim()
      .min(1, "Choose a teammate.")
      .max(AUTOMATION_LIMITS.memberIdMax, "Teammate ids must be 80 characters or fewer."),
  }),
  z.object({ type: z.literal("snooze"), preset: z.enum(AUTOMATION_SNOOZE_PRESETS) }),
  z.object({ type: z.literal("set_status"), status: z.enum(AUTOMATION_CONVERSATION_STATUSES) }),
  z.object({ type: z.literal("pause_ai"), paused: z.boolean() }),
  z.object({
    type: z.literal("send_message"),
    message: z
      .string()
      .trim()
      .min(1, "Enter a message.")
      .max(AUTOMATION_LIMITS.messageMax, "Messages must be 500 characters or fewer."),
  }),
  z.object({
    type: z.literal("notify"),
    title: z
      .string()
      .trim()
      .min(1, "Notification titles cannot be empty.")
      .max(AUTOMATION_LIMITS.notifyMax, "Notification text must be 200 characters or fewer.")
      .optional(),
    body: z
      .string()
      .trim()
      .min(1, "Notification bodies cannot be empty.")
      .max(AUTOMATION_LIMITS.notifyMax, "Notification text must be 200 characters or fewer.")
      .optional(),
  }),
  z.object({ type: z.literal("escalate") }),
  z.object({ type: z.literal("set_lead_status"), status: z.enum(AUTOMATION_LEAD_STATUSES) }),
  z.object({ type: z.literal("set_urgency"), urgency: z.enum(AUTOMATION_URGENCIES) }),
  z.object({ type: z.literal("add_tag"), tag: tagValueSchema }),
]);

export type AutomationAction =
  | { type: "add_label"; label: string }
  | { type: "remove_label"; label: string }
  | { type: "set_priority"; priority: AutomationPriority }
  | { type: "assign_member"; memberId: string }
  | { type: "snooze"; preset: AutomationSnoozePreset }
  | { type: "set_status"; status: AutomationConversationStatus }
  | { type: "pause_ai"; paused: boolean }
  | { type: "send_message"; message: string }
  | { type: "notify"; title?: string; body?: string }
  | { type: "escalate" }
  | { type: "set_lead_status"; status: AutomationLeadStatus }
  | { type: "set_urgency"; urgency: AutomationUrgency }
  | { type: "add_tag"; tag: string };

export const automationRuleInputSchema = z.object({
  id: z.string().trim().min(1).max(80).optional(),
  name: z
    .string()
    .trim()
    .min(1, "Rule name is required.")
    .max(AUTOMATION_LIMITS.nameMax, "Rule names must be 80 characters or fewer."),
  trigger: z.enum(AUTOMATION_TRIGGERS),
  conditions: z
    .array(automationConditionSchema)
    .max(AUTOMATION_LIMITS.maxConditions, "Up to 10 conditions are allowed."),
  actions: z
    .array(automationActionSchema)
    .max(AUTOMATION_LIMITS.maxActions, "Up to 10 actions are allowed."),
  active: z.boolean(),
});

export type AutomationRuleInput = z.infer<typeof automationRuleInputSchema>;

const automationTriggerSchema = z.enum(AUTOMATION_TRIGGERS);

export function parseAutomationTrigger(raw: string | null | undefined): AutomationTrigger {
  const parsed = automationTriggerSchema.safeParse(raw);
  return parsed.success ? parsed.data : "MESSAGE_RECEIVED";
}

function parseJsonArray(raw: string | null | undefined): unknown[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function parseAutomationConditions(raw: string | null | undefined): AutomationCondition[] {
  const conditions: AutomationCondition[] = [];
  for (const entry of parseJsonArray(raw)) {
    const parsed = automationConditionSchema.safeParse(entry);
    if (!parsed.success) continue;
    conditions.push(parsed.data);
    if (conditions.length >= AUTOMATION_LIMITS.maxConditions) break;
  }
  return conditions;
}

function normalizeRawAction(entry: unknown): unknown {
  if (entry && typeof entry === "object" && (entry as { type?: unknown }).type === "notify") {
    const record = entry as Record<string, unknown>;
    const title = typeof record.title === "string" ? record.title.trim() : "";
    const body = typeof record.body === "string" ? record.body.trim() : "";
    return {
      type: "notify",
      ...(title ? { title } : {}),
      ...(body ? { body } : {}),
    };
  }
  return entry;
}

export function parseAutomationActions(raw: string | null | undefined): AutomationAction[] {
  const actions: AutomationAction[] = [];
  for (const entry of parseJsonArray(raw)) {
    const parsed = automationActionSchema.safeParse(normalizeRawAction(entry));
    if (!parsed.success) continue;
    actions.push(parsed.data);
    if (actions.length >= AUTOMATION_LIMITS.maxActions) break;
  }
  return actions;
}

export function serializeAutomationConditions(conditions: AutomationCondition[]): string {
  return JSON.stringify(conditions);
}

export function serializeAutomationActions(actions: AutomationAction[]): string {
  return JSON.stringify(actions);
}
