"use client";

import { useEffect, useRef, useState, type ComponentProps, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Loader2, Pencil, Plus, Trash2, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  AUTOMATION_ACTION_TYPES,
  AUTOMATION_CONDITION_FIELDS,
  AUTOMATION_CONDITION_OPERATORS,
  AUTOMATION_CONVERSATION_STATUSES,
  AUTOMATION_LEAD_STATUSES,
  AUTOMATION_LIMITS,
  AUTOMATION_PRIORITIES,
  AUTOMATION_SNOOZE_PRESETS,
  AUTOMATION_TRIGGERS,
  AUTOMATION_URGENCIES,
  automationRuleInputSchema,
  type AutomationAction,
  type AutomationCondition,
  type AutomationConditionField,
  type AutomationConditionOperator,
  type AutomationConversationStatus,
  type AutomationLeadStatus,
  type AutomationPriority,
  type AutomationRuleInput,
  type AutomationSnoozePreset,
  type AutomationTrigger,
  type AutomationUrgency,
} from "@/features/automations/types";
import {
  deleteAutomationRule,
  listAutomationRules,
  saveAutomationRule,
  type AutomationMemberOption,
  type AutomationRuleRow,
  type AutomationRulesResult,
} from "@/features/automations/server-fn";
import { TRADE_VERTICALS } from "@/lib/brand";
import { cn } from "@/lib/utils";

const AUTOMATION_QUERY_KEY = ["automations", "rules"] as const;

const TRIGGER_LABELS: Record<AutomationTrigger, string> = {
  MESSAGE_RECEIVED: "New message",
  CONVERSATION_CREATED: "New conversation",
  LEAD_CAPTURED: "Lead captured",
  CONVERSATION_ESCALATED: "Conversation escalated",
};

const CONDITION_FIELD_LABELS: Record<AutomationConditionField, string> = {
  message: "Message",
  priority: "Priority",
  status: "Conversation status",
  label: "Label",
  contact_urgency: "Lead urgency",
  contact_source: "Lead source",
  lead_status: "Lead status",
  trade: "Workspace trade",
  first_message: "First message",
  outside_business_hours: "Outside business hours",
};

const OPERATOR_LABELS: Record<AutomationConditionOperator, string> = {
  contains: "Contains",
  not_contains: "Doesn't contain",
  equals: "Equals",
  not_equals: "Doesn't equal",
};

const ACTION_TYPE_LABELS: Record<AutomationAction["type"], string> = {
  add_label: "Add label",
  remove_label: "Remove label",
  set_priority: "Set priority",
  assign_member: "Assign teammate",
  snooze: "Snooze conversation",
  set_status: "Set conversation status",
  pause_ai: "Pause or resume Spark",
  send_message: "Reply to customer",
  notify: "Notify team",
  escalate: "Escalate conversation",
  set_lead_status: "Set lead status",
  set_urgency: "Set lead urgency",
  add_tag: "Add tag",
};

const PRIORITY_LABELS: Record<AutomationPriority, string> = {
  LOW: "Low",
  NORMAL: "Normal",
  HIGH: "High",
  URGENT: "Urgent",
};

const SNOOZE_LABELS: Record<AutomationSnoozePreset, string> = {
  "one-hour": "In 1 hour",
  "four-hours": "In 4 hours",
  "tomorrow-morning": "Tomorrow morning",
  "next-monday": "Next Monday",
};

const CONVERSATION_STATUS_LABELS: Record<AutomationConversationStatus, string> = {
  OPEN: "Open",
  CLOSED: "Closed",
};

const LEAD_STATUS_LABELS: Record<AutomationLeadStatus, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  BOOKED: "Booked",
  WON: "Won",
  LOST: "Lost",
};

const URGENCY_LABELS: Record<AutomationUrgency, string> = {
  LOW: "Low",
  NORMAL: "Normal",
  URGENT: "Urgent",
  EMERGENCY: "Emergency",
};

const CONTACT_URGENCIES = ["LOW", "NORMAL", "HIGH", "URGENT", "EMERGENCY"] as const;
type ContactUrgency = (typeof CONTACT_URGENCIES)[number];

const CONTACT_URGENCY_LABELS: Record<ContactUrgency, string> = {
  LOW: "Low",
  NORMAL: "Normal",
  HIGH: "High",
  URGENT: "Urgent",
  EMERGENCY: "Emergency",
};

const CONVERSATION_STATUS_FILTER_VALUES = ["OPEN", "ASSIGNED", "ESCALATED", "CLOSED"] as const;
type ConversationStatusFilter = (typeof CONVERSATION_STATUS_FILTER_VALUES)[number];

const CONVERSATION_STATUS_FILTER_LABELS: Record<ConversationStatusFilter, string> = {
  OPEN: "Open",
  ASSIGNED: "Assigned",
  ESCALATED: "Escalated",
  CLOSED: "Closed",
};

const TRADE_LABELS: Record<(typeof TRADE_VERTICALS)[number], string> = {
  ROOFING: "Roofing",
  HVAC: "HVAC",
  PLUMBING: "Plumbing",
  ELECTRICAL: "Electrical",
  GENERAL_SERVICE: "General service",
};

const BOOLEAN_OPTIONS = [
  { value: "true", label: "Yes" },
  { value: "false", label: "No" },
] as const;

const CONDITION_PLACEHOLDERS: Partial<Record<AutomationConditionField, string>> = {
  message: "Message text",
  label: "Label name",
  contact_source: "Lead source",
};

const FIELD_LABEL_CLASS = "mb-1.5 block text-xs font-medium text-muted-foreground";
const CONTROL_BASE_CLASS =
  "min-h-11 w-full min-w-0 rounded-lg px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-10 sm:text-sm";
const TEXTAREA_BASE_CLASS =
  "min-h-16 w-full min-w-0 rounded-lg px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm";
const ICON_BUTTON_CLASS =
  "flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-muted hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-9 sm:min-w-9";

function TextControl({ className, ...props }: ComponentProps<"input">) {
  return <input {...props} className={cn(CONTROL_BASE_CLASS, "bg-muted", className)} />;
}

function TextAreaControl({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea {...props} className={cn(TEXTAREA_BASE_CLASS, "bg-muted", className)} />;
}

type SelectOption = { value: string; label: string };

function SelectControl({
  className,
  options,
  value,
  onValueChange,
  placeholder,
  id,
  "aria-label": ariaLabel,
  disabled,
}: {
  className?: string;
  options: readonly SelectOption[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  id?: string;
  "aria-label"?: string;
  disabled?: boolean;
}) {
  return (
    <Select
      value={value}
      items={options}
      onValueChange={(next) => {
        if (typeof next === "string") onValueChange(next);
      }}
    >
      <SelectTrigger
        id={id}
        aria-label={ariaLabel}
        disabled={disabled}
        className={cn(
          "h-11 w-full min-w-0 rounded-lg border-0 bg-muted px-3 text-base shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-11 sm:text-sm",
          className,
        )}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="max-h-72 rounded-lg bg-muted ring-0">
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="focus:bg-foreground/10 focus:text-foreground"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function toOptions<T extends string>(values: readonly T[], labels: Record<T, string>) {
  return values.map((value) => ({ value, label: labels[value] }));
}

function conditionValueOptions(field: AutomationConditionField) {
  switch (field) {
    case "priority":
      return toOptions(AUTOMATION_PRIORITIES, PRIORITY_LABELS);
    case "status":
      return toOptions(CONVERSATION_STATUS_FILTER_VALUES, CONVERSATION_STATUS_FILTER_LABELS);
    case "contact_urgency":
      return toOptions(CONTACT_URGENCIES, CONTACT_URGENCY_LABELS);
    case "lead_status":
      return toOptions(AUTOMATION_LEAD_STATUSES, LEAD_STATUS_LABELS);
    case "trade":
      return toOptions(TRADE_VERTICALS, TRADE_LABELS);
    case "first_message":
    case "outside_business_hours":
      return BOOLEAN_OPTIONS.map((option) => ({ value: option.value, label: option.label }));
    default:
      return null;
  }
}

function operatorsForField(field: AutomationConditionField): AutomationConditionOperator[] {
  return field === "message" || field === "label"
    ? [...AUTOMATION_CONDITION_OPERATORS]
    : ["equals", "not_equals"];
}

function defaultConditionValue(field: AutomationConditionField): string {
  switch (field) {
    case "priority":
      return "NORMAL";
    case "status":
      return "OPEN";
    case "contact_urgency":
      return "NORMAL";
    case "lead_status":
      return "NEW";
    case "trade":
      return "GENERAL_SERVICE";
    case "first_message":
    case "outside_business_hours":
      return "true";
    default:
      return "";
  }
}

function createDefaultAction(type: AutomationAction["type"], memberId: string): AutomationAction {
  switch (type) {
    case "add_label":
      return { type: "add_label", label: "" };
    case "remove_label":
      return { type: "remove_label", label: "" };
    case "set_priority":
      return { type: "set_priority", priority: "HIGH" };
    case "assign_member":
      return { type: "assign_member", memberId };
    case "snooze":
      return { type: "snooze", preset: "one-hour" };
    case "set_status":
      return { type: "set_status", status: "OPEN" };
    case "pause_ai":
      return { type: "pause_ai", paused: true };
    case "send_message":
      return { type: "send_message", message: "" };
    case "notify":
      return { type: "notify" };
    case "escalate":
      return { type: "escalate" };
    case "set_lead_status":
      return { type: "set_lead_status", status: "CONTACTED" };
    case "set_urgency":
      return { type: "set_urgency", urgency: "URGENT" };
    case "add_tag":
      return { type: "add_tag", tag: "" };
  }
}

function normalizeAction(action: AutomationAction): AutomationAction {
  switch (action.type) {
    case "add_label":
      return { type: "add_label", label: action.label.trim() };
    case "remove_label":
      return { type: "remove_label", label: action.label.trim() };
    case "set_priority":
      return { type: "set_priority", priority: action.priority };
    case "assign_member":
      return { type: "assign_member", memberId: action.memberId.trim() };
    case "snooze":
      return { type: "snooze", preset: action.preset };
    case "set_status":
      return { type: "set_status", status: action.status };
    case "pause_ai":
      return { type: "pause_ai", paused: action.paused };
    case "send_message":
      return { type: "send_message", message: action.message.trim() };
    case "notify": {
      const title = action.title?.trim() ?? "";
      const body = action.body?.trim() ?? "";
      return {
        type: "notify",
        ...(title ? { title } : {}),
        ...(body ? { body } : {}),
      };
    }
    case "escalate":
      return { type: "escalate" };
    case "set_lead_status":
      return { type: "set_lead_status", status: action.status };
    case "set_urgency":
      return { type: "set_urgency", urgency: action.urgency };
    case "add_tag":
      return { type: "add_tag", tag: action.tag.trim() };
  }
}

type AutomationRuleDraft = {
  id?: string;
  name: string;
  trigger: AutomationTrigger;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  active: boolean;
};

function ConditionValueControl({
  condition,
  index,
  onChange,
}: {
  condition: AutomationCondition;
  index: number;
  onChange: (condition: AutomationCondition) => void;
}) {
  const ariaLabel = `Condition ${index + 1} value`;
  const options = conditionValueOptions(condition.field);
  if (options) {
    return (
      <SelectControl
        aria-label={ariaLabel}
        value={condition.value}
        options={options}
        onValueChange={(value) => onChange({ ...condition, value })}
      />
    );
  }
  return (
    <TextControl
      aria-label={ariaLabel}
      value={condition.value}
      maxLength={AUTOMATION_LIMITS.textValueMax}
      placeholder={CONDITION_PLACEHOLDERS[condition.field] ?? "Value"}
      onChange={(event) => onChange({ ...condition, value: event.target.value })}
    />
  );
}

function ActionFields({
  action,
  index,
  members,
  onChange,
}: {
  action: AutomationAction;
  index: number;
  members: AutomationMemberOption[];
  onChange: (action: AutomationAction) => void;
}) {
  const label = `Action ${index + 1}`;
  switch (action.type) {
    case "add_label":
      return (
        <TextControl
          aria-label={`${label} label`}
          value={action.label}
          maxLength={AUTOMATION_LIMITS.labelMax}
          placeholder="Label name"
          onChange={(event) => onChange({ type: "add_label", label: event.target.value })}
        />
      );
    case "remove_label":
      return (
        <TextControl
          aria-label={`${label} label`}
          value={action.label}
          maxLength={AUTOMATION_LIMITS.labelMax}
          placeholder="Label name"
          onChange={(event) => onChange({ type: "remove_label", label: event.target.value })}
        />
      );
    case "set_priority":
      return (
        <SelectControl
          aria-label={`${label} priority`}
          value={action.priority}
          options={toOptions(AUTOMATION_PRIORITIES, PRIORITY_LABELS)}
          onValueChange={(value) =>
            onChange({ type: "set_priority", priority: value as AutomationPriority })
          }
        />
      );
    case "assign_member": {
      const includesSelected = members.some((member) => member.id === action.memberId);
      return (
        <SelectControl
          aria-label={`${label} teammate`}
          value={action.memberId}
          placeholder="Select teammate"
          options={[
            ...(!includesSelected && action.memberId
              ? [{ value: action.memberId, label: "Unavailable teammate" }]
              : []),
            ...members.map((member) => ({ value: member.id, label: member.name })),
          ]}
          onValueChange={(value) => onChange({ type: "assign_member", memberId: value })}
        />
      );
    }
    case "snooze":
      return (
        <SelectControl
          aria-label={`${label} snooze duration`}
          value={action.preset}
          options={toOptions(AUTOMATION_SNOOZE_PRESETS, SNOOZE_LABELS)}
          onValueChange={(value) =>
            onChange({ type: "snooze", preset: value as AutomationSnoozePreset })
          }
        />
      );
    case "set_status":
      return (
        <SelectControl
          aria-label={`${label} conversation status`}
          value={action.status}
          options={toOptions(AUTOMATION_CONVERSATION_STATUSES, CONVERSATION_STATUS_LABELS)}
          onValueChange={(value) =>
            onChange({
              type: "set_status",
              status: value as AutomationConversationStatus,
            })
          }
        />
      );
    case "pause_ai":
      return (
        <div className="flex min-h-11 items-center gap-2 sm:min-h-10">
          <Switch
            aria-label={`${label} pause AI`}
            className="after:-inset-y-[13px]"
            checked={action.paused}
            onCheckedChange={(checked) => onChange({ type: "pause_ai", paused: checked })}
          />
          <span className="text-sm text-foreground">
            {action.paused ? "Pause Spark" : "Resume Spark"}
          </span>
        </div>
      );
    case "send_message":
      return (
        <TextAreaControl
          aria-label={`${label} message`}
          value={action.message}
          maxLength={AUTOMATION_LIMITS.messageMax}
          rows={2}
          placeholder="Message to customer"
          onChange={(event) => onChange({ type: "send_message", message: event.target.value })}
        />
      );
    case "notify":
      return (
        <div className="grid gap-2 sm:grid-cols-2">
          <TextControl
            aria-label={`${label} notification title`}
            value={action.title ?? ""}
            maxLength={AUTOMATION_LIMITS.notifyMax}
            placeholder="Title"
            onChange={(event) =>
              onChange({
                type: "notify",
                title: event.target.value,
                body: action.body ?? "",
              })
            }
          />
          <TextControl
            aria-label={`${label} notification body`}
            value={action.body ?? ""}
            maxLength={AUTOMATION_LIMITS.notifyMax}
            placeholder="Body"
            onChange={(event) =>
              onChange({
                type: "notify",
                title: action.title ?? "",
                body: event.target.value,
              })
            }
          />
        </div>
      );
    case "escalate":
      return null;
    case "set_lead_status":
      return (
        <SelectControl
          aria-label={`${label} lead status`}
          value={action.status}
          options={toOptions(AUTOMATION_LEAD_STATUSES, LEAD_STATUS_LABELS)}
          onValueChange={(value) =>
            onChange({
              type: "set_lead_status",
              status: value as AutomationLeadStatus,
            })
          }
        />
      );
    case "set_urgency":
      return (
        <SelectControl
          aria-label={`${label} lead urgency`}
          value={action.urgency}
          options={toOptions(AUTOMATION_URGENCIES, URGENCY_LABELS)}
          onValueChange={(value) =>
            onChange({ type: "set_urgency", urgency: value as AutomationUrgency })
          }
        />
      );
    case "add_tag":
      return (
        <TextControl
          aria-label={`${label} tag`}
          value={action.tag}
          maxLength={AUTOMATION_LIMITS.labelMax}
          placeholder="Tag name"
          onChange={(event) => onChange({ type: "add_tag", tag: event.target.value })}
        />
      );
  }
}

export function AutomationSettingsSection() {
  const queryClient = useQueryClient();
  const [editor, setEditor] = useState<AutomationRuleDraft | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AutomationRuleRow | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const editorOpen = editor !== null;
  const editorId = editor?.id;
  useEffect(() => {
    if (editorOpen) nameInputRef.current?.focus();
  }, [editorOpen, editorId]);

  const query = useQuery({
    queryKey: AUTOMATION_QUERY_KEY,
    queryFn: () => listAutomationRules(),
  });

  const rules = query.data?.rules ?? [];
  const members = query.data?.members ?? [];
  const canManage = query.data?.canManage ?? false;

  const toggleMutation = useMutation({
    mutationFn: ({ rule, active }: { rule: AutomationRuleRow; active: boolean }) =>
      saveAutomationRule({
        data: {
          id: rule.id,
          name: rule.name,
          trigger: rule.trigger,
          conditions: rule.conditions,
          actions: rule.actions,
          active,
        },
      }),
    onMutate: async ({ rule, active }) => {
      await queryClient.cancelQueries({ queryKey: AUTOMATION_QUERY_KEY });
      const previous = queryClient.getQueryData<AutomationRulesResult>(AUTOMATION_QUERY_KEY);
      if (previous) {
        queryClient.setQueryData<AutomationRulesResult>(AUTOMATION_QUERY_KEY, {
          ...previous,
          rules: previous.rules.map((item) => (item.id === rule.id ? { ...item, active } : item)),
        });
      }
      return { previous };
    },
    onError: (error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData<AutomationRulesResult>(AUTOMATION_QUERY_KEY, context.previous);
      }
      toast.error(error instanceof Error ? error.message : "Could not update automation.");
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: AUTOMATION_QUERY_KEY });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAutomationRule({ data: { id } }),
    onSuccess: async (_result, id) => {
      setEditor((current) => (current?.id === id ? null : current));
      toast.success("Automation deleted.");
      await queryClient.invalidateQueries({ queryKey: AUTOMATION_QUERY_KEY });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not delete automation.");
    },
  });

  const saveMutation = useMutation({
    mutationFn: (input: AutomationRuleInput) => saveAutomationRule({ data: input }),
    onSuccess: async (_saved, input) => {
      toast.success(input.id ? "Automation updated." : "Automation created.");
      setEditor(null);
      setFormError(null);
      await queryClient.invalidateQueries({ queryKey: AUTOMATION_QUERY_KEY });
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : "Could not save automation.";
      setFormError(message);
      toast.error(message);
    },
  });

  function updateDraft(updater: (draft: AutomationRuleDraft) => AutomationRuleDraft) {
    setEditor((current) => (current ? updater(current) : current));
    setFormError(null);
  }

  function openNewEditor() {
    if (!canManage) return;
    setEditor({
      name: "",
      trigger: "MESSAGE_RECEIVED",
      conditions: [{ field: "message", operator: "contains", value: "" }],
      actions: [{ type: "add_label", label: "" }],
      active: true,
    });
    setFormError(null);
  }

  function openEditEditor(rule: AutomationRuleRow) {
    if (!canManage) return;
    setEditor({
      id: rule.id,
      name: rule.name,
      trigger: rule.trigger,
      conditions: rule.conditions.map((condition) => ({ ...condition })),
      actions: rule.actions.map((action) => ({ ...action })),
      active: rule.active,
    });
    setFormError(null);
  }

  function closeEditor() {
    setEditor(null);
    setFormError(null);
  }

  function handleDelete(rule: AutomationRuleRow) {
    if (!canManage) return;
    setPendingDelete(rule);
  }

  function addCondition() {
    updateDraft((draft) =>
      draft.conditions.length >= AUTOMATION_LIMITS.maxConditions
        ? draft
        : {
            ...draft,
            conditions: [
              ...draft.conditions,
              { field: "message", operator: "contains", value: "" },
            ],
          },
    );
  }

  function updateCondition(index: number, next: AutomationCondition) {
    updateDraft((draft) => ({
      ...draft,
      conditions: draft.conditions.map((condition, position) =>
        position === index ? next : condition,
      ),
    }));
  }

  function changeConditionField(index: number, field: AutomationConditionField) {
    updateDraft((draft) => ({
      ...draft,
      conditions: draft.conditions.map((condition, position) => {
        if (position !== index) return condition;
        const operators = operatorsForField(field);
        return {
          field,
          operator: operators.includes(condition.operator) ? condition.operator : "equals",
          value: defaultConditionValue(field),
        };
      }),
    }));
  }

  function removeCondition(index: number) {
    updateDraft((draft) => ({
      ...draft,
      conditions: draft.conditions.filter((_condition, position) => position !== index),
    }));
  }

  function addAction() {
    updateDraft((draft) =>
      draft.actions.length >= AUTOMATION_LIMITS.maxActions
        ? draft
        : {
            ...draft,
            actions: [...draft.actions, createDefaultAction("add_label", members[0]?.id ?? "")],
          },
    );
  }

  function changeActionType(index: number, type: AutomationAction["type"]) {
    updateDraft((draft) => ({
      ...draft,
      actions: draft.actions.map((action, position) =>
        position === index ? createDefaultAction(type, members[0]?.id ?? "") : action,
      ),
    }));
  }

  function updateAction(index: number, next: AutomationAction) {
    updateDraft((draft) => ({
      ...draft,
      actions: draft.actions.map((action, position) => (position === index ? next : action)),
    }));
  }

  function removeAction(index: number) {
    updateDraft((draft) => ({
      ...draft,
      actions: draft.actions.filter((_action, position) => position !== index),
    }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || !canManage) return;
    const payload = {
      ...(editor.id ? { id: editor.id } : {}),
      name: editor.name.trim(),
      trigger: editor.trigger,
      conditions: editor.conditions.map((condition) => ({
        field: condition.field,
        operator: condition.operator,
        value: condition.value.trim(),
      })),
      actions: editor.actions.map(normalizeAction),
      active: editor.active,
    };
    const parsed = automationRuleInputSchema.safeParse(payload);
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? "Check the rule details.";
      setFormError(message);
      toast.error(message);
      return;
    }
    setFormError(null);
    saveMutation.mutate(parsed.data);
  }

  return (
    <section aria-labelledby="settings-automations-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2
            id="settings-automations-heading"
            className="font-display text-lg font-semibold tracking-tight text-foreground"
          >
            Automations
          </h2>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {rules.length}
          </span>
        </div>
        {canManage ? (
          <Button
            type="button"
            size="sm"
            onClick={openNewEditor}
            className="min-h-11 px-3.5 sm:min-h-9"
          >
            <Plus className="size-4" aria-hidden="true" />
            New rule
          </Button>
        ) : null}
      </div>

      {editor && canManage ? (
        <form
          onSubmit={handleSubmit}
          aria-busy={saveMutation.isPending || undefined}
          className="mt-3 rounded-xl bg-surface-subtle p-4 sm:p-5"
        >
          <h3 className="font-display text-base font-semibold tracking-tight text-foreground">
            {editor.id ? "Edit rule" : "New rule"}
          </h3>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="automation-rule-name" className={FIELD_LABEL_CLASS}>
                Name
              </label>
              <TextControl
                ref={nameInputRef}
                id="automation-rule-name"
                value={editor.name}
                maxLength={AUTOMATION_LIMITS.nameMax}
                placeholder="Rule name"
                onChange={(event) =>
                  updateDraft((draft) => ({ ...draft, name: event.target.value }))
                }
              />
            </div>
            <div>
              <label htmlFor="automation-rule-trigger" className={FIELD_LABEL_CLASS}>
                Trigger
              </label>
              <SelectControl
                id="automation-rule-trigger"
                value={editor.trigger}
                options={toOptions(AUTOMATION_TRIGGERS, TRIGGER_LABELS)}
                onValueChange={(value) =>
                  updateDraft((draft) => ({
                    ...draft,
                    trigger: value as AutomationTrigger,
                  }))
                }
              />
            </div>
          </div>

          <div className="mt-4 flex min-h-11 items-center justify-between gap-3">
            <label htmlFor="automation-rule-active" className="text-sm text-foreground">
              Active
            </label>
            <Switch
              id="automation-rule-active"
              className="after:-inset-y-[13px]"
              checked={editor.active}
              onCheckedChange={(checked) => updateDraft((draft) => ({ ...draft, active: checked }))}
            />
          </div>

          <fieldset className="mt-4 min-w-0">
            <legend className={FIELD_LABEL_CLASS}>Conditions</legend>
            <div className="space-y-2">
              {editor.conditions.map((condition, index) => (
                <div
                  key={index}
                  className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto] sm:items-center"
                >
                  <SelectControl
                    aria-label={`Condition ${index + 1} field`}
                    value={condition.field}
                    options={toOptions(AUTOMATION_CONDITION_FIELDS, CONDITION_FIELD_LABELS)}
                    onValueChange={(value) =>
                      changeConditionField(index, value as AutomationConditionField)
                    }
                  />
                  <SelectControl
                    aria-label={`Condition ${index + 1} operator`}
                    value={condition.operator}
                    options={toOptions(operatorsForField(condition.field), OPERATOR_LABELS)}
                    onValueChange={(value) =>
                      updateCondition(index, {
                        ...condition,
                        operator: value as AutomationConditionOperator,
                      })
                    }
                  />
                  <ConditionValueControl
                    condition={condition}
                    index={index}
                    onChange={(next) => updateCondition(index, next)}
                  />
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <button
                          type="button"
                          aria-label={`Remove condition ${index + 1}`}
                          onClick={() => removeCondition(index)}
                          className={cn(ICON_BUTTON_CLASS, "justify-self-end")}
                        >
                          <X className="size-4" aria-hidden="true" />
                        </button>
                      }
                    />
                    <TooltipContent side="top">Remove condition</TooltipContent>
                  </Tooltip>
                </div>
              ))}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={addCondition}
                disabled={editor.conditions.length >= AUTOMATION_LIMITS.maxConditions}
                className="min-h-11 px-3 sm:min-h-9"
              >
                <Plus className="size-4" aria-hidden="true" />
                Add condition
              </Button>
            </div>
          </fieldset>

          <fieldset className="mt-4 min-w-0">
            <legend className={FIELD_LABEL_CLASS}>Actions</legend>
            <div className="space-y-2">
              {editor.actions.map((action, index) => (
                <div key={index} className="flex flex-col gap-2 sm:flex-row sm:items-start">
                  <div className="sm:w-48 sm:shrink-0">
                    <SelectControl
                      aria-label={`Action ${index + 1} type`}
                      value={action.type}
                      options={toOptions(AUTOMATION_ACTION_TYPES, ACTION_TYPE_LABELS)}
                      onValueChange={(value) =>
                        changeActionType(index, value as AutomationAction["type"])
                      }
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <ActionFields
                      action={action}
                      index={index}
                      members={members}
                      onChange={(next) => updateAction(index, next)}
                    />
                  </div>
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <button
                          type="button"
                          aria-label={`Remove action ${index + 1}`}
                          onClick={() => removeAction(index)}
                          className={cn(ICON_BUTTON_CLASS, "self-end sm:self-auto")}
                        >
                          <X className="size-4" aria-hidden="true" />
                        </button>
                      }
                    />
                    <TooltipContent side="top">Remove action</TooltipContent>
                  </Tooltip>
                </div>
              ))}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={addAction}
                disabled={editor.actions.length >= AUTOMATION_LIMITS.maxActions}
                className="min-h-11 px-3 sm:min-h-9"
              >
                <Plus className="size-4" aria-hidden="true" />
                Add action
              </Button>
            </div>
          </fieldset>

          <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
            {formError ? (
              <p role="alert" className="mr-auto text-xs text-destructive">
                {formError}
              </p>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              onClick={closeEditor}
              disabled={saveMutation.isPending}
              className="min-h-11 px-4 sm:min-h-10"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saveMutation.isPending}
              className="min-h-11 px-4 sm:min-h-10"
            >
              {saveMutation.isPending ? (
                <Loader2
                  className="size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : null}
              {editor.id ? "Save changes" : "Create rule"}
            </Button>
          </div>
        </form>
      ) : null}

      <div className="mt-3 rounded-xl bg-surface-subtle p-4 sm:p-5">
        {query.isLoading ? (
          <output className="flex items-center justify-center py-6 text-muted-foreground">
            <Loader2
              className="size-4 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            <span className="sr-only">Loading automations</span>
          </output>
        ) : query.isError ? (
          <div role="alert" className="flex flex-col items-center py-4 text-center">
            <p className="text-sm font-medium text-destructive">Could not load automations.</p>
            <Button
              type="button"
              variant="ghost"
              onClick={() => void query.refetch()}
              className="mt-2 min-h-11 px-4 text-xs font-medium sm:min-h-9"
            >
              Try again
            </Button>
          </div>
        ) : rules.length === 0 ? (
          <div className="py-2 text-sm text-muted-foreground">No automations yet.</div>
        ) : (
          <div className="-mx-2 space-y-0.5">
            {rules.map((rule) => (
              <div
                key={rule.id}
                className="flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 transition-[background-color] duration-150 ease-out hover:bg-muted"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="truncate text-sm font-medium text-foreground">
                      {rule.name}
                    </span>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {TRIGGER_LABELS[rule.trigger]}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {rule.conditions.length}{" "}
                    {rule.conditions.length === 1 ? "condition" : "conditions"} ·{" "}
                    {rule.actions.length} {rule.actions.length === 1 ? "action" : "actions"}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  {canManage ? (
                    <>
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <button
                              type="button"
                              aria-label={`Edit ${rule.name}`}
                              onClick={() => openEditEditor(rule)}
                              className={ICON_BUTTON_CLASS}
                            >
                              <Pencil className="size-4" aria-hidden="true" />
                            </button>
                          }
                        />
                        <TooltipContent side="top">Edit rule</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <button
                              type="button"
                              aria-label={`Delete ${rule.name}`}
                              onClick={() => handleDelete(rule)}
                              disabled={deleteMutation.isPending}
                              className={cn(ICON_BUTTON_CLASS, "hover:text-destructive")}
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </button>
                          }
                        />
                        <TooltipContent side="top">Delete rule</TooltipContent>
                      </Tooltip>
                    </>
                  ) : null}
                  <Switch
                    aria-label={`Enable ${rule.name}`}
                    className="after:-inset-y-[13px]"
                    checked={rule.active}
                    disabled={!canManage || toggleMutation.isPending}
                    onCheckedChange={(checked) => toggleMutation.mutate({ rule, active: checked })}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={pendingDelete ? `Delete "${pendingDelete.name}"?` : "Delete automation?"}
        description="This rule will stop running on new conversations."
        confirmLabel="Delete"
        destructive
        pending={deleteMutation.isPending}
        onConfirm={() => {
          if (!pendingDelete) return;
          deleteMutation.mutate(pendingDelete.id, {
            onSettled: () => setPendingDelete(null),
          });
        }}
      />
    </section>
  );
}
