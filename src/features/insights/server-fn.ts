import { randomUUID } from "node:crypto";

import { createServerFn } from "@tanstack/react-start";
import { addDays, format, parseISO } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import { and, desc, eq, gte, lt } from "drizzle-orm";
import { z } from "zod";

import { resolveAnalyticsDateRange } from "@/features/analytics/date-range";
import { getWidgetConversationCond } from "@/features/widget/server/widget-data-filters";
import { getDashboardAnalytics } from "@/features/analytics/server/dashboard-analytics";
import type { DashboardAnalytics } from "@/features/analytics/types";
import { normalizeTimezone } from "@/features/conversations/snooze-schedule";
import { upsertQaPairHybridIndex } from "@/features/knowledge/server/hybrid-index";
import { requireKnowledgeManager } from "@/features/knowledge/server/permissions.server";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import {
  conversation,
  csatResponse as csatResponseTable,
  knowledgeGapReview as knowledgeGapReviewTable,
  qaPair as qaPairTable,
} from "@/lib/db/schema";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const QUESTION_HASH = /^[0-9a-f]{64}$/;

const insightsRangeSchema = z.union([z.literal(7), z.literal(30), z.literal(90)]);

export type InsightsRange = z.infer<typeof insightsRangeSchema>;

const insightsFilterSchema = z.object({
  range: insightsRangeSchema.optional(),
  from: z.string().regex(DATE_ONLY).optional(),
  to: z.string().regex(DATE_ONLY).optional(),
});

function resolveFilter(data: z.infer<typeof insightsFilterSchema>, timezone: string) {
  if (data.from !== undefined || data.to !== undefined)
    return resolveAnalyticsDateRange(data.from, data.to, timezone);
  const today = formatInTimeZone(new Date(), timezone, "yyyy-MM-dd");
  const start = format(addDays(parseISO(today), 1 - (data.range ?? 30)), "yyyy-MM-dd");
  return resolveAnalyticsDateRange(start, today, timezone);
}

export const getInsightsData = createServerFn({ method: "GET" })
  .validator(insightsFilterSchema)
  .handler(async ({ data }): Promise<DashboardAnalytics> => {
    const { db, workspace } = await requireDashboardContext();
    const timezone = normalizeTimezone(workspace.timezone);

    const { startDate: from, endDate: to } = resolveFilter(data, timezone);
    return getDashboardAnalytics(db, workspace.id, from, to, workspace.timezone);
  });

export type CsatSummary = {
  average: number | null;
  total: number;
  distribution: { 1: number; 2: number; 3: number; 4: number; 5: number };
  comments: Array<{
    id: string;
    rating: number;
    comment: string;
    createdAt: string;
  }>;
  dateRange: { start: string; end: string };
};

export const getCsatSummary = createServerFn({ method: "GET" })
  .validator(insightsFilterSchema)
  .handler(async ({ data }): Promise<CsatSummary> => {
    const { db, workspace } = await requireDashboardContext();
    const timezone = normalizeTimezone(workspace.timezone);

    const { startDate: from, endDate: to, startAt, endBefore } = resolveFilter(data, timezone);
    const rows = await db
      .select({
        id: csatResponseTable.id,
        rating: csatResponseTable.rating,
        comment: csatResponseTable.comment,
        createdAt: csatResponseTable.createdAt,
      })
      .from(csatResponseTable)
      .innerJoin(conversation, eq(conversation.id, csatResponseTable.conversationId))
      .where(
        and(
          eq(csatResponseTable.workspaceId, workspace.id),
          gte(csatResponseTable.createdAt, startAt.toISOString()),
          getWidgetConversationCond(conversation, workspace.id),
          lt(csatResponseTable.createdAt, endBefore.toISOString()),
        ),
      )
      .orderBy(desc(csatResponseTable.createdAt));

    const distribution: CsatSummary["distribution"] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let total = 0;
    let sum = 0;
    for (const row of rows) {
      if (!Number.isInteger(row.rating) || row.rating < 1 || row.rating > 5) continue;
      const rating = row.rating as 1 | 2 | 3 | 4 | 5;
      distribution[rating] += 1;
      total += 1;
      sum += rating;
    }

    const comments = rows
      .filter((row) => row.comment !== null && row.comment.trim() !== "")
      .slice(0, 10)
      .map((row) => ({
        id: row.id,
        rating: row.rating,
        comment: (row.comment ?? "").trim(),
        createdAt: row.createdAt,
      }));

    return {
      average: total > 0 ? Math.round((sum / total) * 100) / 100 : null,
      total,
      distribution,
      comments,
      dateRange: { start: from, end: to },
    };
  });

export const resolveKnowledgeGap = createServerFn({ method: "POST" })
  .validator(
    z.object({
      questionHash: z.string().regex(QUESTION_HASH),
      question: z.string().trim().min(1).max(1000),
      status: z.enum(["OPEN", "RESOLVED", "IGNORED"]),
    }),
  )
  .handler(async ({ data }) => {
    const { db, session, workspace } = await requireKnowledgeManager();
    const now = new Date().toISOString();

    await db
      .insert(knowledgeGapReviewTable)
      .values({
        workspaceId: workspace.id,
        questionHash: data.questionHash,
        status: data.status,
        reviewedByUserId: session.user.id,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [knowledgeGapReviewTable.workspaceId, knowledgeGapReviewTable.questionHash],
        set: {
          status: data.status,
          reviewedByUserId: session.user.id,
          updatedAt: now,
        },
      });

    return { ok: true };
  });

export const createAnswerFromGap = createServerFn({ method: "POST" })
  .validator(
    z.object({
      questionHash: z.string().regex(QUESTION_HASH),
      question: z.string().trim().min(3).max(1000),
      answer: z.string().trim().min(3).max(4000),
      category: z.string().trim().min(2).max(40).default("INSIGHTS"),
    }),
  )
  .handler(async ({ data }) => {
    const { db, session, workspace } = await requireKnowledgeManager();
    const now = new Date().toISOString();
    const qaPairId = randomUUID();
    const category = data.category.trim().toUpperCase().slice(0, 40) || "INSIGHTS";

    await db.insert(qaPairTable).values({
      id: qaPairId,
      workspaceId: workspace.id,
      question: data.question,
      answer: data.answer,
      category,
      enabled: true,
      createdAt: now,
      updatedAt: now,
    });

    await upsertQaPairHybridIndex(db, {
      workspaceId: workspace.id,
      qaPairId,
      question: data.question,
      answer: data.answer,
      enabled: true,
    });

    await db
      .insert(knowledgeGapReviewTable)
      .values({
        workspaceId: workspace.id,
        questionHash: data.questionHash,
        status: "RESOLVED",
        reviewedByUserId: session.user.id,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [knowledgeGapReviewTable.workspaceId, knowledgeGapReviewTable.questionHash],
        set: {
          status: "RESOLVED",
          reviewedByUserId: session.user.id,
          updatedAt: now,
        },
      });

    return { qaPairId };
  });
