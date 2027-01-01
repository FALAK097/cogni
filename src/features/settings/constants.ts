import type { TradeVertical } from "@/lib/brand";

export type WorkspaceRole = "OWNER" | "MEMBER";

const ROLE_LABELS: Record<string, string> = {
  OWNER: "Owner",
  MEMBER: "Member",
};

export function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? "Member";
}

export function normalizeRoleValue(role: string): WorkspaceRole {
  return role === "OWNER" ? "OWNER" : "MEMBER";
}

export const TRADE_LABELS: Record<TradeVertical, string> = {
  ROOFING: "Roofing",
  HVAC: "HVAC",
  PLUMBING: "Plumbing",
  ELECTRICAL: "Electrical",
  GENERAL_SERVICE: "Home Service",
};

export const TIMEZONE_SUGGESTIONS: readonly string[] = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Phoenix",
  "America/Anchorage",
  "Pacific/Honolulu",
  "America/Toronto",
  "America/Vancouver",
  "America/Mexico_City",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Dublin",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Madrid",
  "Europe/Amsterdam",
  "Europe/Warsaw",
  "Europe/Athens",
  "Africa/Johannesburg",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Bangkok",
  "Asia/Singapore",
  "Asia/Hong_Kong",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Australia/Perth",
  "Australia/Brisbane",
  "Australia/Sydney",
  "Australia/Melbourne",
  "Pacific/Auckland",
];

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}
