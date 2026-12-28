import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNotNull, lte } from "drizzle-orm";

import { refreshLeaseUntil } from "@/features/knowledge/processing";
import { chunkMarkdownDocument, htmlToMarkdown } from "@/features/knowledge/server/chunk";
import { syncDocumentHybridIndex } from "@/features/knowledge/server/hybrid-index";
import { fetchPublicText } from "@/features/knowledge/server/safe-fetch";
import { hashSourceContent } from "@/features/knowledge/server/source-revisions";
import type { Db } from "@/lib/db/client";
import {
  document as documentTable,
  documentChunk as documentChunkTable,
  documentRevision,
} from "@/lib/db/schema";
import { chunkArray } from "@/lib/db/utils";

const DEFAULT_SYNC_INTERVAL_HOURS = 168;

export async function runSourceSync({
  db,
  workspaceId,
  documentId,
}: {
  db: Db;
  workspaceId: string;
  documentId?: string;
}): Promise<{ checked: number; updated: number; unchanged: number; failed: number }> {
  const now = new Date();
  const nowIso = now.toISOString();

  const targets = documentId
    ? await db
        .select()
        .from(documentTable)
        .where(
          and(
            eq(documentTable.workspaceId, workspaceId),
            eq(documentTable.id, documentId),
            eq(documentTable.sourceType, "URL"),
            inArray(documentTable.status, ["READY", "FAILED"]),
          ),
        )
        .limit(1)
    : await db
        .select()
        .from(documentTable)
        .where(
          and(
            eq(documentTable.workspaceId, workspaceId),
            eq(documentTable.sourceType, "URL"),
            inArray(documentTable.status, ["READY", "FAILED"]),
            isNotNull(documentTable.syncIntervalHours),
            lte(documentTable.nextSyncAt, nowIso),
          ),
        )
        .limit(10);

  let updated = 0;
  let unchanged = 0;
  let failed = 0;

  for (const doc of targets) {
    if (!doc.sourceUrl) {
      unchanged += 1;
      continue;
    }

    const intervalHours = doc.syncIntervalHours ?? DEFAULT_SYNC_INTERVAL_HOURS;
    const nextSyncIso = new Date(now.getTime() + intervalHours * 60 * 60 * 1_000).toISOString();
    const claimUpdatedAt = refreshLeaseUntil(now.getTime());
    const ownedLeaseWhere = and(
      eq(documentTable.id, doc.id),
      eq(documentTable.workspaceId, workspaceId),
      eq(documentTable.status, doc.status),
      eq(documentTable.updatedAt, claimUpdatedAt),
    );
    // Keep READY sources visible during the fetch by using a short future-dated lease.
    const [claimed] = await db
      .update(documentTable)
      .set({ updatedAt: claimUpdatedAt })
      .where(
        and(
          eq(documentTable.id, doc.id),
          eq(documentTable.workspaceId, workspaceId),
          eq(documentTable.status, doc.status),
          eq(documentTable.updatedAt, doc.updatedAt),
        ),
      )
      .returning({ id: documentTable.id });
    if (!claimed) continue;

    let processingUpdatedAt: string | null = null;
    let ownedProcessingWhere: ReturnType<typeof and> | null = null;

    try {
      const html = await fetchPublicText(
        doc.sourceUrl,
        ["text/html", "text/plain", "application/xhtml+xml"],
        1_000_000,
        12_000,
      );
      if (!html) {
        throw new Error("Could not fetch URL during sync.");
      }

      const markdown = htmlToMarkdown(html);
      if (markdown.length < 20) {
        throw new Error("No extractable content returned during sync.");
      }

      const contentSha = hashSourceContent(markdown);
      const [currentRev] = await db
        .select({
          id: documentRevision.id,
          revisionNumber: documentRevision.revisionNumber,
          contentSha256: documentRevision.contentSha256,
        })
        .from(documentRevision)
        .where(
          and(
            eq(documentRevision.workspaceId, workspaceId),
            eq(documentRevision.documentId, doc.id),
            eq(documentRevision.status, "CURRENT"),
          ),
        )
        .limit(1);

      if (currentRev?.contentSha256 === contentSha) {
        const [completed] = await db
          .update(documentTable)
          .set({
            status: doc.status,
            lastSyncedAt: nowIso,
            nextSyncAt: nextSyncIso,
            errorMessage: null,
            updatedAt: new Date().toISOString(),
          })
          .where(ownedLeaseWhere)
          .returning({ id: documentTable.id });
        if (completed) unchanged += 1;
        continue;
      }

      const chunks = chunkMarkdownDocument(markdown, {
        title: doc.title,
        sourceUrl: doc.sourceUrl,
      });
      if (chunks.length === 0) {
        throw new Error("Chunking produced zero segments.");
      }

      const [stillOwned] = await db
        .select({ status: documentTable.status, updatedAt: documentTable.updatedAt })
        .from(documentTable)
        .where(and(eq(documentTable.id, doc.id), eq(documentTable.workspaceId, workspaceId)))
        .limit(1);
      if (
        !stillOwned ||
        stillOwned.status !== doc.status ||
        stillOwned.updatedAt !== claimUpdatedAt
      ) {
        continue;
      }

      processingUpdatedAt = new Date().toISOString();
      const [processingClaim] = await db
        .update(documentTable)
        .set({ status: "PROCESSING", errorMessage: null, updatedAt: processingUpdatedAt })
        .where(ownedLeaseWhere)
        .returning({ id: documentTable.id });
      if (!processingClaim) continue;
      ownedProcessingWhere = and(
        eq(documentTable.id, doc.id),
        eq(documentTable.workspaceId, workspaceId),
        eq(documentTable.status, "PROCESSING"),
        eq(documentTable.updatedAt, processingUpdatedAt),
      );

      const oldChunks = await db
        .select({ id: documentChunkTable.id })
        .from(documentChunkTable)
        .where(eq(documentChunkTable.documentId, doc.id));
      const obsoleteChunkIds = oldChunks.map((row) => row.id);

      const newChunks = chunks.map((content, position) => ({
        id: randomUUID(),
        documentId: doc.id,
        content,
        position,
      }));
      const insertedChunkIds: string[] = [];
      try {
        for (const batch of chunkArray(newChunks, 20)) {
          await db.insert(documentChunkTable).values(batch);
          for (const row of batch) insertedChunkIds.push(row.id);
        }
      } catch (insertError) {
        for (const idBatch of chunkArray(insertedChunkIds, 80)) {
          await db
            .delete(documentChunkTable)
            .where(inArray(documentChunkTable.id, idBatch))
            .catch(() => {});
        }
        throw insertError;
      }
      for (const idBatch of chunkArray(obsoleteChunkIds, 80)) {
        await db.delete(documentChunkTable).where(inArray(documentChunkTable.id, idBatch));
      }

      if (currentRev) {
        await db
          .update(documentRevision)
          .set({ status: "SUPERSEDED", retiredAt: nowIso })
          .where(eq(documentRevision.id, currentRev.id));
      }

      await db.insert(documentRevision).values({
        id: randomUUID(),
        workspaceId,
        documentId: doc.id,
        revisionNumber: (currentRev?.revisionNumber ?? 0) + 1,
        contentSha256: contentSha,
        sourceType: doc.sourceType,
        providerItemKey: `${doc.id}.md`,
        status: "CURRENT",
        createdAt: nowIso,
      });

      await syncDocumentHybridIndex(db, {
        workspaceId,
        documentId: doc.id,
        title: doc.title,
        sourceUrl: doc.sourceUrl,
        chunks: newChunks.map((c) => ({ id: c.id, content: c.content })),
        obsoleteChunkIds,
      });

      const [completed] = await db
        .update(documentTable)
        .set({
          status: "READY",
          errorMessage: null,
          lastSyncedAt: nowIso,
          nextSyncAt: nextSyncIso,
          updatedAt: new Date().toISOString(),
        })
        .where(ownedProcessingWhere!)
        .returning({ id: documentTable.id });
      if (completed) updated += 1;
    } catch (error) {
      const finishUpdatedAt = new Date().toISOString();
      const [failedUpdate] = await db
        .update(documentTable)
        .set({
          status: doc.status,
          errorMessage: error instanceof Error ? error.message.slice(0, 240) : "Sync failed.",
          lastSyncedAt: nowIso,
          nextSyncAt: nextSyncIso,
          updatedAt: finishUpdatedAt,
        })
        .where(ownedProcessingWhere ?? ownedLeaseWhere)
        .returning({ id: documentTable.id });
      if (failedUpdate) failed += 1;
    }
  }

  return { checked: targets.length, updated, unchanged, failed };
}
