import { z } from "zod";

export const MACRO_PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"] as const;
export type MacroPriority = (typeof MACRO_PRIORITIES)[number];

export const MACRO_SNOOZE_PRESETS = [
  "one-hour",
  "four-hours",
  "tomorrow-morning",
  "next-monday",
] as const;
export type MacroSnoozePreset = (typeof MACRO_SNOOZE_PRESETS)[number];

export type MacroActions = {
  addLabels?: string[];
  removeLabels?: string[];
  priority?: MacroPriority;
  snoozePreset?: MacroSnoozePreset;
  assignSelf?: boolean;
  close?: boolean;
  pauseAi?: boolean;
};

const macroLabelSchema = z.string().trim().min(1).max(40);

export const macroActionsSchema = z.object({
  addLabels: z.array(macroLabelSchema).max(10).optional(),
  removeLabels: z.array(macroLabelSchema).max(10).optional(),
  priority: z.enum(MACRO_PRIORITIES).optional(),
  snoozePreset: z.enum(MACRO_SNOOZE_PRESETS).optional(),
  assignSelf: z.boolean().optional(),
  close: z.boolean().optional(),
  pauseAi: z.boolean().optional(),
});

function isMacroPriority(value: unknown): value is MacroPriority {
  return typeof value === "string" && (MACRO_PRIORITIES as readonly string[]).includes(value);
}

function isMacroSnoozePreset(value: unknown): value is MacroSnoozePreset {
  return typeof value === "string" && (MACRO_SNOOZE_PRESETS as readonly string[]).includes(value);
}

function sanitizeLabels(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const label = entry.trim().toLowerCase();
    if (label.length < 1 || label.length > 40 || seen.has(label)) continue;
    seen.add(label);
    labels.push(label);
    if (labels.length >= 10) break;
  }
  return labels.length > 0 ? labels : undefined;
}

export function sanitizeMacroActions(input: unknown): MacroActions {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const raw = input as Record<string, unknown>;
  const actions: MacroActions = {};

  const addLabels = sanitizeLabels(raw.addLabels);
  if (addLabels) actions.addLabels = addLabels;
  const removeLabels = sanitizeLabels(raw.removeLabels);
  if (removeLabels) actions.removeLabels = removeLabels;
  if (isMacroPriority(raw.priority)) actions.priority = raw.priority;
  if (isMacroSnoozePreset(raw.snoozePreset)) actions.snoozePreset = raw.snoozePreset;
  if (raw.assignSelf === true) actions.assignSelf = true;
  if (raw.close === true) actions.close = true;
  if (raw.pauseAi === true) actions.pauseAi = true;

  return actions;
}

export function parseMacroActions(raw: string): MacroActions {
  if (!raw) return {};
  try {
    return sanitizeMacroActions(JSON.parse(raw) as unknown);
  } catch {
    return {};
  }
}

export function serializeMacroActions(actions: MacroActions | undefined): string {
  const sanitized = sanitizeMacroActions(actions ?? {});
  return Object.keys(sanitized).length > 0 ? JSON.stringify(sanitized) : "{}";
}

export function hasMacroActions(actions: MacroActions | undefined): boolean {
  const sanitized = sanitizeMacroActions(actions ?? {});
  return Object.keys(sanitized).length > 0;
}

const SNOOZE_LABELS: Record<MacroSnoozePreset, string> = {
  "one-hour": "In 1 hour",
  "four-hours": "In 4 hours",
  "tomorrow-morning": "Tomorrow morning",
  "next-monday": "Next Monday",
};

const PRIORITY_LABELS: Record<MacroPriority, string> = {
  LOW: "Low",
  NORMAL: "Normal",
  HIGH: "High",
  URGENT: "Urgent",
};

export function summarizeMacroActions(actions: MacroActions): string[] {
  const summary: string[] = [];
  if (actions.addLabels?.length) summary.push(`Add labels: ${actions.addLabels.join(", ")}`);
  if (actions.removeLabels?.length)
    summary.push(`Remove labels: ${actions.removeLabels.join(", ")}`);
  if (actions.priority) summary.push(`Priority: ${PRIORITY_LABELS[actions.priority]}`);
  if (actions.snoozePreset) summary.push(`Snooze: ${SNOOZE_LABELS[actions.snoozePreset]}`);
  if (actions.assignSelf) summary.push("Assign to me");
  if (actions.close) summary.push("Close");
  if (actions.pauseAi) summary.push("Pause Spark");
  return summary;
}
