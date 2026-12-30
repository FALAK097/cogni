import { randomUUID } from "node:crypto";
import { and, desc, eq, gt, isNull, lt, lte, ne, or, sql } from "drizzle-orm";

import { getDb } from "@/lib/db/client";
import { escapeLikePattern } from "@/lib/db/utils";
import {
  contact as contactTable,
  conversation as conversationTable,
  ticket as ticketTable,
  type contact,
  type contactNote,
  type conversation,
  type ticket,
  type user,
  type visitorSession,
  type widget,
  type workspaceMember,
} from "@/lib/db/schema";
import {
  appendConversationMessage,
  markVisitorMessagesAsRead,
  type MessageJson,
} from "./conversation-service";
import { encodeInboxCursor, type InboxCursor } from "../inbox-pagination";
import type { InboxChannel } from "@/features/inbox/types";
import { parseConversationLabels } from "@/features/conversations/server/labels";

const currentIsoSql = sql`strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`;

function getInboxConversationBaseCond(c: typeof conversationTable) {
  return sql`EXISTS (
    SELECT 1
    FROM json_each(CASE WHEN json_valid(${c.messages}) AND json_type(${c.messages}) = 'array' THEN ${c.messages} ELSE '[]' END) AS message
    WHERE json_extract(message.value, '$.authorType') = 'VISITOR'
  )`;
}

function conversationFilterCond(
  c: typeof conversationTable,
  filter: string | undefined,
  membershipId: string | undefined,
) {
  const base = getInboxConversationBaseCond(c);
  const notSnoozed = or(isNull(c.snoozedUntil), lte(c.snoozedUntil, currentIsoSql));

  switch (filter) {
    case "unread":
      return and(base, notSnoozed, hasUnreadVisitorMessagesSql(c));
    case "unassigned":
      return and(base, notSnoozed, isNull(c.assignedMemberId), ne(c.status, "CLOSED"));
    case "mine":
      return membershipId
        ? and(base, notSnoozed, eq(c.assignedMemberId, membershipId), ne(c.status, "CLOSED"))
        : sql`1 = 0`;
    case "open":
      return and(base, notSnoozed, ne(c.status, "CLOSED"));
    case "closed":
      return and(base, notSnoozed, eq(c.status, "CLOSED"));
    case "snoozed":
      return and(base, gt(c.snoozedUntil, currentIsoSql), ne(c.status, "CLOSED"));
    case "tickets":
      return and(base, hasTicketSql(c));
    default:
      return and(base, notSnoozed);
  }
}

function conversationWhereCond(
  c: typeof conversationTable,
  workspaceId: string,
  query?: string,
  filter?: string,
  membershipId?: string,
  channel?: InboxChannel,
  assignee?: string,
  label?: string,
) {
  const normalizedQuery = query?.trim();
  const conds = [
    eq(c.workspaceId, workspaceId),
    eq(c.isDemo, false),
    conversationFilterCond(c, filter, membershipId),
  ];

  if (channel) conds.push(eq(c.channel, channel));
  if (assignee === "unassigned") conds.push(isNull(c.assignedMemberId));
  else if (assignee) conds.push(eq(c.assignedMemberId, assignee));

  if (label) {
    conds.push(
      sql`exists (
        select 1 from json_each(CASE WHEN json_valid(${c.labels}) AND json_type(${c.labels}) = 'array' THEN ${c.labels} ELSE '[]' END) as label
        where label.type = 'text' and lower(label.value) = ${label.toLowerCase()}
      )`,
    );
  }

  if (normalizedQuery) {
    const pattern = `%${escapeLikePattern(normalizedQuery)}%`;
    conds.push(
      or(
        sql`${c.subject} like ${pattern} escape '\\'`,
        sql`${c.messages} like ${pattern} escape '\\'`,
        sql`exists (
          select 1 from contact
          where contact.id = ${c.contactId}
            and contact."workspaceId" = ${c.workspaceId}
            and (
              contact.name like ${pattern} escape '\\'
              or contact.email like ${pattern} escape '\\'
            )
        )`,
      )!,
    );
  }

  return and(...conds);
}

type ContactNoteWithAuthor = typeof contactNote.$inferSelect & {
  user: Pick<typeof user.$inferSelect, "id" | "name">;
};

export type ParsedConversation = Omit<typeof conversation.$inferSelect, "messages"> & {
  messages: MessageJson[];
  contact: typeof contact.$inferSelect & {
    notes?: Array<
      typeof contactNote.$inferSelect & {
        authorUser: Pick<typeof user.$inferSelect, "id" | "name">;
      }
    >;
  };
  assignedMember:
    | (typeof workspaceMember.$inferSelect & {
        user: typeof user.$inferSelect;
      })
    | null;
  visitorSession: typeof visitorSession.$inferSelect | null;
  widget?: typeof widget.$inferSelect | null;
  ticket: TicketSummary | null;
};

export type TicketSummary = Pick<
  typeof ticket.$inferSelect,
  "id" | "title" | "status" | "priority" | "assignedMemberId" | "dueAt"
>;

function mapTicketSummary(row: typeof ticketTable.$inferSelect | undefined): TicketSummary | null {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    priority: row.priority,
    assignedMemberId: row.assignedMemberId,
    dueAt: row.dueAt,
  };
}

function parseMessages(messagesJson: string): MessageJson[] {
  try {
    return JSON.parse(messagesJson || "[]") as MessageJson[];
  } catch {
    return [];
  }
}

function mapConversationRow(
  row: typeof conversationTable.$inferSelect & {
    contact: typeof contactTable.$inferSelect & {
      contactNotes?: ContactNoteWithAuthor[];
    };
    workspaceMember:
      | (typeof workspaceMember.$inferSelect & {
          user: typeof user.$inferSelect;
        })
      | null;
    visitorSession: typeof visitorSession.$inferSelect | null;
    widget?: typeof widget.$inferSelect | null;
    tickets?: (typeof ticketTable.$inferSelect)[];
  },
): ParsedConversation {
  const { workspaceMember, contact: contactRow, messages, tickets, ...conversationRow } = row;

  return {
    ...conversationRow,
    messages: parseMessages(messages),
    assignedMember: workspaceMember,
    contact: {
      ...contactRow,
      notes: contactRow.contactNotes?.map((note) => ({
        ...note,
        authorUser: note.user,
      })),
    },
    visitorSession: row.visitorSession,
    widget: row.widget,
    ticket: mapTicketSummary(tickets?.[0]),
  };
}

function countUnreadMessages(messages: MessageJson[]): number {
  return messages.filter((message) => message.authorType === "VISITOR" && !message.readAt).length;
}

function hasUnreadVisitorMessagesSql(c: typeof conversationTable) {
  return sql`exists (
    select 1 from json_each(CASE WHEN json_valid(${c.messages}) AND json_type(${c.messages}) = 'array' THEN ${c.messages} ELSE '[]' END) as message
    where json_extract(message.value, '$.authorType') = 'VISITOR'
      and json_extract(message.value, '$.readAt') is null
  )`;
}

function hasTicketSql(c: typeof conversationTable) {
  return sql`EXISTS (
    SELECT 1 FROM "ticket" AS "ticket_filter"
    WHERE "ticket_filter"."workspaceId" = ${c.workspaceId}
      AND "ticket_filter"."conversationId" = ${c.id}
  )`;
}

export async function markConversationAsRead(
  workspaceId: string,
  conversationId: string,
  throughMessageId: string,
) {
  const db = getDb();
  const now = new Date().toISOString();
  const updated = await markVisitorMessagesAsRead({
    db,
    workspaceId,
    conversationId,
    throughMessageId,
    readAt: now,
  });

  if (updated) return true;

  return Boolean(
    await db.query.conversation.findFirst({
      where: (fields, { eq, and }) =>
        and(eq(fields.id, conversationId), eq(fields.workspaceId, workspaceId)),
      columns: { id: true },
    }),
  );
}

export async function appendTeamConversationMessage(
  workspaceId: string,
  conversationId: string,
  message: Pick<MessageJson, "body" | "authorType" | "visibility"> &
    Partial<Pick<MessageJson, "authorName">>,
  options: { updateLastMessageAt: boolean },
): Promise<boolean> {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const newMessage: MessageJson = {
    id: randomUUID(),
    body: message.body,
    authorType: message.authorType,
    ...(message.authorName ? { authorName: message.authorName } : {}),
    visibility: message.visibility,
    createdAt: nowIso,
  };

  const appended = await appendConversationMessage({
    db,
    workspaceId,
    conversationId,
    message: newMessage,
    updateLastMessageAt: options.updateLastMessageAt,
  });
  if (!appended) return false;

  return appended.inserted;
}

function getLastPublicMessage(messages: MessageJson[]) {
  const publicMessages = messages.filter(
    (message) => message.visibility === "PUBLIC" || !message.visibility,
  );
  return publicMessages[publicMessages.length - 1] ?? null;
}

export async function getInboxPage(
  workspaceId: string,
  options: {
    query?: string;
    filter?: string;
    membershipId: string;
    channel?: InboxChannel;
    assignee?: string;
    label?: string;
    limit: number;
    cursor: InboxCursor | null;
  },
) {
  const db = getDb();
  const unread = hasUnreadVisitorMessagesSql(conversationTable);
  const notSnoozed = or(
    isNull(conversationTable.snoozedUntil),
    lte(conversationTable.snoozedUntil, currentIsoSql),
  );
  const baseWhere = and(
    eq(conversationTable.workspaceId, workspaceId),
    eq(conversationTable.isDemo, false),
    getInboxConversationBaseCond(conversationTable),
  );
  const cursorWhere = options.cursor
    ? or(
        lt(conversationTable.lastMessageAt, options.cursor.lastMessageAt),
        and(
          eq(conversationTable.lastMessageAt, options.cursor.lastMessageAt),
          lt(conversationTable.id, options.cursor.id),
        ),
      )
    : undefined;

  const [countRows, fetchedConversations] = await Promise.all([
    db
      .select({
        total: sql<number>`count(*)`.mapWith(Number),
        all: sql<number>`count(*) filter (where ${notSnoozed})`.mapWith(Number),
        unread: sql<number>`count(*) filter (where ${unread} and ${notSnoozed})`.mapWith(Number),
        unassigned: sql<number>`count(*) filter (
          where ${notSnoozed}
            and ${conversationTable.assignedMemberId} is null
            and ${conversationTable.status} <> 'CLOSED'
        )`.mapWith(Number),
        mine: options.membershipId
          ? sql<number>`count(*) filter (
              where ${notSnoozed}
                and ${conversationTable.assignedMemberId} = ${options.membershipId}
                and ${conversationTable.status} <> 'CLOSED'
            )`.mapWith(Number)
          : sql<number>`0`.mapWith(Number),
        open: sql<number>`count(*) filter (
          where ${notSnoozed} and ${conversationTable.status} <> 'CLOSED'
        )`.mapWith(Number),
        closed: sql<number>`count(*) filter (
          where ${notSnoozed} and ${conversationTable.status} = 'CLOSED'
        )`.mapWith(Number),
        snoozed: sql<number>`count(*) filter (
          where ${getInboxConversationBaseCond(conversationTable)}
            and ${conversationTable.snoozedUntil} > ${currentIsoSql}
            and ${conversationTable.status} <> 'CLOSED'
        )`.mapWith(Number),
        tickets: sql<number>`count(*) filter (
          where ${getInboxConversationBaseCond(conversationTable)}
            and ${hasTicketSql(conversationTable)}
        )`.mapWith(Number),
      })
      .from(conversationTable)
      .where(baseWhere),
    db.query.conversation.findMany({
      where: (fields) =>
        and(
          conversationWhereCond(
            fields as typeof conversationTable,
            workspaceId,
            options.query,
            options.filter,
            options.membershipId,
            options.channel,
            options.assignee,
            options.label,
          ),
          cursorWhere,
        ),
      orderBy: [desc(conversationTable.lastMessageAt), desc(conversationTable.id)],
      limit: options.limit + 1,
      with: {
        contact: true,
        workspaceMember: {
          with: { user: true },
        },
        visitorSession: true,
        tickets: {
          where: (fields, { eq }) => eq(fields.workspaceId, workspaceId),
          limit: 1,
        },
      },
    }),
  ]);

  const hasMore = fetchedConversations.length > options.limit;
  const rawConversations = hasMore
    ? fetchedConversations.slice(0, options.limit)
    : fetchedConversations;
  const conversations = rawConversations.map((conversation) =>
    mapConversationRow({
      ...conversation,
      contact: { ...conversation.contact, contactNotes: undefined },
    }),
  );
  const lastConversation = rawConversations.at(-1);
  const nextCursor =
    hasMore && lastConversation
      ? encodeInboxCursor({
          lastMessageAt: new Date(lastConversation.lastMessageAt).toISOString(),
          id: lastConversation.id,
        })
      : null;
  const countRow = countRows[0] ?? {
    total: 0,
    all: 0,
    unread: 0,
    unassigned: 0,
    mine: 0,
    open: 0,
    closed: 0,
    snoozed: 0,
    tickets: 0,
  };

  return {
    counts: countRow,
    conversations,
    pagination: { limit: options.limit, hasMore, nextCursor },
  };
}

export async function getConversation(
  workspaceId: string,
  conversationId: string,
): Promise<ParsedConversation | null> {
  const db = getDb();
  const conversation = await db.query.conversation.findFirst({
    where: (fields, { eq, and }) =>
      and(
        eq(fields.id, conversationId),
        eq(fields.workspaceId, workspaceId),
        eq(fields.isDemo, false),
        getInboxConversationBaseCond(fields as typeof conversationTable),
      ),
    with: {
      contact: {
        with: {
          contactNotes: {
            orderBy: (fields, { desc }) => [desc(fields.createdAt)],
            limit: 10,
            with: {
              user: {
                columns: { id: true, name: true },
              },
            },
          },
        },
      },
      workspaceMember: {
        with: { user: true },
      },
      visitorSession: true,
      widget: true,
      tickets: {
        where: (fields, { eq }) => eq(fields.workspaceId, workspaceId),
        limit: 1,
      },
    },
  });

  if (!conversation) return null;

  return mapConversationRow(conversation);
}

export function mapConversationToListItem(conversation: ParsedConversation) {
  const lastMessage = getLastPublicMessage(conversation.messages);
  const lastUnreadVisitorMessage = conversation.messages.findLast(
    (message) => message.authorType === "VISITOR" && !message.readAt,
  );

  return {
    id: conversation.id,
    snoozedUntil: conversation.snoozedUntil,
    labels: parseConversationLabels(conversation.labels),
    visitorSessionId: conversation.visitorSessionId,
    visitorId: conversation.visitorSession?.visitorId ?? conversation.contactId,
    contactName: conversation.contact.name,
    contactEmail: conversation.contact.email,
    status: conversation.status,
    aiPaused: conversation.aiPaused,
    assigneeName: conversation.assignedMember?.user.name ?? null,
    assigneeId: conversation.assignedMemberId,
    unreadCount: countUnreadMessages(conversation.messages),
    lastUnreadVisitorMessageId: lastUnreadVisitorMessage?.id ?? null,
    preview: lastMessage?.body ?? conversation.subject,
    lastMessageAt: conversation.lastMessageAt
      ? new Date(conversation.lastMessageAt).toISOString()
      : new Date().toISOString(),
    country: conversation.visitorSession?.country ?? null,
    city: conversation.visitorSession?.city ?? null,
    channel: conversation.channel,
    subject: conversation.subject,
    ticket: conversation.ticket,
  };
}
