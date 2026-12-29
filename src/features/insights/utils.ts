import { format, parseISO } from "date-fns";

import { resolveAnalyticsDateRange } from "@/features/analytics/date-range";

export type InsightsFilter = { range?: InsightsRange; from?: string; to?: string };

export function validCustomDates(from: string, to: string) {
  try {
    resolveAnalyticsDateRange(from, to, "UTC");
    return true;
  } catch {
    return false;
  }
}

export type InsightsRange = 7 | 30 | 90;

export const INSIGHTS_RANGES: readonly InsightsRange[] = [7, 30, 90];
export const DEFAULT_INSIGHTS_RANGE: InsightsRange = 30;
export const INSIGHTS_QUERY_KEY = ["insights"] as const;

export function parseInsightsRange(value: unknown): InsightsRange {
  const parsed = Number(value);
  return parsed === 7 || parsed === 30 || parsed === 90 ? parsed : DEFAULT_INSIGHTS_RANGE;
}

export function formatChangePercent(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const magnitude = Math.abs(value);
  const rounded = magnitude >= 100 ? String(Math.round(magnitude)) : magnitude.toFixed(1);
  const sign = value > 0 ? "+" : value < 0 ? "\u2212" : "";
  return `${sign}${rounded}%`;
}

export function formatCount(value: number): string {
  return new Intl.NumberFormat().format(value);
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

export function inboxConversationHref(conversationId: string): string {
  return `/inbox?c=${encodeURIComponent(conversationId)}`;
}
