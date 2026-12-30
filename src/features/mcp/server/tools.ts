import { randomUUID } from "node:crypto";
import { addDays, format, parseISO } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import { and, asc, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { z } from "zod";

import { getDashboardAnalytics } from "@/features/analytics/server/dashboard-analytics";
import { parseContactTags } from "@/features/contacts/server/contact-tags";
import { normalizeTimezone } from "@/features/conversations/snooze-schedule";
import {
  conversationLabelSchema,
  decodeInboxCursor,
} from "@/features/conversations/inbox-pagination";
import {
  recordConversationEvent,
  setConversationStatus,
  updateConversationState,
} from "@/features/conversations/server/conversation-service";
import {
  changeConversationLabel,
  parseConversationLabels,
} from "@/features/conversations/server/labels";
import {
  appendTeamConversationMessage,
  getConversation,
  getInboxPage,
  mapConversationToListItem,
} from "@/features/conversations/server/queries";
import { extractDocumentContent, indexDocumentContent } from "@/features/knowledge/server/extract";
import {
  deleteDocumentFromHybridIndex,
  upsertQaPairHybridIndex,
} from "@/features/knowledge/server/hybrid-index";
import {
  isActiveRefreshLease,
  isProcessingClaimStale,
  nextProcessingToken,
} from "@/features/knowledge/processing";
import { retrieveKnowledgeContextWith } from "@/features/knowledge/server/retrieval";
import { assertPublicHttpUrl } from "@/features/knowledge/server/safe-fetch";
import { LEAD_STATUSES, LEAD_URGENCIES } from "@/features/leads/constants";
import type { McpScope, McpToolName } from "@/features/mcp/constants";
import { hasMcpScope, type McpAuthContext } from "@/features/mcp/server/tokens";
import {
  normalizeHostname,
  normalizeLogoUrl,
  widgetModelOptions,
  type WidgetModelProvider,
} from "@/features/widget/domain";
import { publishWidgetDraft } from "@/features/widget/server/widget-publication-service";
import {
  ensureWorkspaceWidget,
  getWidgetPublicationStatus,
  toWidgetWidgetConfig,
} from "@/features/widget/server/widget-service";
import { deleteR2Object } from "@/lib/cloudflare/r2";
import { runDbWriteOperation } from "@/lib/db/client";
import { escapeLikePattern } from "@/lib/db/utils";
import { emitDomainEvent } from "@/lib/events/domain-events";
import {
  contact as contactTable,
  conversation as conversationTable,
  document as documentTable,
  documentChunk as documentChunkTable,
  qaPair as qaPairTable,
  user as userTable,
  widget as widgetTable,
  workspaceMember as workspaceMemberTable,
} from "@/lib/db/schema";

export class McpToolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "McpToolError";
  }
}

export class McpToolInputError extends McpToolError {
  constructor(message: string) {
    super(message);
    this.name = "McpToolInputError";
  }
}

export class McpToolNotFoundError extends McpToolError {
  constructor(name: string) {
    super(`Unknown tool: ${name}`);
    this.name = "McpToolNotFoundError";
  }
}

export class McpToolScopeError extends McpToolError {
  constructor(scope: McpScope) {
    super(`This token does not have the "${scope}" scope required for this tool.`);
    this.name = "McpToolScopeError";
  }
}

export type McpToolDefinition = {
  name: McpToolName;
  scope: McpScope;
  schema: z.ZodType;
  execute: (ctx: McpAuthContext, rawArgs: unknown) => Promise<Record<string, unknown>>;
};

function defineTool<TSchema extends z.ZodType>(definition: {
  name: McpToolName;
  scope: McpScope;
  schema: TSchema;
  execute: (ctx: McpAuthContext, args: z.output<TSchema>) => Promise<Record<string, unknown>>;
}): McpToolDefinition {
  return {
    name: definition.name,
    scope: definition.scope,
    schema: definition.schema,
    execute: async (ctx, rawArgs) => {
      const parsed = definition.schema.safeParse(rawArgs ?? {});
      if (!parsed.success) {
        const detail = parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "arguments"}: ${issue.message}`)
          .join("; ");
        throw new McpToolInputError(detail || "Invalid tool arguments.");
      }
      return definition.execute(ctx, parsed.data as z.output<TSchema>);
    },
  };
}

function parseJsonStringArray(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is string => typeof value === "string");
  } catch {
    return [];
  }
}

function parseCustomFields(raw: string): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(raw || "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string") result[key] = value;
      else if (typeof value === "number" || typeof value === "boolean") result[key] = String(value);
    }
    return result;
  } catch {
    return {};
  }
}

function mapLeadRow(row: typeof contactTable.$inferSelect) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    address: row.address,
    zipCode: row.zipCode,
    urgency: row.urgency,
    leadStatus: row.leadStatus,
    serviceType: row.serviceType,
    customFields: parseCustomFields(row.customFields),
    tags: parseContactTags(row.tags),
    source: row.source,
    capturedAt: row.capturedAt,
    lastSeenAt: row.lastSeenAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function normalizeNullableText(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

const CONTACT_TAG_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,49}$/u;

function normalizeLeadTags(tags: string[]): string[] {
  const normalized: string[] = [];
  for (const rawTag of tags) {
    const tag = rawTag.trim().toLowerCase();
    if (!tag) continue;
    if (!CONTACT_TAG_PATTERN.test(tag)) {
      throw new McpToolInputError(
        "Tags must be 1–50 letters, numbers, spaces, periods, underscores or hyphens.",
      );
    }
    if (!normalized.includes(tag)) normalized.push(tag);
  }
  if (normalized.length > 50) throw new McpToolInputError("Up to 50 tags are allowed.");
  return normalized;
}

function cleanCustomFields(record: Record<string, string>): Record<string, string> {
  const cleaned: Record<string, string> = {};
  for (const [rawKey, rawValue] of Object.entries(record)) {
    const key = rawKey.trim();
    if (!key) continue;
    if (key.length > 60) {
      throw new McpToolInputError("Custom field names must be 60 characters or fewer.");
    }
    cleaned[key] = rawValue.trim();
  }
  if (Object.keys(cleaned).length > 50) {
    throw new McpToolInputError("Up to 50 custom fields are allowed.");
  }
  return cleaned;
}

function normalizeLeadEmail(value: string | null | undefined): string | null {
  if (value == null) return null;
  const email = value.trim().toLowerCase();
  if (!email) return null;
  if (!z.email().safeParse(email).success) {
    throw new McpToolInputError("Enter a valid email address.");
  }
  return email;
}

const emptyArgsSchema = z.object({});

const workspaceOverviewTool = defineTool({
  name: "workspace_overview",
  scope: "read",
  schema: emptyArgsSchema,
  execute: async (ctx) => {
    const { db, workspace } = ctx;
    const workspaceId = workspace.id;

    const conversationBase = and(
      eq(conversationTable.workspaceId, workspaceId),
      eq(conversationTable.isDemo, false),
    );
    const unreadExpression = sql<number>`exists (
      select 1
      from json_each(
        case
          when json_valid(${conversationTable.messages}) and json_type(${conversationTable.messages}) = 'array'
          then ${conversationTable.messages}
          else '[]'
        end
      ) as message
      where json_extract(message.value, '$.authorType') = 'VISITOR'
        and json_extract(message.value, '$.readAt') is null
    )`;

    const leadBase = and(
      eq(contactTable.workspaceId, workspaceId),
      ne(contactTable.source, "DEMO"),
      ne(contactTable.name, "Demo Visitor"),
    );

    const [conversationCounts, leadRows, documentRows, chunkRows, qaRows, widgetRow, members] =
      await Promise.all([
        db
          .select({
            total: sql<number>`count(*)`.mapWith(Number),
            open: sql<number>`count(*) filter (where ${conversationTable.status} <> 'CLOSED')`.mapWith(
              Number,
            ),
            closed:
              sql<number>`count(*) filter (where ${conversationTable.status} = 'CLOSED')`.mapWith(
                Number,
              ),
            unread: sql<number>`count(*) filter (where ${unreadExpression})`.mapWith(Number),
          })
          .from(conversationTable)
          .where(conversationBase),
        db
          .select({
            status: contactTable.leadStatus,
            count: sql<number>`count(*)`.mapWith(Number),
          })
          .from(contactTable)
          .where(leadBase)
          .groupBy(contactTable.leadStatus),
        db
          .select({
            status: documentTable.status,
            count: sql<number>`count(*)`.mapWith(Number),
          })
          .from(documentTable)
          .where(eq(documentTable.workspaceId, workspaceId))
          .groupBy(documentTable.status),
        db
          .select({ count: sql<number>`count(*)`.mapWith(Number) })
          .from(documentChunkTable)
          .innerJoin(documentTable, eq(documentChunkTable.documentId, documentTable.id))
          .where(eq(documentTable.workspaceId, workspaceId)),
        db
          .select({
            total: sql<number>`count(*)`.mapWith(Number),
            enabled: sql<number>`count(*) filter (where ${qaPairTable.enabled} = 1)`.mapWith(
              Number,
            ),
          })
          .from(qaPairTable)
          .where(eq(qaPairTable.workspaceId, workspaceId)),
        db.query.widget.findFirst({
          where: (fields, ops) => ops.eq(fields.workspaceId, workspaceId),
          columns: {
            id: true,
            publicKey: true,
            displayName: true,
            isEnabled: true,
            publishedVersion: true,
            authorizedDomains: true,
            updatedAt: true,
          },
        }),
        db
          .select({
            id: workspaceMemberTable.id,
            userId: workspaceMemberTable.userId,
            role: workspaceMemberTable.role,
            name: userTable.name,
            email: userTable.email,
          })
          .from(workspaceMemberTable)
          .innerJoin(userTable, eq(workspaceMemberTable.userId, userTable.id))
          .where(eq(workspaceMemberTable.workspaceId, workspaceId))
          .orderBy(asc(workspaceMemberTable.createdAt)),
      ]);

    const conversationSummary = conversationCounts[0] ?? {
      total: 0,
      open: 0,
      closed: 0,
      unread: 0,
    };
    const leadCounts: Record<string, number> = {};
    for (const status of LEAD_STATUSES) leadCounts[status] = 0;
    let leadTotal = 0;
    for (const row of leadRows) {
      leadCounts[row.status] = row.count;
      leadTotal += row.count;
    }
    const sourceCounts: Record<string, number> = {};
    for (const status of ["READY", "PROCESSING", "FAILED", "DISABLED"]) {
      sourceCounts[status] = 0;
    }
    let sourceTotal = 0;
    for (const row of documentRows) {
      sourceCounts[row.status] = row.count;
      sourceTotal += row.count;
    }

    return {
      workspace: {
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        status: workspace.status,
        tradeVertical: workspace.tradeVertical,
        websiteUrl: workspace.websiteUrl,
        phone: workspace.phone,
        timezone: workspace.timezone,
        serviceAreas: parseJsonStringArray(workspace.serviceAreas),
      },
      conversations: conversationSummary,
      leads: { total: leadTotal, byStatus: leadCounts },
      knowledge: {
        sources: { total: sourceTotal, byStatus: sourceCounts },
        chunks: chunkRows[0]?.count ?? 0,
        qaPairs: qaRows[0] ?? { total: 0, enabled: 0 },
      },
      widget: widgetRow
        ? {
            id: widgetRow.id,
            publicKey: widgetRow.publicKey,
            displayName: widgetRow.displayName,
            isEnabled: widgetRow.isEnabled,
            publishedVersion: widgetRow.publishedVersion,
            authorizedDomains: parseJsonStringArray(widgetRow.authorizedDomains),
            updatedAt: widgetRow.updatedAt,
          }
        : null,
      members,
    };
  },
});

const searchKnowledgeTool = defineTool({
  name: "search_knowledge",
  scope: "read",
  schema: z.object({
    query: z.string().trim().min(1).max(500).describe("Natural-language question or search query."),
    limit: z.number().int().min(1).max(10).default(5).describe("Maximum matches to return."),
  }),
  execute: async (ctx, args) => {
    const results = await retrieveKnowledgeContextWith({
      db: ctx.db,
      workspaceId: ctx.workspace.id,
      query: args.query,
      limit: args.limit,
    });
    return {
      query: args.query,
      total: results.length,
      results: results.map((entry) => ({
        documentId: entry.documentId,
        title: entry.title,
        sourceKind: entry.sourceKind ?? "document",
        sourceUrl: entry.sourceUrl ?? null,
        revisionId: entry.revisionId,
        revisionNumber: entry.revisionNumber,
        content: entry.content,
      })),
    };
  },
});

const listKnowledgeSourcesTool = defineTool({
  name: "list_knowledge_sources",
  scope: "read",
  schema: z.object({
    query: z.string().trim().max(200).optional().describe("Filter by title or source URL."),
    status: z.enum(["READY", "PROCESSING", "FAILED", "DISABLED"]).optional(),
    limit: z.number().int().min(1).max(100).default(25),
  }),
  execute: async (ctx, args) => {
    const { db, workspace } = ctx;
    const conditions = [eq(documentTable.workspaceId, workspace.id)];
    if (args.status) conditions.push(eq(documentTable.status, args.status));
    if (args.query) {
      const pattern = `%${escapeLikePattern(args.query)}%`;
      conditions.push(
        or(
          sql`${documentTable.title} like ${pattern} escape '\\'`,
          sql`coalesce(${documentTable.sourceUrl}, '') like ${pattern} escape '\\'`,
        )!,
      );
    }

    const rows = await db
      .select({
        id: documentTable.id,
        title: documentTable.title,
        sourceType: documentTable.sourceType,
        sourceUrl: documentTable.sourceUrl,
        status: documentTable.status,
        errorMessage: documentTable.errorMessage,
        syncIntervalHours: documentTable.syncIntervalHours,
        lastSyncedAt: documentTable.lastSyncedAt,
        nextSyncAt: documentTable.nextSyncAt,
        updatedAt: documentTable.updatedAt,
      })
      .from(documentTable)
      .where(and(...conditions))
      .orderBy(desc(documentTable.updatedAt))
      .limit(args.limit);

    const chunkCounts =
      rows.length > 0
        ? await db
            .select({
              documentId: documentChunkTable.documentId,
              count: sql<number>`count(*)`.mapWith(Number),
            })
            .from(documentChunkTable)
            .where(
              inArray(
                documentChunkTable.documentId,
                rows.map((row) => row.id),
              ),
            )
            .groupBy(documentChunkTable.documentId)
        : [];
    const chunkCountMap = new Map(chunkCounts.map((entry) => [entry.documentId, entry.count]));

    return {
      total: rows.length,
      sources: rows.map((row) => ({
        ...row,
        chunkCount: chunkCountMap.get(row.id) ?? 0,
      })),
    };
  },
});

const listQaPairsTool = defineTool({
  name: "list_qa_pairs",
  scope: "read",
  schema: z.object({
    query: z.string().trim().max(200).optional(),
    enabled: z.boolean().optional(),
    limit: z.number().int().min(1).max(100).default(25),
  }),
  execute: async (ctx, args) => {
    const conditions = [eq(qaPairTable.workspaceId, ctx.workspace.id)];
    if (args.enabled !== undefined) conditions.push(eq(qaPairTable.enabled, args.enabled));
    if (args.query) {
      const pattern = `%${escapeLikePattern(args.query)}%`;
      conditions.push(
        or(
          sql`${qaPairTable.question} like ${pattern} escape '\\'`,
          sql`${qaPairTable.answer} like ${pattern} escape '\\'`,
          sql`${qaPairTable.category} like ${pattern} escape '\\'`,
        )!,
      );
    }

    const rows = await ctx.db
      .select({
        id: qaPairTable.id,
        question: qaPairTable.question,
        answer: qaPairTable.answer,
        category: qaPairTable.category,
        enabled: qaPairTable.enabled,
        updatedAt: qaPairTable.updatedAt,
      })
      .from(qaPairTable)
      .where(and(...conditions))
      .orderBy(desc(qaPairTable.updatedAt))
      .limit(args.limit);

    return { total: rows.length, qaPairs: rows };
  },
});

const addQaPairTool = defineTool({
  name: "add_qa_pair",
  scope: "write",
  schema: z.object({
    question: z.string().trim().min(3).max(240),
    answer: z.string().trim().min(3).max(2000),
    category: z.string().trim().min(2).max(40).default("GENERAL"),
    enabled: z.boolean().default(true),
  }),
  execute: async (ctx, args) => {
    const { db, workspace } = ctx;
    const category = args.category.toUpperCase();
    const nowIso = new Date().toISOString();

    const [existing] = await db
      .select()
      .from(qaPairTable)
      .where(
        and(
          eq(qaPairTable.workspaceId, workspace.id),
          sql`lower(${qaPairTable.question}) = lower(${args.question})`,
        ),
      )
      .limit(1);

    let id: string;
    let created: boolean;
    if (existing) {
      id = existing.id;
      created = false;
      await db
        .update(qaPairTable)
        .set({
          question: args.question,
          answer: args.answer,
          category,
          enabled: args.enabled,
          updatedAt: nowIso,
        })
        .where(and(eq(qaPairTable.id, id), eq(qaPairTable.workspaceId, workspace.id)));
    } else {
      id = randomUUID();
      created = true;
      await db.insert(qaPairTable).values({
        id,
        workspaceId: workspace.id,
        question: args.question,
        answer: args.answer,
        category,
        enabled: args.enabled,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    await upsertQaPairHybridIndex(db, {
      workspaceId: workspace.id,
      qaPairId: id,
      question: args.question,
      answer: args.answer,
      enabled: args.enabled,
    });
    await emitDomainEvent({
      db,
      workspaceId: workspace.id,
      type: "knowledge.qa_changed",
      entityId: id,
      payload: { via: "mcp" },
    });

    return {
      ok: true,
      id,
      created,
      question: args.question,
      answer: args.answer,
      category,
      enabled: args.enabled,
    };
  },
});

const conversationFilterSchema = z.enum([
  "all",
  "open",
  "unread",
  "unassigned",
  "mine",
  "closed",
  "snoozed",
  "tickets",
]);
const conversationChannelSchema = z.enum([
  "WIDGET",
  "DISCORD",
  "GCHAT",
  "SLACK",
  "TEAMS",
  "WHATSAPP",
]);
const conversationPrioritySchema = z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]);

const listConversationsTool = defineTool({
  name: "list_conversations",
  scope: "read",
  schema: z.object({
    filter: conversationFilterSchema.default("open"),
    query: z.string().trim().max(200).optional(),
    channel: conversationChannelSchema.optional(),
    label: z.string().trim().min(1).max(32).optional(),
    assignee: z
      .string()
      .trim()
      .min(1)
      .max(128)
      .optional()
      .describe("Workspace member id, email address, or 'unassigned'."),
    cursor: z.string().trim().max(512).optional(),
    limit: z.number().int().min(1).max(50).default(20),
  }),
  execute: async (ctx, args) => {
    const { db, workspace } = ctx;
    const cursor = decodeInboxCursor(args.cursor ?? null);
    if (args.cursor && !cursor) throw new McpToolInputError("Invalid conversation cursor.");

    let assignee: string | undefined;
    if (args.assignee) {
      if (args.assignee.toLowerCase() === "unassigned") {
        assignee = "unassigned";
      } else {
        const [member] = await db
          .select({ id: workspaceMemberTable.id })
          .from(workspaceMemberTable)
          .innerJoin(userTable, eq(workspaceMemberTable.userId, userTable.id))
          .where(
            and(
              eq(workspaceMemberTable.workspaceId, workspace.id),
              or(
                eq(workspaceMemberTable.id, args.assignee),
                sql`lower(${userTable.email}) = ${args.assignee.toLowerCase()}`,
              ),
            ),
          )
          .limit(1);
        if (!member) throw new McpToolInputError("Assignee is not a member of this workspace.");
        assignee = member.id;
      }
    }

    const page = await getInboxPage(workspace.id, {
      query: args.query,
      filter: args.filter === "all" ? undefined : args.filter,
      membershipId: ctx.membershipId,
      channel: args.channel,
      assignee,
      label: args.label?.toLowerCase(),
      limit: args.limit,
      cursor,
    });

    return {
      total: page.conversations.length,
      conversations: page.conversations.map((conversation) => {
        const item = mapConversationToListItem(conversation);
        return {
          id: item.id,
          subject: item.subject,
          status: item.status,
          priority: conversation.priority,
          channel: item.channel,
          aiPaused: item.aiPaused,
          unreadCount: item.unreadCount,
          labels: item.labels,
          lastMessageAt: item.lastMessageAt,
          snoozedUntil: item.snoozedUntil,
          preview: item.preview,
          contact: {
            id: conversation.contactId,
            name: item.contactName,
            email: item.contactEmail,
            urgency: conversation.contact.urgency,
            leadStatus: conversation.contact.leadStatus,
          },
          assignee: conversation.assignedMember
            ? {
                id: conversation.assignedMember.id,
                name: conversation.assignedMember.user.name,
                email: conversation.assignedMember.user.email,
              }
            : null,
          ticket: item.ticket,
        };
      }),
      pagination: page.pagination,
    };
  },
});

const getConversationTool = defineTool({
  name: "get_conversation",
  scope: "read",
  schema: z.object({
    conversationId: z.string().trim().min(1).max(128),
    includeInternalNotes: z.boolean().default(false),
    messageLimit: z.number().int().min(1).max(200).default(100),
  }),
  execute: async (ctx, args) => {
    const conversation = await getConversation(ctx.workspace.id, args.conversationId);
    if (!conversation) throw new McpToolError("Conversation not found.");

    const allMessages = conversation.messages;
    const visibleMessages = args.includeInternalNotes
      ? allMessages
      : allMessages.filter((message) => message.visibility !== "INTERNAL");
    const messages = visibleMessages.slice(-args.messageLimit).map((message) => ({
      id: message.id,
      authorType: message.authorType,
      authorName: message.authorName ?? null,
      visibility: message.visibility ?? "PUBLIC",
      body: message.body,
      createdAt: message.createdAt,
      readAt: message.readAt ?? null,
      citations: message.citations ?? [],
      feedback: message.feedback ?? null,
      metadata: message.metadata ?? null,
    }));

    const contact = conversation.contact;
    return {
      id: conversation.id,
      subject: conversation.subject,
      status: conversation.status,
      priority: conversation.priority,
      channel: conversation.channel,
      aiPaused: conversation.aiPaused,
      labels: parseConversationLabels(conversation.labels),
      snoozedUntil: conversation.snoozedUntil,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
      lastMessageAt: conversation.lastMessageAt,
      assignedMember: conversation.assignedMember
        ? {
            id: conversation.assignedMember.id,
            name: conversation.assignedMember.user.name,
            email: conversation.assignedMember.user.email,
            role: conversation.assignedMember.role,
          }
        : null,
      contact: {
        id: contact.id,
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        address: contact.address,
        zipCode: contact.zipCode,
        urgency: contact.urgency,
        leadStatus: contact.leadStatus,
        serviceType: contact.serviceType,
        tags: parseContactTags(contact.tags),
        customFields: parseCustomFields(contact.customFields),
      },
      visitor: conversation.visitorSession
        ? {
            country: conversation.visitorSession.country,
            city: conversation.visitorSession.city,
            createdAt: conversation.visitorSession.createdAt,
            lastSeenAt: conversation.visitorSession.lastSeenAt,
          }
        : null,
      ticket: conversation.ticket,
      totalMessages: allMessages.length,
      returnedMessages: messages.length,
      messages,
    };
  },
});

const replyToConversationTool = defineTool({
  name: "reply_to_conversation",
  scope: "write",
  schema: z.object({
    conversationId: z.string().trim().min(1).max(128),
    body: z.string().trim().min(1).max(8000),
    kind: z.enum(["reply", "note"]).default("reply"),
  }),
  execute: async (ctx, args) => {
    const { db, workspace } = ctx;
    const conversation = await db.query.conversation.findFirst({
      where: (fields, ops) =>
        ops.and(
          ops.eq(fields.id, args.conversationId),
          ops.eq(fields.workspaceId, workspace.id),
          ops.eq(fields.isDemo, false),
        ),
      columns: { id: true, status: true, assignedMemberId: true },
    });
    if (!conversation) throw new McpToolError("Conversation not found.");

    const visibility = args.kind === "note" ? "INTERNAL" : "PUBLIC";
    const saved = await appendTeamConversationMessage(
      workspace.id,
      conversation.id,
      {
        body: args.body,
        authorType: "TEAM",
        authorName: ctx.actorName,
        visibility,
      },
      { updateLastMessageAt: args.kind === "reply" },
    );
    if (!saved) throw new McpToolError("Could not save message. Try again.");

    let status = conversation.status;
    if (args.kind === "reply") {
      const assignedMemberId = conversation.assignedMemberId ?? ctx.membershipId;
      const nextStatus =
        conversation.status === "CLOSED" ? "CLOSED" : assignedMemberId ? "ASSIGNED" : "OPEN";
      const updated = await updateConversationState({
        db,
        workspaceId: workspace.id,
        conversationId: conversation.id,
        changes: {
          aiPaused: true,
          status: nextStatus,
          assignedMemberId,
          snoozedUntil: null,
          updatedAt: new Date().toISOString(),
        },
      });
      if (!updated) throw new McpToolError("Conversation not found.");
      status = updated.status;
    }

    return {
      ok: true,
      conversationId: conversation.id,
      kind: args.kind,
      visibility,
      status,
    };
  },
});

const updateConversationTool = defineTool({
  name: "update_conversation",
  scope: "write",
  schema: z
    .object({
      conversationId: z.string().trim().min(1).max(128),
      status: z.enum(["OPEN", "CLOSED"]).optional(),
      priority: conversationPrioritySchema.optional(),
      assigneeEmail: z
        .string()
        .trim()
        .max(254)
        .nullable()
        .optional()
        .describe("Workspace member email, or null to unassign."),
      aiPaused: z.boolean().optional(),
      snoozeUntil: z
        .string()
        .trim()
        .max(64)
        .nullable()
        .optional()
        .describe("ISO timestamp, or null to clear the snooze."),
      addLabels: z.array(conversationLabelSchema).max(20).optional(),
      removeLabels: z.array(conversationLabelSchema).max(20).optional(),
    })
    .refine(
      (value) =>
        value.status !== undefined ||
        value.priority !== undefined ||
        value.assigneeEmail !== undefined ||
        value.aiPaused !== undefined ||
        value.snoozeUntil !== undefined ||
        (value.addLabels && value.addLabels.length > 0) ||
        (value.removeLabels && value.removeLabels.length > 0),
      { message: "Request at least one conversation change." },
    ),
  execute: async (ctx, args) => {
    const { db, workspace } = ctx;
    const [existing] = await db
      .select()
      .from(conversationTable)
      .where(
        and(
          eq(conversationTable.id, args.conversationId),
          eq(conversationTable.workspaceId, workspace.id),
          eq(conversationTable.isDemo, false),
        ),
      )
      .limit(1);
    if (!existing) throw new McpToolError("Conversation not found.");

    let nextAssignee = existing.assignedMemberId;
    if (args.assigneeEmail !== undefined) {
      if (args.assigneeEmail === null || args.assigneeEmail.trim() === "") {
        nextAssignee = null;
      } else {
        const email = normalizeLeadEmail(args.assigneeEmail);
        const [member] = await db
          .select({ id: workspaceMemberTable.id })
          .from(workspaceMemberTable)
          .innerJoin(userTable, eq(workspaceMemberTable.userId, userTable.id))
          .where(
            and(
              eq(workspaceMemberTable.workspaceId, workspace.id),
              sql`lower(${userTable.email}) = ${email}`,
            ),
          )
          .limit(1);
        if (!member) throw new McpToolError("No workspace member uses that email address.");
        nextAssignee = member.id;
      }
    }

    let nextSnoozeUntil: string | null | undefined;
    if (args.snoozeUntil !== undefined) {
      if (args.snoozeUntil === null || args.snoozeUntil === "") {
        nextSnoozeUntil = null;
      } else {
        const parsed = Date.parse(args.snoozeUntil);
        if (Number.isNaN(parsed)) {
          throw new McpToolInputError("snoozeUntil must be a valid ISO timestamp or null.");
        }
        nextSnoozeUntil = new Date(parsed).toISOString();
      }
    }

    const addLabels = [
      ...new Set((args.addLabels ?? []).map((label) => label.trim().toLowerCase())),
    ];
    const removeLabels = [
      ...new Set((args.removeLabels ?? []).map((label) => label.trim().toLowerCase())),
    ];

    const nowIso = new Date().toISOString();

    if (nextAssignee !== existing.assignedMemberId) {
      const status = existing.status === "CLOSED" ? "CLOSED" : nextAssignee ? "ASSIGNED" : "OPEN";
      const updated = await updateConversationState({
        db,
        workspaceId: workspace.id,
        conversationId: existing.id,
        changes: {
          assignedMemberId: nextAssignee,
          status,
          snoozedUntil: null,
          updatedAt: nowIso,
        },
      });
      if (!updated) throw new McpToolError("Conversation not found.");
    }

    if (args.status) {
      const updated = await setConversationStatus({
        db,
        workspaceId: workspace.id,
        conversationId: existing.id,
        status: args.status,
      });
      if (!updated) throw new McpToolError("Conversation not found.");
    }

    if (args.aiPaused !== undefined || nextSnoozeUntil !== undefined) {
      const updated = await updateConversationState({
        db,
        workspaceId: workspace.id,
        conversationId: existing.id,
        changes: {
          ...(args.aiPaused !== undefined ? { aiPaused: args.aiPaused } : {}),
          ...(nextSnoozeUntil !== undefined ? { snoozedUntil: nextSnoozeUntil } : {}),
          updatedAt: nowIso,
        },
      });
      if (!updated) throw new McpToolError("Conversation not found.");
    }

    if (args.priority) {
      await runDbWriteOperation(db, async (transaction) => {
        const [updated] = await transaction
          .update(conversationTable)
          .set({ priority: args.priority, updatedAt: nowIso })
          .where(
            and(
              eq(conversationTable.id, existing.id),
              eq(conversationTable.workspaceId, workspace.id),
            ),
          )
          .returning({ id: conversationTable.id });
        if (updated) {
          await recordConversationEvent(transaction, workspace.id, existing.id, "state");
        }
      });
    }

    for (const label of removeLabels) {
      const result = await changeConversationLabel({
        db,
        workspaceId: workspace.id,
        conversationId: existing.id,
        action: "remove",
        label,
      });
      if (result.kind === "not-found") throw new McpToolError("Conversation not found.");
    }
    for (const label of addLabels) {
      const result = await changeConversationLabel({
        db,
        workspaceId: workspace.id,
        conversationId: existing.id,
        action: "add",
        label,
      });
      if (result.kind === "not-found") throw new McpToolError("Conversation not found.");
      if (result.kind === "limit") {
        throw new McpToolError("Conversation already has the maximum number of labels.");
      }
    }

    const [fresh] = await db
      .select({
        status: conversationTable.status,
        priority: conversationTable.priority,
        aiPaused: conversationTable.aiPaused,
        snoozedUntil: conversationTable.snoozedUntil,
        assignedMemberId: conversationTable.assignedMemberId,
        labels: conversationTable.labels,
      })
      .from(conversationTable)
      .where(
        and(eq(conversationTable.id, existing.id), eq(conversationTable.workspaceId, workspace.id)),
      )
      .limit(1);
    if (!fresh) throw new McpToolError("Conversation not found.");

    return {
      ok: true,
      conversationId: existing.id,
      status: fresh.status,
      priority: fresh.priority,
      aiPaused: fresh.aiPaused,
      snoozedUntil: fresh.snoozedUntil,
      assignedMemberId: fresh.assignedMemberId,
      labels: parseConversationLabels(fresh.labels),
    };
  },
});

const leadFieldsSchema = {
  name: z.string().trim().min(1).max(160),
  email: z.string().trim().max(254).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  zipCode: z.string().trim().max(20).nullable().optional(),
  serviceType: z.string().trim().max(120).nullable().optional(),
  urgency: z.enum(LEAD_URGENCIES).optional(),
  leadStatus: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[A-Z][A-Z0-9_]*$/, "Choose a valid lead status.")
    .optional(),
  tags: z.array(z.string().trim().min(1).max(50)).max(50).optional(),
  customFields: z
    .record(z.string(), z.string().max(500))
    .refine((value) => Object.keys(value).length <= 50, "Up to 50 custom fields are allowed.")
    .optional(),
};

const listLeadsTool = defineTool({
  name: "list_leads",
  scope: "read",
  schema: z.object({
    query: z.string().trim().max(200).optional(),
    status: z.enum(LEAD_STATUSES).optional(),
    urgency: z.enum(LEAD_URGENCIES).optional(),
    limit: z.number().int().min(1).max(100).default(25),
  }),
  execute: async (ctx, args) => {
    const conditions = [
      eq(contactTable.workspaceId, ctx.workspace.id),
      ne(contactTable.source, "DEMO"),
      ne(contactTable.name, "Demo Visitor"),
    ];
    if (args.query) {
      const pattern = `%${escapeLikePattern(args.query)}%`;
      conditions.push(
        or(
          sql`${contactTable.name} like ${pattern} escape '\\'`,
          sql`${contactTable.email} like ${pattern} escape '\\'`,
          sql`${contactTable.phone} like ${pattern} escape '\\'`,
          sql`${contactTable.serviceType} like ${pattern} escape '\\'`,
          sql`${contactTable.address} like ${pattern} escape '\\'`,
        )!,
      );
    }
    if (args.urgency) conditions.push(eq(contactTable.urgency, args.urgency));
    const baseWhere = and(...conditions);

    const [countRows, rows] = await Promise.all([
      ctx.db
        .select({ status: contactTable.leadStatus, count: sql<number>`count(*)`.mapWith(Number) })
        .from(contactTable)
        .where(baseWhere)
        .groupBy(contactTable.leadStatus),
      ctx.db
        .select()
        .from(contactTable)
        .where(args.status ? and(baseWhere, eq(contactTable.leadStatus, args.status)) : baseWhere)
        .orderBy(desc(contactTable.updatedAt))
        .limit(args.limit),
    ]);

    const counts: Record<string, number> = {};
    for (const status of LEAD_STATUSES) counts[status] = 0;
    let total = 0;
    for (const row of countRows) {
      counts[row.status] = row.count;
      total += row.count;
    }

    return {
      total,
      returned: rows.length,
      counts,
      leads: rows.map(mapLeadRow),
    };
  },
});

const createLeadTool = defineTool({
  name: "create_lead",
  scope: "write",
  schema: z.object({
    name: leadFieldsSchema.name,
    email: leadFieldsSchema.email,
    phone: leadFieldsSchema.phone,
    address: leadFieldsSchema.address,
    zipCode: leadFieldsSchema.zipCode,
    serviceType: leadFieldsSchema.serviceType,
    urgency: leadFieldsSchema.urgency.default("NORMAL"),
    leadStatus: leadFieldsSchema.leadStatus.default("NEW"),
    tags: leadFieldsSchema.tags,
    customFields: leadFieldsSchema.customFields,
  }),
  execute: async (ctx, args) => {
    const { db, workspace } = ctx;
    const email = normalizeLeadEmail(args.email);
    if (email) {
      const [existing] = await db
        .select({ id: contactTable.id })
        .from(contactTable)
        .where(and(eq(contactTable.workspaceId, workspace.id), eq(contactTable.email, email)))
        .limit(1);
      if (existing) throw new McpToolError("A lead with this email already exists.");
    }

    const nowIso = new Date().toISOString();
    const tags = normalizeLeadTags(args.tags ?? []);
    const customFields = cleanCustomFields(args.customFields ?? {});
    const [created] = await db
      .insert(contactTable)
      .values({
        id: randomUUID(),
        workspaceId: workspace.id,
        name: args.name,
        email,
        phone: normalizeNullableText(args.phone),
        address: normalizeNullableText(args.address),
        zipCode: normalizeNullableText(args.zipCode),
        serviceType: normalizeNullableText(args.serviceType),
        urgency: args.urgency,
        leadStatus: args.leadStatus,
        customFields: JSON.stringify(customFields),
        tags: JSON.stringify(tags),
        source: "MCP",
        captureContext: JSON.stringify({ via: "mcp", tokenId: ctx.token.id }),
        capturedAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      })
      .returning();
    if (!created) throw new McpToolError("Could not create lead.");

    return { ok: true, lead: mapLeadRow(created) };
  },
});

const updateLeadTool = defineTool({
  name: "update_lead",
  scope: "write",
  schema: z
    .object({
      contactId: z.string().trim().min(1).max(80),
      name: leadFieldsSchema.name.optional(),
      email: leadFieldsSchema.email,
      phone: leadFieldsSchema.phone,
      address: leadFieldsSchema.address,
      zipCode: leadFieldsSchema.zipCode,
      serviceType: leadFieldsSchema.serviceType,
      urgency: leadFieldsSchema.urgency,
      leadStatus: leadFieldsSchema.leadStatus,
      tags: leadFieldsSchema.tags,
      customFields: leadFieldsSchema.customFields,
    })
    .refine(
      (value) =>
        value.name !== undefined ||
        value.email !== undefined ||
        value.phone !== undefined ||
        value.address !== undefined ||
        value.zipCode !== undefined ||
        value.serviceType !== undefined ||
        value.urgency !== undefined ||
        value.leadStatus !== undefined ||
        value.tags !== undefined ||
        value.customFields !== undefined,
      { message: "Provide at least one field to update." },
    ),
  execute: async (ctx, args) => {
    const { db, workspace } = ctx;
    const [existing] = await db
      .select()
      .from(contactTable)
      .where(
        and(
          eq(contactTable.id, args.contactId),
          eq(contactTable.workspaceId, workspace.id),
          ne(contactTable.source, "DEMO"),
        ),
      )
      .limit(1);
    if (!existing) throw new McpToolError("Lead not found.");

    const updates: Partial<typeof contactTable.$inferInsert> = {};
    if (args.name !== undefined) updates.name = args.name;
    if (args.email !== undefined) {
      const email = normalizeLeadEmail(args.email);
      if (email) {
        const [duplicate] = await db
          .select({ id: contactTable.id })
          .from(contactTable)
          .where(
            and(
              eq(contactTable.workspaceId, workspace.id),
              eq(contactTable.email, email),
              ne(contactTable.id, existing.id),
            ),
          )
          .limit(1);
        if (duplicate) throw new McpToolError("A lead with this email already exists.");
      }
      updates.email = email;
    }
    if (args.phone !== undefined) updates.phone = normalizeNullableText(args.phone);
    if (args.address !== undefined) updates.address = normalizeNullableText(args.address);
    if (args.zipCode !== undefined) updates.zipCode = normalizeNullableText(args.zipCode);
    if (args.serviceType !== undefined) {
      updates.serviceType = normalizeNullableText(args.serviceType);
    }
    if (args.urgency !== undefined) updates.urgency = args.urgency;
    if (args.leadStatus !== undefined) updates.leadStatus = args.leadStatus;
    if (args.tags !== undefined) updates.tags = JSON.stringify(normalizeLeadTags(args.tags));
    if (args.customFields !== undefined) {
      updates.customFields = JSON.stringify(cleanCustomFields(args.customFields));
    }
    updates.updatedAt = new Date().toISOString();

    const [updated] = await db
      .update(contactTable)
      .set(updates)
      .where(and(eq(contactTable.id, existing.id), eq(contactTable.workspaceId, workspace.id)))
      .returning();
    if (!updated) throw new McpToolError("Lead not found.");

    return { ok: true, lead: mapLeadRow(updated) };
  },
});

const getInsightsTool = defineTool({
  name: "get_insights",
  scope: "read",
  schema: z.object({
    rangeDays: z.union([z.literal(7), z.literal(30), z.literal(90)]).default(30),
  }),
  execute: async (ctx, args) => {
    const timezone = normalizeTimezone(ctx.workspace.timezone);
    const today = formatInTimeZone(new Date(), timezone, "yyyy-MM-dd");
    const start = format(addDays(parseISO(today), 1 - args.rangeDays), "yyyy-MM-dd");
    const analytics = await getDashboardAnalytics(ctx.db, ctx.workspace.id, start, today, timezone);
    return { analytics };
  },
});

const getAgentSettingsTool = defineTool({
  name: "get_agent_settings",
  scope: "read",
  schema: emptyArgsSchema,
  execute: async (ctx) => {
    const saved = await ensureWorkspaceWidget(ctx.db, ctx.workspace.id);
    const publication = await getWidgetPublicationStatus(ctx.db, saved);
    return {
      workspace: {
        id: ctx.workspace.id,
        name: ctx.workspace.name,
        slug: ctx.workspace.slug,
        websiteUrl: ctx.workspace.websiteUrl ?? null,
        brandColor: ctx.workspace.brandColor,
        status: ctx.workspace.status,
        timezone: ctx.workspace.timezone,
      },
      widget: toWidgetWidgetConfig(saved),
      publication,
    };
  },
});

const agentHexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-f]{6}$/i, "Use a 6-digit hex color like #2f4bff.")
  .transform((value) => value.toLowerCase());

const agentPromptListSchema = z
  .array(z.string().trim().max(120, "Starter prompts must be 120 characters or fewer."))
  .max(8)
  .transform((items) =>
    items
      .map((item) => item.trim())
      .filter((item) => item.length > 0)
      .slice(0, 8),
  );

const updateAgentSettingsTool = defineTool({
  name: "update_agent_settings",
  scope: "write",
  schema: z
    .object({
      displayName: z.string().trim().min(1).max(60).optional(),
      welcomeMessage: z.string().trim().min(1).max(240).optional(),
      inputPlaceholder: z.string().trim().min(1).max(80).optional(),
      instructions: z.string().trim().min(1).max(4000).optional(),
      escalationKeywords: z.string().trim().min(1).max(500).optional(),
      emergencyPhone: z.string().trim().max(40).nullable().optional(),
      defaultCountryCode: z
        .string()
        .trim()
        .regex(/^[A-Za-z]{2}$/, "Use a 2-letter country code like US.")
        .transform((value) => value.toUpperCase())
        .optional(),
      starterPrompts: agentPromptListSchema.optional(),
      primaryColor: agentHexColorSchema.optional(),
      backgroundColor: agentHexColorSchema.optional(),
      textColor: agentHexColorSchema.optional(),
      userBubbleColor: agentHexColorSchema.optional(),
      userBubbleTextColor: agentHexColorSchema.optional(),
      botBubbleColor: agentHexColorSchema.optional(),
      botBubbleTextColor: agentHexColorSchema.optional(),
      logoUrl: z.string().trim().max(1000).nullable().optional(),
      avatarStyle: z.enum(["WINKFOLD", "LOGO"]).optional(),
      avatarVariant: z.string().trim().min(1).max(40).optional(),
      position: z.enum(["bottom-left", "bottom-right"]).optional(),
      openUiEnabled: z.boolean().optional(),
      enableLeadCapture: z.boolean().optional(),
      authorizedDomains: z.array(z.string().trim().min(1).max(255)).max(50).optional(),
      modelProvider: z.enum(["OPENAI", "OPENROUTER"]).optional(),
      modelName: z.string().trim().min(1).max(80).optional(),
    })
    .refine((value) => Object.values(value).some((entry) => entry !== undefined), {
      message: "Provide at least one Spark setting to update.",
    }),
  execute: async (ctx, args) => {
    const { db, workspace } = ctx;
    const saved = await ensureWorkspaceWidget(db, workspace.id);
    const nowIso = new Date().toISOString();
    const updates: Partial<typeof widgetTable.$inferInsert> = { updatedAt: nowIso };
    const updatedFields: string[] = [];
    const setField = (field: string, apply: () => void) => {
      if (
        Object.prototype.hasOwnProperty.call(args, field) &&
        args[field as keyof typeof args] !== undefined
      ) {
        apply();
        updatedFields.push(field);
      }
    };

    setField("displayName", () => {
      updates.displayName = args.displayName;
    });
    setField("welcomeMessage", () => {
      updates.welcomeMessage = args.welcomeMessage;
    });
    setField("inputPlaceholder", () => {
      updates.inputPlaceholder = args.inputPlaceholder;
    });
    setField("instructions", () => {
      updates.instructions = args.instructions;
    });
    setField("escalationKeywords", () => {
      updates.escalationKeywords = args.escalationKeywords;
    });
    setField("emergencyPhone", () => {
      const trimmed = args.emergencyPhone?.trim() ?? "";
      updates.emergencyPhone = trimmed ? trimmed : null;
    });
    setField("defaultCountryCode", () => {
      updates.defaultCountryCode = args.defaultCountryCode;
    });
    setField("starterPrompts", () => {
      const serialized = JSON.stringify(args.starterPrompts ?? []);
      updates.starterPrompts = serialized;
      updates.suggestions = serialized;
    });
    setField("primaryColor", () => {
      updates.primaryColor = args.primaryColor;
    });
    setField("backgroundColor", () => {
      updates.backgroundColor = args.backgroundColor;
    });
    setField("textColor", () => {
      updates.textColor = args.textColor;
    });
    setField("userBubbleColor", () => {
      updates.userBubbleColor = args.userBubbleColor;
    });
    setField("userBubbleTextColor", () => {
      updates.userBubbleTextColor = args.userBubbleTextColor;
    });
    setField("botBubbleColor", () => {
      updates.botBubbleColor = args.botBubbleColor;
    });
    setField("botBubbleTextColor", () => {
      updates.botBubbleTextColor = args.botBubbleTextColor;
    });
    setField("logoUrl", () => {
      const logoUrl = args.logoUrl;
      if (logoUrl === null || logoUrl === undefined || !logoUrl.trim()) {
        updates.logoUrl = null;
        return;
      }
      const normalized = normalizeLogoUrl(logoUrl);
      if (!normalized) {
        throw new McpToolInputError("Enter a valid http or https logo URL.");
      }
      updates.logoUrl = normalized;
    });
    setField("avatarStyle", () => {
      updates.avatarStyle = args.avatarStyle;
    });
    setField("avatarVariant", () => {
      updates.avatarVariant = args.avatarVariant;
    });
    setField("position", () => {
      updates.position = args.position;
    });
    setField("openUiEnabled", () => {
      updates.openUiEnabled = args.openUiEnabled;
    });
    setField("enableLeadCapture", () => {
      updates.enableLeadCapture = args.enableLeadCapture;
    });
    setField("authorizedDomains", () => {
      const domains: string[] = [];
      for (const rawValue of args.authorizedDomains ?? []) {
        const normalized = normalizeHostname(rawValue);
        if (!normalized) {
          throw new McpToolInputError(`Enter a valid domain. "${rawValue}" is not supported.`);
        }
        if (!domains.includes(normalized)) domains.push(normalized);
      }
      updates.authorizedDomains = JSON.stringify(domains);
    });
    if (args.modelProvider !== undefined || args.modelName !== undefined) {
      const nextProvider: WidgetModelProvider =
        args.modelProvider ?? (saved.modelProvider === "OPENROUTER" ? "OPENROUTER" : "OPENAI");
      const nextModel = args.modelName ?? saved.modelName;
      if (!widgetModelOptions[nextProvider].some((option) => option.value === nextModel)) {
        throw new McpToolInputError("Choose a supported model for the selected provider.");
      }
      if (args.modelProvider !== undefined) {
        updates.modelProvider = args.modelProvider;
        updatedFields.push("modelProvider");
      }
      if (args.modelName !== undefined) {
        updates.modelName = args.modelName;
        updatedFields.push("modelName");
      }
    }

    if (updatedFields.length === 0) {
      throw new McpToolInputError("Provide at least one Spark setting to update.");
    }

    await db
      .update(widgetTable)
      .set(updates)
      .where(and(eq(widgetTable.id, saved.id), eq(widgetTable.workspaceId, workspace.id)));

    await emitDomainEvent({
      db,
      workspaceId: workspace.id,
      type: "widget.settings_saved",
      entityId: saved.id,
      payload: { fields: updatedFields, via: "mcp" },
    });

    const updated = await ensureWorkspaceWidget(db, workspace.id);
    return {
      ok: true,
      updatedFields,
      widget: toWidgetWidgetConfig(updated),
      publication: await getWidgetPublicationStatus(db, updated),
    };
  },
});

const publishAgentTool = defineTool({
  name: "publish_agent",
  scope: "write",
  schema: emptyArgsSchema,
  execute: async (ctx) => {
    await ensureWorkspaceWidget(ctx.db, ctx.workspace.id);
    const result = await publishWidgetDraft(ctx.db, ctx.workspace.id, ctx.token.createdByUserId);
    if (!result.ok) throw new McpToolError(result.error);
    return {
      ok: true,
      version: result.widget.publishedVersion,
      widget: toWidgetWidgetConfig(result.widget),
      publication: await getWidgetPublicationStatus(ctx.db, result.widget),
    };
  },
});

const addKnowledgeTextTool = defineTool({
  name: "add_knowledge_text",
  scope: "write",
  schema: z.object({
    title: z.string().trim().min(2).max(140),
    content: z.string().trim().min(10).max(20_000),
  }),
  execute: async (ctx, args) => {
    const { db, workspace } = ctx;
    const now = new Date();
    const processingToken = now.getTime();
    const nowIso = now.toISOString();
    const docId = randomUUID();

    await db.insert(documentTable).values({
      id: docId,
      workspaceId: workspace.id,
      title: args.title,
      sourceType: "TEXT",
      mimeType: "text/plain",
      status: "PROCESSING",
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    try {
      const result = await indexDocumentContent(
        db,
        docId,
        args.content,
        workspace.id,
        processingToken,
        null,
      );
      if (result.status !== "indexed") {
        throw new Error("Source changed while indexing. Refresh and retry.");
      }
      await db
        .update(documentTable)
        .set({ lastSyncedAt: new Date().toISOString() })
        .where(
          and(
            eq(documentTable.id, docId),
            eq(documentTable.workspaceId, workspace.id),
            eq(documentTable.status, "READY"),
            eq(documentTable.updatedAt, new Date(result.readyToken).toISOString()),
          ),
        );
      return { ok: true, id: docId, title: args.title, status: "READY" };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not index text.";
      await db
        .update(documentTable)
        .set({
          status: "FAILED",
          errorMessage: message.slice(0, 240),
          updatedAt: new Date().toISOString(),
        })
        .where(and(eq(documentTable.id, docId), eq(documentTable.workspaceId, workspace.id)));
      throw new McpToolError(message);
    }
  },
});

const DEFAULT_URL_SYNC_INTERVAL_HOURS = 168;
const HOUR_MS = 60 * 60 * 1_000;

function knowledgeUrlSyncSettings(mode: "URL" | "SITEMAP", fromMs: number) {
  if (mode === "SITEMAP") return { syncIntervalHours: null, nextSyncAt: null };
  return {
    syncIntervalHours: DEFAULT_URL_SYNC_INTERVAL_HOURS,
    nextSyncAt: new Date(fromMs + DEFAULT_URL_SYNC_INTERVAL_HOURS * HOUR_MS).toISOString(),
  };
}

const addKnowledgeUrlTool = defineTool({
  name: "add_knowledge_url",
  scope: "write",
  schema: z.object({
    url: z.string().trim().min(4).max(500),
    title: z.string().trim().max(140).optional(),
    mode: z.enum(["URL", "SITEMAP"]).default("URL"),
  }),
  execute: async (ctx, args) => {
    const { db, workspace } = ctx;
    let safeUrl: URL;
    try {
      const normalizedUrl = /^https?:\/\//i.test(args.url) ? args.url : `https://${args.url}`;
      safeUrl = assertPublicHttpUrl(normalizedUrl);
    } catch (error) {
      throw new McpToolInputError(error instanceof Error ? error.message : "Enter a valid URL.");
    }

    const now = new Date();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();
    const [existing] = await db
      .select()
      .from(documentTable)
      .where(
        and(eq(documentTable.workspaceId, workspace.id), eq(documentTable.sourceUrl, safeUrl.href)),
      )
      .orderBy(desc(documentTable.updatedAt))
      .limit(1);

    let docId: string;
    let processingToken: number;
    let updatedAt: string;
    const defaultTitle = safeUrl.hostname + (safeUrl.pathname === "/" ? "" : safeUrl.pathname);
    const title = (args.title?.trim() || existing?.title || defaultTitle).slice(0, 140);
    const syncSettings = knowledgeUrlSyncSettings(args.mode, nowMs);

    if (existing) {
      if (existing.status === "PROCESSING" && !isProcessingClaimStale(existing.updatedAt, nowMs)) {
        throw new McpToolError("This URL is already indexing. Wait for it to finish or sync it.");
      }
      if (
        (existing.status === "READY" || existing.status === "FAILED") &&
        isActiveRefreshLease(existing.updatedAt, nowMs)
      ) {
        throw new McpToolError("This URL is already syncing. Try again shortly.");
      }
      processingToken = nextProcessingToken(existing.updatedAt, nowMs);
      updatedAt = new Date(processingToken).toISOString();
      const [claimed] = await db
        .update(documentTable)
        .set({
          title,
          sourceType: args.mode,
          sourceUrl: safeUrl.href,
          mimeType: args.mode === "SITEMAP" ? "application/xml" : "text/markdown",
          status: "PROCESSING",
          errorMessage: null,
          syncIntervalHours: syncSettings.syncIntervalHours,
          nextSyncAt: syncSettings.nextSyncAt,
          updatedAt,
        })
        .where(
          and(
            eq(documentTable.id, existing.id),
            eq(documentTable.workspaceId, workspace.id),
            eq(documentTable.status, existing.status),
            eq(documentTable.updatedAt, existing.updatedAt),
          ),
        )
        .returning({ id: documentTable.id });
      if (!claimed) throw new McpToolError("Source changed. Refresh and retry.");
      docId = existing.id;
    } else {
      processingToken = nowMs;
      updatedAt = nowIso;
      docId = randomUUID();
      await db.insert(documentTable).values({
        id: docId,
        workspaceId: workspace.id,
        title,
        sourceType: args.mode,
        sourceUrl: safeUrl.href,
        mimeType: args.mode === "SITEMAP" ? "application/xml" : "text/markdown",
        status: "PROCESSING",
        syncIntervalHours: syncSettings.syncIntervalHours,
        lastSyncedAt: null,
        nextSyncAt: syncSettings.nextSyncAt,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    try {
      const { text, warning } = await extractDocumentContent({
        sourceType: args.mode,
        sourceUrl: safeUrl.href,
      });
      const result = await indexDocumentContent(
        db,
        docId,
        text,
        workspace.id,
        processingToken,
        warning,
      );
      if (result.status !== "indexed") {
        throw new Error("Source changed while indexing. Refresh and retry.");
      }
      const nextSyncAt = knowledgeUrlSyncSettings(args.mode, Date.now()).nextSyncAt;
      await db
        .update(documentTable)
        .set({ lastSyncedAt: new Date().toISOString(), nextSyncAt })
        .where(
          and(
            eq(documentTable.id, docId),
            eq(documentTable.workspaceId, workspace.id),
            eq(documentTable.status, "READY"),
            eq(documentTable.updatedAt, new Date(result.readyToken).toISOString()),
          ),
        );
      return { ok: true, id: docId, title, refreshed: Boolean(existing), warning };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not index URL.";
      const failureStatus = existing?.status === "READY" ? "READY" : "FAILED";
      await db
        .update(documentTable)
        .set({
          status: failureStatus,
          errorMessage: message.slice(0, 240),
          updatedAt: new Date().toISOString(),
        })
        .where(
          and(
            eq(documentTable.id, docId),
            eq(documentTable.workspaceId, workspace.id),
            eq(documentTable.status, "PROCESSING"),
            eq(documentTable.updatedAt, updatedAt),
          ),
        );
      throw new McpToolError(message);
    }
  },
});

const deleteKnowledgeSourceTool = defineTool({
  name: "delete_knowledge_source",
  scope: "write",
  schema: z.object({ documentId: z.string().trim().min(1).max(128) }),
  execute: async (ctx, args) => {
    const { db, workspace } = ctx;
    const existing = await db.query.document.findFirst({
      where: (fields, ops) =>
        ops.and(ops.eq(fields.id, args.documentId), ops.eq(fields.workspaceId, workspace.id)),
    });
    if (!existing) throw new McpToolError("Source not found.");

    await deleteDocumentFromHybridIndex(db, {
      workspaceId: workspace.id,
      documentId: existing.id,
    });
    if (existing.storageKey) {
      await deleteR2Object(existing.storageKey).catch(() => {});
    }
    await db
      .delete(documentTable)
      .where(and(eq(documentTable.id, existing.id), eq(documentTable.workspaceId, workspace.id)));
    await emitDomainEvent({
      db,
      workspaceId: workspace.id,
      type: "knowledge.source_deleted",
      entityId: existing.id,
      payload: { via: "mcp" },
    });
    return { ok: true, id: existing.id, title: existing.title };
  },
});

const deleteQaPairTool = defineTool({
  name: "delete_qa_pair",
  scope: "write",
  schema: z.object({ id: z.string().trim().min(1).max(128) }),
  execute: async (ctx, args) => {
    const { db, workspace } = ctx;
    const existing = await db.query.qaPair.findFirst({
      where: (fields, ops) =>
        ops.and(ops.eq(fields.id, args.id), ops.eq(fields.workspaceId, workspace.id)),
    });
    if (!existing) throw new McpToolError("Q&A pair not found.");

    await upsertQaPairHybridIndex(db, {
      workspaceId: workspace.id,
      qaPairId: existing.id,
      question: existing.question,
      answer: existing.answer,
      enabled: false,
    });
    await db
      .delete(qaPairTable)
      .where(and(eq(qaPairTable.id, existing.id), eq(qaPairTable.workspaceId, workspace.id)));
    await emitDomainEvent({
      db,
      workspaceId: workspace.id,
      type: "knowledge.qa_changed",
      entityId: existing.id,
      payload: { via: "mcp" },
    });
    return { ok: true, id: existing.id, question: existing.question };
  },
});

export const MCP_TOOLS: readonly McpToolDefinition[] = [
  workspaceOverviewTool,
  searchKnowledgeTool,
  listKnowledgeSourcesTool,
  listQaPairsTool,
  listConversationsTool,
  getConversationTool,
  listLeadsTool,
  getInsightsTool,
  getAgentSettingsTool,
  addQaPairTool,
  deleteQaPairTool,
  addKnowledgeTextTool,
  addKnowledgeUrlTool,
  deleteKnowledgeSourceTool,
  updateAgentSettingsTool,
  publishAgentTool,
  replyToConversationTool,
  updateConversationTool,
  createLeadTool,
  updateLeadTool,
];

export async function executeMcpTool(
  ctx: McpAuthContext,
  name: string,
  rawArgs: unknown,
): Promise<Record<string, unknown>> {
  const tool = MCP_TOOLS.find((entry) => entry.name === name);
  if (!tool) throw new McpToolNotFoundError(name);
  if (!hasMcpScope(ctx.scopes, tool.scope)) throw new McpToolScopeError(tool.scope);

  const result = await tool.execute(ctx, rawArgs);

  if (tool.scope === "write") {
    try {
      await emitDomainEvent({
        db: ctx.db,
        workspaceId: ctx.workspace.id,
        type: "mcp.tool_called",
        entityId: ctx.token.id,
        payload: { tool: tool.name, tokenId: ctx.token.id },
      });
    } catch {
      // Audit failures must not invalidate an already committed workspace change.
    }
  }

  return result;
}

export function getMcpToolSchema(tool: McpToolDefinition) {
  return z.toJSONSchema(tool.schema, { io: "input" });
}
