import { eq } from "drizzle-orm";

import { readWorkerEnv } from "@/lib/cloudflare/bindings";
import type { Db } from "@/lib/db/client";
import { chunkArray } from "@/lib/db/utils";
import {
  document as documentTable,
  documentChunk as documentChunkTable,
  qaPair as qaPairTable,
} from "@/lib/db/schema";
import { logError, logInfo } from "@/lib/logging/logger";

const EMBEDDING_MODEL = "@cf/baai/bge-m3" as const;
const EMBEDDING_BATCH_SIZE = 50;
const VECTOR_UPSERT_BATCH_SIZE = 100;
const VECTOR_DELETE_BATCH_SIZE = 100;

export const QA_SOURCE_PREFIX = "qa:" as const;

export function makeQaSyntheticId(qaPairId: string): string {
  return `${QA_SOURCE_PREFIX}${qaPairId}`;
}

export function isQaSyntheticId(value: string): boolean {
  return value.startsWith(QA_SOURCE_PREFIX);
}

export function stripQaSyntheticPrefix(value: string): string {
  return isQaSyntheticId(value) ? value.slice(QA_SOURCE_PREFIX.length) : value;
}

function extractEmbeddingVectors(output: unknown): number[][] | null {
  if (!output || typeof output !== "object") return null;
  const candidate = output as { data?: unknown; response?: unknown };
  const raw = Array.isArray(candidate.data)
    ? candidate.data
    : Array.isArray(candidate.response)
      ? candidate.response
      : null;
  if (!raw) return null;

  const vectors: number[][] = [];
  for (const row of raw) {
    if (!Array.isArray(row) || row.length === 0) return null;
    if (!row.every((v): v is number => typeof v === "number" && Number.isFinite(v))) {
      return null;
    }
    vectors.push(row);
  }
  return vectors;
}

export async function embedTexts(texts: string[]): Promise<number[][] | null> {
  if (texts.length === 0) return [];
  const ai = readWorkerEnv()?.AI;
  if (!ai) return null;

  const allVectors: number[][] = [];
  try {
    for (const batch of chunkArray(texts, EMBEDDING_BATCH_SIZE)) {
      const output = await ai.run(EMBEDDING_MODEL, { text: batch });
      const vectors = extractEmbeddingVectors(output);
      if (!vectors || vectors.length !== batch.length) {
        logInfo("knowledge.embeddings.unexpected_shape", {
          expected: batch.length,
          received: vectors?.length ?? 0,
        });
        return null;
      }
      allVectors.push(...vectors);
    }
    return allVectors;
  } catch (error) {
    logInfo("knowledge.embeddings.unavailable", {
      error: error instanceof Error ? error.message : "Workers AI embedding call failed.",
    });
    return null;
  }
}

export async function upsertDocumentChunksFts(
  db: Db,
  {
    workspaceId,
    documentId,
    chunks,
  }: {
    workspaceId: string;
    documentId: string;
    chunks: { id: string; content: string }[];
  },
): Promise<void> {
  await db.$client
    .prepare("DELETE FROM document_chunk_fts WHERE workspace_id = ? AND document_id = ?")
    .bind(workspaceId, documentId)
    .run();

  if (chunks.length === 0) return;

  const statements = chunks.map((chunk) =>
    db.$client
      .prepare(
        'INSERT INTO document_chunk_fts (chunk_id, workspace_id, document_id, title, content) SELECT ?, "workspaceId", id, title, ? FROM document WHERE "workspaceId" = ? AND id = ?',
      )
      .bind(chunk.id, chunk.content, workspaceId, documentId),
  );

  for (const batch of chunkArray(statements, 25)) {
    await db.$client.batch(batch);
  }
}

async function deleteVectorIdsBestEffort(ids: string[], context: string): Promise<void> {
  const vectorIndex = readWorkerEnv()?.VECTOR_INDEX;
  if (!vectorIndex || ids.length === 0) return;

  try {
    for (const batch of chunkArray(ids, VECTOR_DELETE_BATCH_SIZE)) {
      await vectorIndex.deleteByIds(batch);
    }
  } catch (error) {
    logError("knowledge.vectorize.delete_failed", {
      context,
      count: ids.length,
      error: error instanceof Error ? error.message : "Vectorize delete failed.",
    });
  }
}

export async function syncDocumentHybridIndex(
  db: Db,
  {
    workspaceId,
    documentId,
    title,
    sourceUrl,
    chunks,
    obsoleteChunkIds = [],
  }: {
    workspaceId: string;
    documentId: string;
    title: string;
    sourceUrl?: string | null;
    chunks: { id: string; content: string }[];
    obsoleteChunkIds?: string[];
  },
): Promise<{ ftsSynced: boolean; vectorsSynced: boolean }> {
  await upsertDocumentChunksFts(db, { workspaceId, documentId, chunks });

  if (obsoleteChunkIds.length > 0) {
    await deleteVectorIdsBestEffort(obsoleteChunkIds, `document:${documentId}`);
  }

  const vectorIndex = readWorkerEnv()?.VECTOR_INDEX;
  if (!vectorIndex || chunks.length === 0) {
    return { ftsSynced: true, vectorsSynced: false };
  }

  const vectors = await embedTexts(chunks.map((chunk) => chunk.content));
  if (!vectors) {
    return { ftsSynced: true, vectorsSynced: false };
  }

  try {
    const records: VectorizeVector[] = chunks.map((chunk, index) => ({
      id: chunk.id,
      values: vectors[index] ?? [],
      namespace: workspaceId,
      metadata: {
        workspaceId,
        documentId,
        title: title.slice(0, 240),
        sourceUrl: (sourceUrl ?? "").slice(0, 512),
        sourceKind: "document",
      },
    }));

    for (const batch of chunkArray(records, VECTOR_UPSERT_BATCH_SIZE)) {
      await vectorIndex.upsert(batch);
    }
    return { ftsSynced: true, vectorsSynced: true };
  } catch (error) {
    logInfo("knowledge.vectorize.upsert_unavailable", {
      workspaceId,
      documentId,
      error: error instanceof Error ? error.message : "Vectorize upsert failed.",
    });
    return { ftsSynced: true, vectorsSynced: false };
  }
}

export async function deleteDocumentFromHybridIndex(
  db: Db,
  {
    workspaceId,
    documentId,
    chunkIds,
  }: {
    workspaceId: string;
    documentId: string;
    chunkIds?: string[];
  },
): Promise<void> {
  const idsToDelete =
    chunkIds ??
    (
      await db
        .select({ id: documentChunkTable.id })
        .from(documentChunkTable)
        .where(eq(documentChunkTable.documentId, documentId))
    ).map((row) => row.id);

  await db.$client
    .prepare("DELETE FROM document_chunk_fts WHERE workspace_id = ? AND document_id = ?")
    .bind(workspaceId, documentId)
    .run();

  if (idsToDelete.length > 0) {
    await deleteVectorIdsBestEffort(idsToDelete, `document:${documentId}`);
  }
}

export async function upsertQaPairHybridIndex(
  db: Db,
  {
    workspaceId,
    qaPairId,
    question,
    answer,
    enabled,
  }: {
    workspaceId: string;
    qaPairId: string;
    question: string;
    answer: string;
    enabled: boolean;
  },
): Promise<void> {
  const syntheticId = makeQaSyntheticId(qaPairId);

  await db.$client
    .prepare("DELETE FROM document_chunk_fts WHERE workspace_id = ? AND document_id = ?")
    .bind(workspaceId, syntheticId)
    .run();

  if (!enabled) {
    await deleteVectorIdsBestEffort([syntheticId], `qa:${qaPairId}`);
    return;
  }

  const content = `Q: ${question.trim()}\nA: ${answer.trim()}`;
  await db.$client
    .prepare(
      "INSERT INTO document_chunk_fts (chunk_id, workspace_id, document_id, title, content) VALUES (?, ?, ?, ?, ?)",
    )
    .bind(syntheticId, workspaceId, syntheticId, question.trim(), content)
    .run();

  const vectorIndex = readWorkerEnv()?.VECTOR_INDEX;
  if (!vectorIndex) return;

  const vectors = await embedTexts([content]);
  if (!vectors || !vectors[0]) return;

  try {
    await vectorIndex.upsert([
      {
        id: syntheticId,
        values: vectors[0],
        namespace: workspaceId,
        metadata: {
          workspaceId,
          qaPairId,
          title: question.trim().slice(0, 240),
          sourceKind: "qa_pair",
        },
      },
    ]);
  } catch (error) {
    logInfo("knowledge.vectorize.qa_upsert_unavailable", {
      workspaceId,
      qaPairId,
      error: error instanceof Error ? error.message : "Vectorize Q&A upsert failed.",
    });
  }
}

export async function deleteWorkspaceHybridIndex(db: Db, workspaceId: string): Promise<void> {
  const chunks = await db
    .select({ id: documentChunkTable.id })
    .from(documentChunkTable)
    .innerJoin(documentTable, eq(documentChunkTable.documentId, documentTable.id))
    .where(eq(documentTable.workspaceId, workspaceId));

  const qaRows = await db
    .select({ id: qaPairTable.id })
    .from(qaPairTable)
    .where(eq(qaPairTable.workspaceId, workspaceId));

  await db.$client
    .prepare("DELETE FROM document_chunk_fts WHERE workspace_id = ?")
    .bind(workspaceId)
    .run();

  const vectorIds = [...chunks.map((c) => c.id), ...qaRows.map((q) => makeQaSyntheticId(q.id))];
  await deleteVectorIdsBestEffort(vectorIds, `workspace:${workspaceId}`);
}

export async function rebuildWorkspaceFtsIndex(
  db: Db,
  workspaceId: string,
): Promise<{ documentChunks: number; qaPairs: number }> {
  await db.$client
    .prepare("DELETE FROM document_chunk_fts WHERE workspace_id = ?")
    .bind(workspaceId)
    .run();

  const docChunks = await db
    .select({
      chunkId: documentChunkTable.id,
      documentId: documentChunkTable.documentId,
      title: documentTable.title,
      content: documentChunkTable.content,
      status: documentTable.status,
    })
    .from(documentChunkTable)
    .innerJoin(documentTable, eq(documentChunkTable.documentId, documentTable.id))
    .where(eq(documentTable.workspaceId, workspaceId));

  const readyChunks = docChunks.filter((row) => row.status === "READY");
  const chunkStatements = readyChunks.map((row) =>
    db.$client
      .prepare(
        "INSERT INTO document_chunk_fts (chunk_id, workspace_id, document_id, title, content) VALUES (?, ?, ?, ?, ?)",
      )
      .bind(row.chunkId, workspaceId, row.documentId, row.title, row.content),
  );

  for (const batch of chunkArray(chunkStatements, 25)) {
    await db.$client.batch(batch);
  }

  const qaRows = await db
    .select({
      id: qaPairTable.id,
      question: qaPairTable.question,
      answer: qaPairTable.answer,
      enabled: qaPairTable.enabled,
    })
    .from(qaPairTable)
    .where(eq(qaPairTable.workspaceId, workspaceId));

  const enabledQa = qaRows.filter((row) => row.enabled);
  const qaStatements = enabledQa.map((row) => {
    const syntheticId = makeQaSyntheticId(row.id);
    return db.$client
      .prepare(
        "INSERT INTO document_chunk_fts (chunk_id, workspace_id, document_id, title, content) VALUES (?, ?, ?, ?, ?)",
      )
      .bind(
        syntheticId,
        workspaceId,
        syntheticId,
        row.question.trim(),
        `Q: ${row.question.trim()}\nA: ${row.answer.trim()}`,
      );
  });

  for (const batch of chunkArray(qaStatements, 25)) {
    await db.$client.batch(batch);
  }

  return { documentChunks: readyChunks.length, qaPairs: enabledQa.length };
}
