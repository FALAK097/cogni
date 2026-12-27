import { randomUUID } from "node:crypto";
import { and, eq, isNotNull, lte } from "drizzle-orm";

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
        await db
          .update(documentTable)
          .set({
            lastSyncedAt: nowIso,
            nextSyncAt: nextSyncIso,
            errorMessage: null,
            updatedAt: nowIso,
          })
          .where(and(eq(documentTable.id, doc.id), eq(documentTable.workspaceId, workspaceId)));
        unchanged += 1;
        continue;
      }

      const chunks = chunkMarkdownDocument(markdown, {
        title: doc.title,
        sourceUrl: doc.sourceUrl,
      });
      if (chunks.length === 0) {
        throw new Error("Chunking produced zero segments.");
      }

      const oldChunks = await db
        .select({ id: documentChunkTable.id })
        .from(documentChunkTable)
        .where(eq(documentChunkTable.documentId, doc.id));
      const obsoleteChunkIds = oldChunks.map((row) => row.id);

      await db.delete(documentChunkTable).where(eq(documentChunkTable.documentId, doc.id));
      const newChunks = chunks.map((content, position) => ({
        id: randomUUID(),
        documentId: doc.id,
        content,
        position,
      }));
      for (const batch of chunkArray(newChunks, 20)) {
        await db.insert(documentChunkTable).values(batch);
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

      await db
        .update(documentTable)
        .set({
          status: "READY",
          errorMessage: null,
          lastSyncedAt: nowIso,
          nextSyncAt: nextSyncIso,
          updatedAt: nowIso,
        })
        .where(and(eq(documentTable.id, doc.id), eq(documentTable.workspaceId, workspaceId)));

      updated += 1;
    } catch (error) {
      await db
        .update(documentTable)
        .set({
          errorMessage: error instanceof Error ? error.message.slice(0, 240) : "Sync failed.",
          lastSyncedAt: nowIso,
          nextSyncAt: nextSyncIso,
          updatedAt: nowIso,
        })
        .where(and(eq(documentTable.id, doc.id), eq(documentTable.workspaceId, workspaceId)));
      failed += 1;
    }
  }

  return { checked: targets.length, updated, unchanged, failed };
}
