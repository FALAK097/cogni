import { format, parseISO } from "date-fns";

import { resolveAnalyticsDateRange } from "@/features/analytics/date-range";

export type InsightsRange = 7 | 30 | 90;
export type InsightsTab = "overview" | "performance" | "quality" | "knowledge";

export type InsightsFilter = { range?: InsightsRange; from?: string; to?: string };
export type InsightsSearch = InsightsFilter & { tab?: InsightsTab };

export const INSIGHTS_RANGES: readonly InsightsRange[] = [7, 30, 90];
export const DEFAULT_INSIGHTS_RANGE: InsightsRange = 30;
export const INSIGHTS_QUERY_KEY = ["insights"] as const;

export const INSIGHTS_TABS: readonly { value: InsightsTab; label: string }[] = [
  { value: "overview", label: "Overview" },
  { value: "performance", label: "Performance" },
  { value: "quality", label: "Quality & Topics" },
  { value: "knowledge", label: "Knowledge & Gaps" },
];

export function validCustomDates(from: string, to: string) {
  try {
    resolveAnalyticsDateRange(from, to, "UTC");
    return true;
  } catch {
    return false;
  }
}

export function parseInsightsRange(value: unknown): InsightsRange {
  const parsed = Number(value);
  return parsed === 7 || parsed === 30 || parsed === 90 ? parsed : DEFAULT_INSIGHTS_RANGE;
}

export function parseInsightsTab(value: unknown): InsightsTab {
  if (value === "performance" || value === "quality" || value === "knowledge") return value;
  return "overview";
}

export function formatChangePercent(value: number): string {
  if (!Number.isFinite(value)) return "-";
  const magnitude = Math.abs(value);
  const rounded = magnitude >= 100 ? String(Math.round(magnitude)) : magnitude.toFixed(1);
  const sign = value > 0 ? "+" : value < 0 ? "\u2212" : "";
  return `${sign}${rounded}%`;
}

export function formatCount(value: number): string {
  return new Intl.NumberFormat().format(value);
}

export function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "0s";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.round(seconds % 60);
  if (minutes < 60) return `${minutes}m ${remainingSeconds}s`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
}

export function formatDayLabel(date: string): string {
  try {
    return format(parseISO(date), "MMM d");
  } catch {
    return date;
  }
}

export function formatAskedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function normalizeKnowledgeGapQuestion(question: string): string {
  return question
    .normalize("NFKC")
    .toLocaleLowerCase("en-US")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

/** Browser-side SHA-256 of the normalized question, matching the server helper. */
export async function hashKnowledgeGapQuestionClient(question: string): Promise<string> {
  const normalized = normalizeKnowledgeGapQuestion(question);
  const encoded = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  let hash = "";
  for (const byte of new Uint8Array(digest)) {
    hash += byte.toString(16).padStart(2, "0");
  }
  return hash;
}
