import { requireKnowledgeManager } from "@/features/knowledge/server/permissions.server";
import { randomUUID } from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";

import {
  isActiveRefreshLease,
  isProcessingClaimStale,
  nextProcessingToken,
} from "@/features/knowledge/processing";
import { extractDocumentContent, indexDocumentContent } from "@/features/knowledge/server/extract";
import {
  deleteDocumentFromHybridIndex,
  upsertQaPairHybridIndex,
} from "@/features/knowledge/server/hybrid-index";
import {
  retrieveKnowledgeContextDetailedWith,
  type KnowledgeRetrievalLane,
  type KnowledgeRetrievalScoreKind,
  type KnowledgeRetrievalStrategy,
} from "@/features/knowledge/server/retrieval";
import { assertPublicHttpUrl } from "@/features/knowledge/server/safe-fetch";
import { emitDomainEvent } from "@/lib/events/domain-events";

import { canManageWorkspace } from "@/lib/auth/permissions";
import { PAID_PLAN_REQUIRED_MESSAGE } from "@/lib/billing/access";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { deleteR2Object, putR2Object } from "@/lib/cloudflare/r2";
import type { Db } from "@/lib/db/client";
import { chunkArray } from "@/lib/db/utils";
import {
  document as documentTable,
  documentChunk as documentChunkTable,
  documentRevision as documentRevisionTable,
  qaPair as qaPairTable,
} from "@/lib/db/schema";

const ALLOWED_SOURCE_MIMES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
]);

const MAX_SOURCE_BYTES = 5 * 1024 * 1024;
const DEFAULT_URL_SYNC_INTERVAL_HOURS = 168;
const HOUR_MS = 60 * 60 * 1_000;

function sourceSyncSettings(mode: "URL" | "SITEMAP", fromMs: number) {
  if (mode === "SITEMAP") return { syncIntervalHours: null, nextSyncAt: null };
  return {
    syncIntervalHours: DEFAULT_URL_SYNC_INTERVAL_HOURS,
    nextSyncAt: new Date(fromMs + DEFAULT_URL_SYNC_INTERVAL_HOURS * HOUR_MS).toISOString(),
  };
}

function sanitizeFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "document.txt";
  return base.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 80) || "document.txt";
}

function sourceTypeFromMimeOrName(mimeType: string, fileName: string): "PDF" | "DOCX" | "TXT" {
  const lower = fileName.toLowerCase();
  if (mimeType === "application/pdf" || lower.endsWith(".pdf")) return "PDF";
  if (
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    lower.endsWith(".docx")
  ) {
    return "DOCX";
  }
  return "TXT";
}

export type KnowledgeDocumentRow = {
  id: string;
  title: string;
  sourceType: string;
  sourceUrl: string | null;
  status: string;
  errorMessage: string | null;
  chunkCount: number;
  lastSyncedAt: string | null;
  updatedAt: string;
  createdAt: string;
  mimeType: string | null;
  pageCount: number;
  syncIntervalHours: number | null;
  nextSyncAt: string | null;
  revisionNumber: number | null;
  revisionCreatedAt: string | null;
  revisionCount: number;
};

export type KnowledgeQaRow = {
  id: string;
  question: string;
  answer: string;
  category: string;
  enabled: boolean;
  updatedAt: string;
};

export type KnowledgeTestOutcome = "matches" | "no_match" | "no_sources";

export type KnowledgeTestMatch = {
  matchId: string;
  documentId: string;
  title: string;
  sourceKind: "document" | "qa_pair";
  sourceType: string;
  sourceUrl: string | null;
  revisionId: string | null;
  revisionNumber: number | null;
  snippet: string;
  score: number;
  scoreKind: KnowledgeRetrievalScoreKind;
  matchLanes: KnowledgeRetrievalLane[];
};

export type KnowledgeTestResult = {
  query: string;
  outcome: KnowledgeTestOutcome;
  strategy: KnowledgeRetrievalStrategy;
  indexedSources: number;
  latencyMs: number;
  matches: KnowledgeTestMatch[];
};

export const listWorkspaceKnowledge = createServerFn({ method: "GET" }).handler(async () => {
  const ctx = await requireDashboardContext({ allowInactive: true });
  if (!ctx.entitlement.active && ctx.workspace.status !== "DEMO") {
    throw new Error(PAID_PLAN_REQUIRED_MESSAGE);
  }
  const { db, workspace } = ctx;

  const [docs, qaRows, chunkCounts, currentRevisions, revisionCounts] = await Promise.all([
    db
      .select()
      .from(documentTable)
      .where(eq(documentTable.workspaceId, workspace.id))
      .orderBy(desc(documentTable.updatedAt)),
    db
      .select()
      .from(qaPairTable)
      .where(eq(qaPairTable.workspaceId, workspace.id))
      .orderBy(desc(qaPairTable.updatedAt)),
    db
      .select({
        documentId: documentChunkTable.documentId,
        count: sql<number>`count(*)`,
      })
      .from(documentChunkTable)
      .innerJoin(documentTable, eq(documentTable.id, documentChunkTable.documentId))
      .where(eq(documentTable.workspaceId, workspace.id))
      .groupBy(documentChunkTable.documentId),
    db
      .select({
        documentId: documentRevisionTable.documentId,
        revisionNumber: documentRevisionTable.revisionNumber,
        createdAt: documentRevisionTable.createdAt,
      })
      .from(documentRevisionTable)
      .where(
        and(
          eq(documentRevisionTable.workspaceId, workspace.id),
          eq(documentRevisionTable.status, "CURRENT"),
        ),
      ),
    db
      .select({
        documentId: documentRevisionTable.documentId,
        count: sql<number>`count(*)`,
      })
      .from(documentRevisionTable)
      .where(eq(documentRevisionTable.workspaceId, workspace.id))
      .groupBy(documentRevisionTable.documentId),
  ]);

  const chunkCountMap = new Map(chunkCounts.map((r) => [r.documentId, Number(r.count)]));
  const currentRevisionMap = new Map(currentRevisions.map((r) => [r.documentId, r]));
  const revisionCountMap = new Map(revisionCounts.map((r) => [r.documentId, Number(r.count)]));

  const documents: KnowledgeDocumentRow[] = docs.map((d) => {
    const currentRevision = currentRevisionMap.get(d.id);
    return {
      id: d.id,
      title: d.title,
      sourceType: d.sourceType,
      sourceUrl: d.sourceUrl,
      status: d.status,
      errorMessage: d.errorMessage,
      chunkCount: chunkCountMap.get(d.id) ?? 0,
      lastSyncedAt: d.lastSyncedAt,
      updatedAt: d.updatedAt,
      createdAt: d.createdAt,
      mimeType: d.mimeType,
      pageCount: d.pageCount,
      syncIntervalHours: d.syncIntervalHours,
      nextSyncAt: d.nextSyncAt,
      revisionNumber: currentRevision?.revisionNumber ?? null,
      revisionCreatedAt: currentRevision?.createdAt ?? null,
      revisionCount: revisionCountMap.get(d.id) ?? 0,
    };
  });

  const qaPairs: KnowledgeQaRow[] = qaRows.map((q) => ({
    id: q.id,
    question: q.question,
    answer: q.answer,
    category: q.category,
    enabled: q.enabled,
    updatedAt: q.updatedAt,
  }));

  return {
    workspaceId: workspace.id,
    canManage: canManageWorkspace(ctx.membership.role),
    workspaceName: workspace.name,
    documents,
    qaPairs,
    totals: {
      sources: documents.length,
      chunks: documents.reduce((sum, d) => sum + d.chunkCount, 0),
      qaPairs: qaPairs.length,
    },
  };
});

export const addUrlSource = createServerFn({ method: "POST" })
  .validator(
    z.object({
      url: z.string().trim().min(4).max(500),
      title: z.string().trim().max(140).optional(),
      mode: z.enum(["URL", "SITEMAP"]).default("URL"),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requireKnowledgeManager();
    const { db, workspace } = ctx;

    const normalizedUrl = /^https?:\/\//i.test(data.url) ? data.url : `https://${data.url}`;
    const safeUrl = assertPublicHttpUrl(normalizedUrl);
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
    const title = (data.title?.trim() || existing?.title || defaultTitle).slice(0, 140);
    const syncSettings = sourceSyncSettings(data.mode, nowMs);

    if (existing) {
      if (existing.status === "PROCESSING" && !isProcessingClaimStale(existing.updatedAt, nowMs)) {
        throw new Error("This URL is already indexing. Wait for it to finish or sync it.");
      }
      if (
        (existing.status === "READY" || existing.status === "FAILED") &&
        isActiveRefreshLease(existing.updatedAt, nowMs)
      ) {
        throw new Error("This URL is already syncing. Try again shortly.");
      }
      processingToken = nextProcessingToken(existing.updatedAt, nowMs);
      updatedAt = new Date(processingToken).toISOString();
      const [claimed] = await db
        .update(documentTable)
        .set({
          title,
          sourceType: data.mode,
          sourceUrl: safeUrl.href,
          mimeType: data.mode === "SITEMAP" ? "application/xml" : "text/markdown",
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
      if (!claimed) throw new Error("Source changed. Refresh and retry.");
      docId = existing.id;
    } else {
      processingToken = nowMs;
      updatedAt = nowIso;
      docId = randomUUID();
      await db.insert(documentTable).values({
        id: docId,
        workspaceId: workspace.id,
        title,
        sourceType: data.mode,
        sourceUrl: safeUrl.href,
        mimeType: data.mode === "SITEMAP" ? "application/xml" : "text/markdown",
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
        sourceType: data.mode,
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
      const nextSyncAt = sourceSyncSettings(data.mode, Date.now()).nextSyncAt;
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
      return { ok: true, id: docId, refreshed: Boolean(existing), warning };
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
      throw new Error(message);
    }
  });

export const addTextSource = createServerFn({ method: "POST" })
  .validator(
    z.object({
      title: z.string().trim().min(2).max(140),
      content: z.string().trim().min(10).max(50_000),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requireKnowledgeManager();
    const { db, workspace } = ctx;

    const now = new Date();
    const processingToken = now.getTime();
    const nowIso = now.toISOString();
    const docId = randomUUID();

    await db.insert(documentTable).values({
      id: docId,
      workspaceId: workspace.id,
      title: data.title,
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
        data.content,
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
      return { ok: true, id: docId };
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
      throw new Error(message);
    }
  });

export const uploadFileSource = createServerFn({ method: "POST" })
  .validator(
    z.object({
      fileName: z.string().min(1).max(160),
      mimeType: z.string().min(1).max(120),
      base64: z.string().min(1).max(7_500_000),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requireKnowledgeManager();
    const { db, workspace } = ctx;

    if (!ALLOWED_SOURCE_MIMES.has(data.mimeType)) {
      throw new Error("Unsupported file type. Use PDF, DOCX, or TXT.");
    }

    const buffer = Buffer.from(data.base64, "base64");
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_SOURCE_BYTES) {
      throw new Error("File must be between 1 byte and 5 MB.");
    }

    const safeName = sanitizeFilename(data.fileName);
    const storageKey = `${workspace.id}/sources/${randomUUID()}-${safeName}`;
    const sourceType = sourceTypeFromMimeOrName(data.mimeType, data.fileName);

    await putR2Object({
      key: storageKey,
      body: buffer,
      contentType: data.mimeType,
    });

    const now = new Date();
    const processingToken = now.getTime();
    const nowIso = now.toISOString();
    const docId = randomUUID();

    await db.insert(documentTable).values({
      id: docId,
      workspaceId: workspace.id,
      title: safeName.slice(0, 140),
      sourceType,
      storageKey,
      mimeType: data.mimeType,
      status: "PROCESSING",
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    try {
      const { text, warning } = await extractDocumentContent({
        sourceType,
        storageKey,
        mimeType: data.mimeType,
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
      return { ok: true, id: docId, warning };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not index file.";
      await db
        .update(documentTable)
        .set({
          status: "FAILED",
          errorMessage: message.slice(0, 240),
          updatedAt: new Date().toISOString(),
        })
        .where(and(eq(documentTable.id, docId), eq(documentTable.workspaceId, workspace.id)));
      throw new Error(message);
    }
  });

const sourceId = z.string().trim().min(1).max(128);

export const inspectSource = createServerFn({ method: "GET" })
  .validator(z.object({ documentId: sourceId, offset: z.number().int().min(0).max(1000000) }))
  .handler(async ({ data }) => {
    const { db, workspace } = await requireDashboardContext();
    const rows = await db
      .select({ id: documentChunkTable.id, content: documentChunkTable.content })
      .from(documentChunkTable)
      .innerJoin(documentTable, eq(documentTable.id, documentChunkTable.documentId))
      .where(
        and(eq(documentTable.workspaceId, workspace.id), eq(documentTable.id, data.documentId)),
      )
      .orderBy(documentChunkTable.position, documentChunkTable.id)
      .limit(6)
      .offset(data.offset);
    return { chunks: rows.slice(0, 5), more: rows.length > 5 };
  });

export const renameSource = createServerFn({ method: "POST" })
  .validator(z.object({ documentId: sourceId, title: z.string().trim().min(1).max(140) }))
  .handler(async ({ data }) => {
    const { db, workspace } = await requireKnowledgeManager();
    // D1 batches roll back both writes together if the search index cannot be updated.
    const [saved] = await db.$client.batch([
      db.$client
        .prepare('UPDATE document SET title = ? WHERE "workspaceId" = ? AND id = ? RETURNING id')
        .bind(data.title, workspace.id, data.documentId),
      db.$client
        .prepare(
          'UPDATE document_chunk_fts SET title = ? WHERE workspace_id = ? AND document_id = ? AND EXISTS (SELECT 1 FROM document WHERE "workspaceId" = ? AND id = ?)',
        )
        .bind(data.title, workspace.id, data.documentId, workspace.id, data.documentId),
    ]);
    if (!saved?.results.length) throw new Error("Source not found.");
    return { id: data.documentId };
  });

export const resyncDocumentSource = createServerFn({ method: "POST" })
  .validator(z.object({ documentId: sourceId }))
  .handler(async ({ data }) => {
    const { db, workspace } = await requireKnowledgeManager();
    const scope = and(
      eq(documentTable.workspaceId, workspace.id),
      eq(documentTable.id, data.documentId),
    );
    const [doc] = await db.select().from(documentTable).where(scope).limit(1);
    if (!doc) throw new Error("Source not found.");
    const nowMs = Date.now();
    if (
      (doc.status === "READY" || doc.status === "FAILED") &&
      isActiveRefreshLease(doc.updatedAt, nowMs)
    )
      throw new Error("Source is already syncing. Try again shortly.");
    const staleProcessing =
      doc.status === "PROCESSING" && isProcessingClaimStale(doc.updatedAt, nowMs);
    if (doc.status !== "READY" && doc.status !== "FAILED" && !staleProcessing)
      throw new Error(
        doc.status === "PROCESSING"
          ? "Source is still syncing. Try again shortly."
          : "Source is not available to sync.",
      );
    if (
      (doc.storageKey && !doc.storageKey.startsWith(workspace.id + "/")) ||
      (!doc.sourceUrl && !doc.storageKey)
    )
      throw new Error("No original file available. Add the source again.");
    const token = nextProcessingToken(doc.updatedAt, nowMs);
    const updatedAt = new Date(token).toISOString();
    const [claimed] = await db
      .update(documentTable)
      .set({ status: "PROCESSING", errorMessage: null, updatedAt })
      .where(
        and(
          scope,
          eq(documentTable.updatedAt, doc.updatedAt),
          eq(documentTable.status, doc.status),
        ),
      )
      .returning({ id: documentTable.id });
    if (!claimed) throw new Error("Source changed. Refresh and retry.");

    const restoreStatus = doc.status === "PROCESSING" ? "FAILED" : doc.status;
    const failClaim = async (message: string) => {
      await db
        .update(documentTable)
        .set({
          status: restoreStatus,
          errorMessage: message.slice(0, 240),
          updatedAt: new Date().toISOString(),
        })
        .where(
          and(
            scope,
            eq(documentTable.status, "PROCESSING"),
            eq(documentTable.updatedAt, updatedAt),
          ),
        )
        .catch(() => {});
    };

    let extracted: Awaited<ReturnType<typeof extractDocumentContent>>;
    try {
      extracted = await extractDocumentContent(doc);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not extract source content.";
      await failClaim(message);
      throw new Error(message);
    }

    try {
      const result = await indexDocumentContent(
        db,
        doc.id,
        extracted.text,
        workspace.id,
        token,
        extracted.warning,
      );
      if (result.status !== "indexed") throw new Error("Source changed while indexing.");
      const intervalHours =
        doc.sourceType === "URL"
          ? (doc.syncIntervalHours ?? DEFAULT_URL_SYNC_INTERVAL_HOURS)
          : null;
      const nextSyncAt = intervalHours
        ? new Date(Date.now() + intervalHours * HOUR_MS).toISOString()
        : null;
      await db
        .update(documentTable)
        .set({ lastSyncedAt: new Date().toISOString(), nextSyncAt })
        .where(
          and(
            scope,
            eq(documentTable.status, "READY"),
            eq(documentTable.updatedAt, new Date(result.readyToken).toISOString()),
          ),
        );
      return { warning: extracted.warning };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Sync failed.";
      await failClaim(message);
      throw new Error(message);
    }
  });

async function setDocumentSourceEnabledInWorkspace(
  db: Db,
  workspaceId: string,
  documentId: string,
  enabled: boolean,
) {
  const scope = and(eq(documentTable.workspaceId, workspaceId), eq(documentTable.id, documentId));
  const [source] = await db
    .select({
      id: documentTable.id,
      status: documentTable.status,
      updatedAt: documentTable.updatedAt,
    })
    .from(documentTable)
    .where(scope)
    .limit(1);
  if (!source) return { outcome: "not_found" as const };
  if (source.status === "PROCESSING" && !isProcessingClaimStale(source.updatedAt))
    return { outcome: "processing" as const };
  const [chunk] = await db
    .select({ id: documentChunkTable.id })
    .from(documentChunkTable)
    .where(eq(documentChunkTable.documentId, documentId))
    .limit(1);
  const nextStatus = enabled ? (chunk ? "READY" : "FAILED") : "DISABLED";
  const [updated] = await db
    .update(documentTable)
    .set({
      status: nextStatus,
      errorMessage: enabled && !chunk ? "No indexed content is available. Retry indexing." : null,
      updatedAt: new Date().toISOString(),
    })
    .where(
      and(
        scope,
        eq(documentTable.status, source.status),
        eq(documentTable.updatedAt, source.updatedAt),
      ),
    )
    .returning({ id: documentTable.id, status: documentTable.status });
  if (!updated) return { outcome: "changed" as const };
  return { outcome: "updated" as const, source: updated };
}

export const setDocumentSourceEnabled = createServerFn({ method: "POST" })
  .validator(z.object({ documentId: sourceId, enabled: z.boolean() }))
  .handler(async ({ data }) => {
    const { db, workspace } = await requireKnowledgeManager();
    const result = await setDocumentSourceEnabledInWorkspace(
      db,
      workspace.id,
      data.documentId,
      data.enabled,
    );
    if (result.outcome === "not_found") throw new Error("Source not found.");
    if (result.outcome === "processing") throw new Error("Wait for indexing to finish first.");
    if (result.outcome === "changed") throw new Error("Source changed. Refresh and retry.");
    return result.source;
  });

export const bulkSetDocumentSourcesEnabled = createServerFn({ method: "POST" })
  .validator(
    z.object({
      documentIds: z.array(sourceId).min(1).max(100),
      enabled: z.boolean(),
    }),
  )
  .handler(async ({ data }) => {
    const { db, workspace } = await requireKnowledgeManager();
    const documentIds = [...new Set(data.documentIds)];
    let updated = 0;
    for (const documentId of documentIds) {
      const result = await setDocumentSourceEnabledInWorkspace(
        db,
        workspace.id,
        documentId,
        data.enabled,
      );
      if (result.outcome === "updated") updated += 1;
    }
    return { updated, skipped: documentIds.length - updated };
  });

async function deleteSourceFromWorkspace(db: Db, workspaceId: string, documentId: string) {
  const existing = await db.query.document.findFirst({
    where: (fields, { and: andOp, eq: eqOp }) =>
      andOp(eqOp(fields.id, documentId), eqOp(fields.workspaceId, workspaceId)),
  });
  if (!existing) return false;

  await deleteDocumentFromHybridIndex(db, {
    workspaceId,
    documentId: existing.id,
  });

  if (existing.storageKey) {
    await deleteR2Object(existing.storageKey).catch(() => {});
  }

  await db
    .delete(documentTable)
    .where(and(eq(documentTable.id, existing.id), eq(documentTable.workspaceId, workspaceId)));
  return true;
}

export const deleteDocumentSource = createServerFn({ method: "POST" })
  .validator(z.object({ documentId: z.string().min(1) }))
  .handler(async ({ data }) => {
    const ctx = await requireKnowledgeManager();
    const removed = await deleteSourceFromWorkspace(ctx.db, ctx.workspace.id, data.documentId);
    if (!removed) throw new Error("Source not found.");
    return { ok: true };
  });

export const bulkDeleteDocumentSources = createServerFn({ method: "POST" })
  .validator(z.object({ documentIds: z.array(sourceId).min(1).max(100) }))
  .handler(async ({ data }) => {
    const ctx = await requireKnowledgeManager();
    const documentIds = [...new Set(data.documentIds)];
    let removed = 0;
    for (const documentId of documentIds) {
      if (await deleteSourceFromWorkspace(ctx.db, ctx.workspace.id, documentId)) removed += 1;
    }
    return { removed, skipped: documentIds.length - removed };
  });

export const upsertQaPair = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.string().min(1).optional(),
      question: z.string().trim().min(3).max(240),
      answer: z.string().trim().min(3).max(2000),
      category: z.string().trim().min(2).max(40).default("GENERAL"),
      enabled: z.boolean().default(true),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requireKnowledgeManager();
    const { db, workspace } = ctx;
    const nowIso = new Date().toISOString();
    const question = data.question.trim();
    const category = data.category.trim().toUpperCase() || "GENERAL";

    const duplicates = await db
      .select({ id: qaPairTable.id })
      .from(qaPairTable)
      .where(
        and(
          eq(qaPairTable.workspaceId, workspace.id),
          sql`lower(${qaPairTable.question}) = ${question.toLowerCase()}`,
        ),
      )
      .limit(2);
    if (duplicates.some((row) => row.id !== data.id)) {
      throw new Error("A Q&A pair with this question already exists.");
    }

    if (data.id) {
      const existing = await db.query.qaPair.findFirst({
        where: (fields, { and: andOp, eq: eqOp }) =>
          andOp(eqOp(fields.id, data.id!), eqOp(fields.workspaceId, workspace.id)),
      });
      if (!existing) throw new Error("Q&A pair not found.");

      await db
        .update(qaPairTable)
        .set({
          question,
          answer: data.answer,
          category,
          enabled: data.enabled,
          updatedAt: nowIso,
        })
        .where(and(eq(qaPairTable.id, existing.id), eq(qaPairTable.workspaceId, workspace.id)));

      await upsertQaPairHybridIndex(db, {
        workspaceId: workspace.id,
        qaPairId: existing.id,
        question,
        answer: data.answer,
        enabled: data.enabled,
      });
      await emitDomainEvent({
        db,
        workspaceId: workspace.id,
        type: "knowledge.qa_changed",
        entityId: existing.id,
        payload: {},
      });

      return { ok: true, id: existing.id };
    }

    const id = randomUUID();
    await db.insert(qaPairTable).values({
      id,
      workspaceId: workspace.id,
      question,
      answer: data.answer,
      category,
      enabled: data.enabled,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    await upsertQaPairHybridIndex(db, {
      workspaceId: workspace.id,
      qaPairId: id,
      question,
      answer: data.answer,
      enabled: data.enabled,
    });
    await emitDomainEvent({
      db,
      workspaceId: workspace.id,
      type: "knowledge.qa_changed",
      entityId: id,
      payload: {},
    });

    return { ok: true, id };
  });

export const deleteQaPair = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }) => {
    const ctx = await requireKnowledgeManager();
    const { db, workspace } = ctx;

    const existing = await db.query.qaPair.findFirst({
      where: (fields, { and: andOp, eq: eqOp }) =>
        andOp(eqOp(fields.id, data.id), eqOp(fields.workspaceId, workspace.id)),
    });
    if (!existing) throw new Error("Q&A pair not found.");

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
      payload: {},
    });

    return { ok: true };
  });

async function runWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  if (items.length === 0) return [];
  const results: R[] = new Array(items.length);
  let cursor = 0;

  async function drain(): Promise<void> {
    const index = cursor;
    cursor += 1;
    if (index >= items.length) return;
    results[index] = await worker(items[index]!);
    return drain();
  }

  const workers = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: workers }, () => drain()));
  return results;
}

export const bulkSetQaPairsEnabled = createServerFn({ method: "POST" })
  .validator(
    z.object({
      ids: z.array(sourceId).min(1).max(100),
      enabled: z.boolean(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requireKnowledgeManager();
    const { db, workspace } = ctx;
    const ids = [...new Set(data.ids)];
    const nowIso = new Date().toISOString();

    const fetched = await Promise.all(
      chunkArray(ids, 50).map((batch) =>
        db
          .select({
            id: qaPairTable.id,
            question: qaPairTable.question,
            answer: qaPairTable.answer,
          })
          .from(qaPairTable)
          .where(and(eq(qaPairTable.workspaceId, workspace.id), inArray(qaPairTable.id, batch))),
      ),
    );
    const existingRows = fetched.flat();

    if (existingRows.length > 0) {
      const existingIds = existingRows.map((row) => row.id);
      await Promise.all(
        chunkArray(existingIds, 50).map((batch) =>
          db
            .update(qaPairTable)
            .set({ enabled: data.enabled, updatedAt: nowIso })
            .where(and(eq(qaPairTable.workspaceId, workspace.id), inArray(qaPairTable.id, batch))),
        ),
      );

      await runWithConcurrency(existingRows, 5, (row) =>
        upsertQaPairHybridIndex(db, {
          workspaceId: workspace.id,
          qaPairId: row.id,
          question: row.question,
          answer: row.answer,
          enabled: data.enabled,
        }),
      );

      await emitDomainEvent({
        db,
        workspaceId: workspace.id,
        type: "knowledge.qa_changed",
        entityId: existingRows[0]?.id ?? null,
        payload: {},
      });
    }

    return { updated: existingRows.length, skipped: ids.length - existingRows.length };
  });

export const bulkDeleteQaPairs = createServerFn({ method: "POST" })
  .validator(z.object({ ids: z.array(sourceId).min(1).max(100) }))
  .handler(async ({ data }) => {
    const ctx = await requireKnowledgeManager();
    const { db, workspace } = ctx;
    const ids = [...new Set(data.ids)];

    const fetched = await Promise.all(
      chunkArray(ids, 50).map((batch) =>
        db
          .select({
            id: qaPairTable.id,
            question: qaPairTable.question,
            answer: qaPairTable.answer,
          })
          .from(qaPairTable)
          .where(and(eq(qaPairTable.workspaceId, workspace.id), inArray(qaPairTable.id, batch))),
      ),
    );
    const existingRows = fetched.flat();

    if (existingRows.length > 0) {
      await runWithConcurrency(existingRows, 5, (row) =>
        upsertQaPairHybridIndex(db, {
          workspaceId: workspace.id,
          qaPairId: row.id,
          question: row.question,
          answer: row.answer,
          enabled: false,
        }),
      );

      const existingIds = existingRows.map((row) => row.id);
      await Promise.all(
        chunkArray(existingIds, 50).map((batch) =>
          db
            .delete(qaPairTable)
            .where(and(eq(qaPairTable.workspaceId, workspace.id), inArray(qaPairTable.id, batch))),
        ),
      );

      await emitDomainEvent({
        db,
        workspaceId: workspace.id,
        type: "knowledge.qa_changed",
        entityId: existingRows[0]?.id ?? null,
        payload: {},
      });
    }

    return { removed: existingRows.length, skipped: ids.length - existingRows.length };
  });

export const testKnowledgeRetrieval = createServerFn({ method: "POST" })
  .validator(
    z.object({
      query: z.string().trim().min(2, "Enter a question.").max(500),
      limit: z.number().int().min(1).max(10).default(6),
    }),
  )
  .handler(async ({ data }): Promise<KnowledgeTestResult> => {
    const { db, workspace } = await requireDashboardContext();
    const startedAt = Date.now();
    const [result, readyDocs, enabledQa] = await Promise.all([
      retrieveKnowledgeContextDetailedWith({
        db,
        workspaceId: workspace.id,
        query: data.query,
        limit: data.limit,
      }),
      db
        .select({ count: sql<number>`count(*)` })
        .from(documentTable)
        .where(and(eq(documentTable.workspaceId, workspace.id), eq(documentTable.status, "READY"))),
      db
        .select({ count: sql<number>`count(*)` })
        .from(qaPairTable)
        .where(and(eq(qaPairTable.workspaceId, workspace.id), eq(qaPairTable.enabled, true))),
    ]);

    const indexedSources = Number(readyDocs[0]?.count ?? 0) + Number(enabledQa[0]?.count ?? 0);
    const outcome: KnowledgeTestOutcome =
      result.matches.length > 0 ? "matches" : indexedSources === 0 ? "no_sources" : "no_match";

    return {
      query: data.query,
      outcome,
      strategy: result.strategy,
      indexedSources,
      latencyMs: Date.now() - startedAt,
      matches: result.matches.map((match) => ({
        matchId: match.matchId,
        documentId: match.documentId,
        title: match.title,
        sourceKind: match.sourceKind ?? "document",
        sourceType: match.sourceType,
        sourceUrl: match.sourceUrl ?? null,
        revisionId: match.revisionId,
        revisionNumber: match.revisionNumber,
        snippet: match.content.length > 600 ? `${match.content.slice(0, 597)}…` : match.content,
        score: match.score,
        scoreKind: match.scoreKind,
        matchLanes: match.matchLanes,
      })),
    };
  });
