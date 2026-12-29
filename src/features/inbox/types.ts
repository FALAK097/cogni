import type { MessageJson } from "@/features/conversations/server/conversation-service";
import type { SnoozePreset } from "@/features/conversations/snooze-schedule";
import type { MacroActions, MacroPriority } from "./macro-types";

export type { MessageJson };

export type InboxPriority = MacroPriority;

export type InboxBulkAction =
  | { action: "assign"; memberId: string | null }
  | { action: "add_label"; label: string }
  | { action: "remove_label"; label: string }
  | { action: "snooze"; snoozePreset: SnoozePreset }
  | { action: "close" }
  | { action: "reopen" }
  | { action: "set_priority"; priority: InboxPriority };

export const INBOX_FILTERS = [
  "all",
  "open",
  "unread",
  "unassigned",
  "mine",
  "closed",
  "snoozed",
] as const;
export type InboxFilter = (typeof INBOX_FILTERS)[number];

export function isInboxFilter(value: unknown): value is InboxFilter {
  return typeof value === "string" && (INBOX_FILTERS as readonly string[]).includes(value);
}

export const INBOX_CHANNELS = ["WIDGET", "DISCORD", "GCHAT", "SLACK", "TEAMS", "WHATSAPP"] as const;
export type InboxChannel = (typeof INBOX_CHANNELS)[number];

export function isInboxChannel(value: unknown): value is InboxChannel {
  return typeof value === "string" && (INBOX_CHANNELS as readonly string[]).includes(value);
}

export type InboxCounts = {
  total: number;
  all: number;
  unread: number;
  unassigned: number;
  mine: number;
  open: number;
  closed: number;
  snoozed: number;
  tickets: number;
};

export type InboxMember = {
  id: string;
  name: string;
  role: string;
};

export type InboxTicketSummary = {
  id: string;
  title: string;
  status: string;
  priority: string;
  assignedMemberId: string | null;
  dueAt: string | null;
};

export type InboxListItem = {
  id: string;
  contactId: string;
  contactName: string;
  contactEmail: string | null;
  contactAvatarUrl: string | null;
  status: string;
  aiPaused: boolean;
  priority: string;
  contactUrgency: string;
  assigneeName: string | null;
  assigneeId: string | null;
  unreadCount: number;
  lastUnreadVisitorMessageId: string | null;
  preview: string;
  lastMessageAt: string;
  channel: string;
  subject: string;
  labels: string[];
  ticket: InboxTicketSummary | null;
};

export type InboxListResponse = {
  conversations: InboxListItem[];
  counts: InboxCounts;
  pagination: {
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
  };
  currentMembershipId: string;
  currentRole: string;
  canApprove: boolean;
  workspaceTimezone: string;
  tradeVertical: string;
  members: InboxMember[];
};

export type InboxApproval = {
  id: string;
  actionType: string;
  riskLevel: string;
  summary: string;
  expiresAt: string;
  createdAt: string;
};

export type InboxVisitorSession = {
  id: string;
  hostname: string;
  pageUrl: string | null;
  referrer: string | null;
  language: string | null;
  timezone: string | null;
  country: string | null;
  city: string | null;
  browser: string | null;
  os: string | null;
  deviceType: string | null;
  createdAt: string;
  lastSeenAt: string;
};

export type InboxContactDetail = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  zipCode: string | null;
  urgency: string;
  leadStatus: string;
  serviceType: string | null;
  source: string;
  avatarUrl: string | null;
  tags: string[];
  customFields: Record<string, string>;
  createdAt: string;
  lastSeenAt: string | null;
};

export type InboxMacro = {
  id: string;
  name: string;
  content: string;
  actions: MacroActions;
  createdByMembershipId?: string | null;
};

export type InboxSavedView = {
  id: string;
  name: string;
  filter: InboxFilter;
  channel: string | null;
  assigneeFilter: string;
  labelFilter: string | null;
  createdByMembershipId: string | null;
};

export type InboxConversationDetail = {
  id: string;
  subject: string;
  status: string;
  priority: string;
  channel: string;
  aiPaused: boolean;
  snoozedUntil: string | null;
  createdAt: string;
  lastMessageAt: string;
  labels: string[];
  messages: MessageJson[];
  contact: InboxContactDetail;
  visitorSession: InboxVisitorSession | null;
  assignee: {
    id: string;
    name: string;
    role: string;
  } | null;
  assignedMemberId: string | null;
  widgetDisplayName: string;
  approvals: InboxApproval[];
  members: InboxMember[];
  macros: InboxMacro[];
  workspace: {
    id: string;
    name: string;
    timezone: string;
    tradeVertical: string;
  };
  currentMembershipId: string;
  currentUserName: string;
  canApprove: boolean;
  ticket: InboxTicketSummary | null;
  contactNotes: Array<{
    id: string;
    body: string;
    createdAt: string;
    authorName: string;
  }>;
};
