import { format, formatDistanceToNowStrict, isToday, isYesterday } from "date-fns";

const STATUS_LABELS: Record<string, string> = {
  OPEN: "Open",
  ASSIGNED: "Assigned",
  ESCALATED: "Escalated",
  CLOSED: "Closed",
  PENDING: "Pending",
  RESOLVED: "Resolved",
  LOW: "Low",
  NORMAL: "Normal",
  HIGH: "High",
  URGENT: "Urgent",
  NEW: "New",
  CONTACTED: "Contacted",
  QUALIFIED: "Qualified",
  WON: "Won",
  LOST: "Lost",
  OWNER: "Owner",
  MEMBER: "Member",
};

export const TRADE_LABELS: Record<string, string> = {
  ROOFING: "Roofing",
  HVAC: "HVAC",
  PLUMBING: "Plumbing",
  ELECTRICAL: "Electrical",
  GENERAL_SERVICE: "Home Service",
};

export function formatEnumLabel(value: string | null | undefined): string {
  if (!value) return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  const mapped = STATUS_LABELS[trimmed] ?? STATUS_LABELS[trimmed.toUpperCase()];
  if (mapped) return mapped;
  return trimmed
    .replace(/[._-]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const diffMs = Date.now() - date.getTime();
  if (diffMs < 60_000) return "now";
  if (isToday(date)) {
    return formatDistanceToNowStrict(date)
      .replace(/^(\d+) seconds?$/, "$1s")
      .replace(/^(\d+) minutes?$/, "$1m")
      .replace(/^(\d+) hours?$/, "$1h");
  }
  if (isYesterday(date)) return "Yesterday";
  if (date.getFullYear() === new Date().getFullYear()) return format(date, "MMM d");
  return format(date, "MMM d, yyyy");
}

export function formatDayLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(date, "MMMM d, yyyy");
}

export function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return format(date, "h:mm a");
}

export function isFutureIso(iso: string | null | undefined): boolean {
  if (!iso) return false;
  const time = new Date(iso).getTime();
  return !Number.isNaN(time) && time > Date.now();
}

export function formatSnoozeUntil(
  iso: string | null | undefined,
  timezone?: string | null,
): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  let validTimezone: string | undefined;
  if (timezone) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: timezone });
      validTimezone = timezone;
    } catch {
      validTimezone = undefined;
    }
  }
  return new Intl.DateTimeFormat("en-US", {
    ...(validTimezone ? { timeZone: validTimezone } : {}),
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatLocalTime(timezone: string | null | undefined): string | null {
  if (!timezone) return null;
  try {
    return new Intl.DateTimeFormat(undefined, {
      timeZone: timezone,
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date());
  } catch {
    return null;
  }
}

const ATTACHMENT_PATH_PREFIX = "/api/files/";

export function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value.startsWith(ATTACHMENT_PATH_PREFIX) && !value.includes("\\")) return value;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.href;
  } catch {
    return null;
  }
}

export function getHostname(value: string | null | undefined): string | null {
  const safeUrl = safeHttpUrl(value);
  if (!safeUrl) return null;
  try {
    return new URL(safeUrl).hostname.replace(/^www\./i, "");
  } catch {
    return null;
  }
}

const IMAGE_EXTENSIONS = /\.(png|jpe?g|gif|webp|avif|bmp)(\?.*)?$/i;

export function isImageFile(fileName: string, fileUrl: string): boolean {
  return IMAGE_EXTENSIONS.test(fileName) || IMAGE_EXTENSIONS.test(fileUrl);
}

export function humanizeFieldKey(key: string): string {
  const spaced = key
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .trim();
  if (!spaced) return key;
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export function getUrgencyBadge(input: {
  status: string;
  priority: string;
  contactUrgency: string;
}): string | null {
  if (input.status === "ESCALATED") return "Escalated";
  if (input.priority === "URGENT" || input.contactUrgency === "URGENT") return "Urgent";
  if (input.priority === "HIGH" || input.contactUrgency === "HIGH") return "High";
  return null;
}

export function getUrgencyTone(value: string | null | undefined): "tag" | "muted" {
  const normalized = (value ?? "").toUpperCase();
  return normalized === "HIGH" || normalized === "URGENT" ? "tag" : "muted";
}
