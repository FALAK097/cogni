import { requireKnowledgeManager } from "@/features/knowledge/server/permissions.server";
import { randomUUID } from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq, sql } from "drizzle-orm";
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
import { assertPublicHttpUrl } from "@/features/knowledge/server/safe-fetch";
import { emitDomainEvent } from "@/lib/events/domain-events";

import { canManageWorkspace } from "@/lib/auth/permissions";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { deleteR2Object, putR2Object } from "@/lib/cloudflare/r2";
import {
  document as documentTable,
  documentChunk as documentChunkTable,
  qaPair as qaPairTable,
} from "@/lib/db/schema";

const ALLOWED_SOURCE_MIMES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
]);

const MAX_SOURCE_BYTES = 5 * 1024 * 1024;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1_000;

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
};

export type KnowledgeQaRow = {
  id: string;
  question: string;
  answer: string;
  category: string;
  enabled: boolean;
  updatedAt: string;
};

export const listWorkspaceKnowledge = createServerFn({ method: "GET" }).handler(async () => {
  const ctx = await requireDashboardContext();
  const { db, workspace } = ctx;

  const [docs, qaRows] = await Promise.all([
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
  ]);

  const chunkCounts =
    docs.length > 0
      ? await db
          .select({
            documentId: documentChunkTable.documentId,
            count: sql<number>`count(*)`,
          })
          .from(documentChunkTable)
          .innerJoin(documentTable, eq(documentTable.id, documentChunkTable.documentId))
          .where(eq(documentTable.workspaceId, workspace.id))
          .groupBy(documentChunkTable.documentId)
      : [];

  const chunkCountMap = new Map(chunkCounts.map((r) => [r.documentId, Number(r.count)]));

  const documents: KnowledgeDocumentRow[] = docs.map((d) => ({
    id: d.id,
    title: d.title,
    sourceType: d.sourceType,
    sourceUrl: d.sourceUrl,
    status: d.status,
    errorMessage: d.errorMessage,
    chunkCount: chunkCountMap.get(d.id) ?? 0,
    lastSyncedAt: d.lastSyncedAt,
    updatedAt: d.updatedAt,
  }));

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
    const processingToken = now.getTime();
    const nowIso = now.toISOString();
    const docId = randomUUID();
    const title =
      data.title?.trim() || safeUrl.hostname + (safeUrl.pathname === "/" ? "" : safeUrl.pathname);

    await db.insert(documentTable).values({
      id: docId,
      workspaceId: workspace.id,
      title: title.slice(0, 140),
      sourceType: data.mode,
      sourceUrl: safeUrl.href,
      mimeType: data.mode === "SITEMAP" ? "application/xml" : "text/markdown",
      status: "PROCESSING",
      syncIntervalHours: data.mode === "URL" ? 168 : null,
      lastSyncedAt: null,
      nextSyncAt:
        data.mode === "URL" ? new Date(processingToken + SEVEN_DAYS_MS).toISOString() : null,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    try {
      const { text, warning } = await extractDocumentContent({
        sourceType: data.mode,
        sourceUrl: safeUrl.href,
      });
      await indexDocumentContent(db, docId, text, workspace.id, processingToken, warning);
      await db
        .update(documentTable)
        .set({ lastSyncedAt: new Date().toISOString() })
        .where(and(eq(documentTable.id, docId), eq(documentTable.workspaceId, workspace.id)));
      return { ok: true, id: docId };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not index URL.";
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
      await indexDocumentContent(db, docId, data.content, workspace.id, processingToken, null);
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
      await indexDocumentContent(db, docId, text, workspace.id, processingToken, warning);
      return { ok: true, id: docId };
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
    const { text, warning } = await extractDocumentContent(doc);
    const token = nextProcessingToken(doc.updatedAt, nowMs);
    const updatedAt = new Date(token).toISOString();
    const [claimed] = await db
      .update(documentTable)
      .set({ status: "PROCESSING", updatedAt })
      .where(
        and(
          scope,
          eq(documentTable.updatedAt, doc.updatedAt),
          eq(documentTable.status, doc.status),
        ),
      )
      .returning({ id: documentTable.id });
    if (!claimed) throw new Error("Source changed. Refresh and retry.");
    try {
      const result = await indexDocumentContent(db, doc.id, text, workspace.id, token, warning);
      if (result.status !== "indexed") throw new Error("Source changed while indexing.");
      await db
        .update(documentTable)
        .set({ lastSyncedAt: new Date().toISOString() })
        .where(
          and(
            scope,
            eq(documentTable.status, "READY"),
            eq(documentTable.updatedAt, new Date(result.readyToken).toISOString()),
          ),
        );
      return { warning };
    } catch (error) {
      await db
        .update(documentTable)
        .set({
          status: doc.status === "PROCESSING" ? "FAILED" : doc.status,
          errorMessage: "Sync failed. Retry indexing.",
        })
        .where(
          and(
            scope,
            eq(documentTable.status, "PROCESSING"),
            eq(documentTable.updatedAt, updatedAt),
          ),
        );
      throw error;
    }
  });

export const setDocumentSourceEnabled = createServerFn({ method: "POST" })
  .validator(z.object({ documentId: sourceId, enabled: z.boolean() }))
  .handler(async ({ data }) => {
    const { db, workspace } = await requireKnowledgeManager();
    const scope = and(
      eq(documentTable.workspaceId, workspace.id),
      eq(documentTable.id, data.documentId),
    );
    const [source] = await db
      .select({
        id: documentTable.id,
        status: documentTable.status,
        updatedAt: documentTable.updatedAt,
      })
      .from(documentTable)
      .where(scope)
      .limit(1);
    if (!source) throw new Error("Source not found.");
    if (source.status === "PROCESSING" && !isProcessingClaimStale(source.updatedAt))
      throw new Error("Wait for indexing to finish first.");
    const [chunk] = await db
      .select({ id: documentChunkTable.id })
      .from(documentChunkTable)
      .where(eq(documentChunkTable.documentId, data.documentId))
      .limit(1);
    const nextStatus = data.enabled ? (chunk ? "READY" : "FAILED") : "DISABLED";
    const [updated] = await db
      .update(documentTable)
      .set({
        status: nextStatus,
        errorMessage:
          data.enabled && !chunk ? "No indexed content is available. Retry indexing." : null,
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
    if (!updated) throw new Error("Source changed. Refresh and retry.");
    return updated;
  });

export const deleteDocumentSource = createServerFn({ method: "POST" })
  .validator(z.object({ documentId: z.string().min(1) }))
  .handler(async ({ data }) => {
    const ctx = await requireKnowledgeManager();
    const { db, workspace } = ctx;

    const existing = await db.query.document.findFirst({
      where: (fields, { and: andOp, eq: eqOp }) =>
        andOp(eqOp(fields.id, data.documentId), eqOp(fields.workspaceId, workspace.id)),
    });
    if (!existing) throw new Error("Source not found.");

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

    return { ok: true };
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

    if (data.id) {
      const existing = await db.query.qaPair.findFirst({
        where: (fields, { and: andOp, eq: eqOp }) =>
          andOp(eqOp(fields.id, data.id!), eqOp(fields.workspaceId, workspace.id)),
      });
      if (!existing) throw new Error("Q&A pair not found.");

      await db
        .update(qaPairTable)
        .set({
          question: data.question,
          answer: data.answer,
          category: data.category.toUpperCase(),
          enabled: data.enabled,
          updatedAt: nowIso,
        })
        .where(and(eq(qaPairTable.id, existing.id), eq(qaPairTable.workspaceId, workspace.id)));

      await upsertQaPairHybridIndex(db, {
        workspaceId: workspace.id,
        qaPairId: existing.id,
        question: data.question,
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
      question: data.question,
      answer: data.answer,
      category: data.category.toUpperCase(),
      enabled: data.enabled,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    await upsertQaPairHybridIndex(db, {
      workspaceId: workspace.id,
      qaPairId: id,
      question: data.question,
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
