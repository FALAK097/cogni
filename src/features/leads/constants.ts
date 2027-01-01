export const LEAD_STATUSES = ["NEW", "CONTACTED", "BOOKED", "WON", "LOST"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_URGENCIES = ["LOW", "NORMAL", "HIGH", "URGENT", "EMERGENCY"] as const;
export type LeadUrgency = (typeof LEAD_URGENCIES)[number];

const LEAD_STATUS_LABELS: Record<string, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  BOOKED: "Booked",
  WON: "Won",
  LOST: "Lost",
};

const LEAD_URGENCY_LABELS: Record<string, string> = {
  LOW: "Low",
  NORMAL: "Normal",
  HIGH: "High",
  URGENT: "Urgent",
  EMERGENCY: "Emergency",
};

const LEAD_SOURCE_LABELS: Record<string, string> = {
  WIDGET: "Widget",
  DEMO: "Web chat",
  MANUAL: "Manual",
  API: "API",
  IMPORT: "Import",
};

export function humanizeToken(value: string): string {
  const normalized = value.trim();
  if (!normalized) return "-";
  const words = normalized.toLowerCase().replace(/[_-]+/g, " ").split(/\s+/).filter(Boolean);
  return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}

export function formatLeadStatus(status: string): string {
  return LEAD_STATUS_LABELS[status] ?? humanizeToken(status);
}

export function formatLeadUrgency(urgency: string): string {
  return LEAD_URGENCY_LABELS[urgency] ?? humanizeToken(urgency);
}

export function formatLeadSource(source: string): string {
  return LEAD_SOURCE_LABELS[source] ?? humanizeToken(source);
}

export function isUrgentLevel(urgency: string): boolean {
  return urgency === "URGENT" || urgency === "EMERGENCY";
}

export function isLeadUrgency(value: string): value is LeadUrgency {
  return (LEAD_URGENCIES as readonly string[]).includes(value);
}

export function isLeadStatus(value: string): value is LeadStatus {
  return (LEAD_STATUSES as readonly string[]).includes(value);
}

const RELATIVE_UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ["year", 365 * 24 * 60 * 60],
  ["month", 30 * 24 * 60 * 60],
  ["week", 7 * 24 * 60 * 60],
  ["day", 24 * 60 * 60],
  ["hour", 60 * 60],
  ["minute", 60],
];

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const date = new Date(iso);
  const time = date.getTime();
  if (Number.isNaN(time)) return "-";
  const seconds = Math.round((time - Date.now()) / 1000);
  const absolute = Math.abs(seconds);
  if (absolute < 60) return "Just now";
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  for (const [unit, unitSeconds] of RELATIVE_UNITS) {
    if (absolute >= unitSeconds) {
      return formatter.format(Math.round(seconds / unitSeconds), unit);
    }
  }
  return formatter.format(Math.round(seconds / 60), "minute");
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
