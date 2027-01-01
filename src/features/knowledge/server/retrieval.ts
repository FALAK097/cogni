import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";

import {
  embedTexts,
  isQaSyntheticId,
  stripQaSyntheticPrefix,
} from "@/features/knowledge/server/hybrid-index";
import { readWorkerEnv } from "@/lib/cloudflare/bindings";
import type { Db } from "@/lib/db/client";
import { getDb } from "@/lib/db/client";
import {
  document as documentTable,
  documentChunk as documentChunkTable,
  documentRevision,
  qaPair as qaPairTable,
} from "@/lib/db/schema";
import { chunkArray } from "@/lib/db/utils";
import { logInfo } from "@/lib/logging/logger";
import { searchCloudflareIndex } from "@/lib/search/cloudflare-search";

export type KnowledgeContext = {
  documentId: string;
  title: string;
  content: string;
  revisionId: string | null;
  revisionNumber: number | null;
  sourceUrl?: string | null;
  sourceKind?: "document" | "qa_pair";
  sourceType?: string | null;
};

export type KnowledgeRetrievalLane = "vector" | "fts" | "lexical" | "qa";
export type KnowledgeRetrievalScoreKind = "rerank" | "rrf" | "lexical";
export type KnowledgeRetrievalStrategy = "hybrid" | "lexical_fallback" | "none";

export type KnowledgeRetrievalMatch = KnowledgeContext & {
  matchId: string;
  sourceType: string;
  score: number;
  scoreKind: KnowledgeRetrievalScoreKind;
  matchLanes: KnowledgeRetrievalLane[];
};

export type KnowledgeRetrievalResult = {
  strategy: KnowledgeRetrievalStrategy;
  matches: KnowledgeRetrievalMatch[];
};

type SearchKnowledge = typeof searchCloudflareIndex;

type RankedCandidate = {
  id: string;
  item: KnowledgeContext;
  rrfScore: number;
  vectorRank?: number;
  ftsRank?: number;
  rerankScore?: number;
};

const RRF_K = 60;
const QA_PAIR_RRF_BOOST = 1.15;
const RERANKER_MODEL = "@cf/baai/bge-reranker-base" as const;

const lexicalStopWords = new Set([
  "a",
  "an",
  "and",
  "about",
  "are",
  "as",
  "at",
  "be",
  "can",
  "could",
  "do",
  "does",
  "for",
  "from",
  "how",
  "i",
  "in",
  "is",
  "it",
  "me",
  "more",
  "my",
  "need",
  "of",
  "on",
  "or",
  "our",
  "please",
  "the",
  "tell",
  "to",
  "we",
  "what",
  "when",
  "where",
  "which",
  "who",
  "why",
  "with",
  "would",
  "you",
  "your",
]);

function getLexicalSearchTerms(query: string) {
  const terms = query
    .normalize("NFC")
    .toLowerCase()
    .match(/[\p{L}\p{N}]+/gu)
    ?.filter((term) => term.length >= 2 && !lexicalStopWords.has(term));

  return [...new Set(terms ?? [])].slice(0, 8);
}

function buildFtsMatchQuery(query: string): string | null {
  const terms = getLexicalSearchTerms(query);
  if (terms.length === 0) return null;
  return terms
    .map((term) => `"${term.replace(/"/g, "")}"*`)
    .filter((token) => token.length > 3)
    .join(" OR ");
}

function escapeGlobCharacter(character: string) {
  if (character === "*") return "[*]";
  if (character === "?") return "[?]";
  if (character === "[") return "[[]";
  if (character === "]") return "[]]";
  return character;
}

function caseInsensitiveGlobPattern(value: string) {
  return [...value]
    .map((character) => {
      const variants = new Set([character, character.toLowerCase(), character.toUpperCase()]);
      const singleCharacterVariants = [...variants].filter((variant) => [...variant].length === 1);
      if (singleCharacterVariants.length === 1) return escapeGlobCharacter(character);
      return `[${singleCharacterVariants.join("")}]`;
    })
    .join("");
}

function lexicalContains(value: string) {
  const forms = new Set([value.normalize("NFC"), value.normalize("NFD")]);
  return sql.join(
    [...forms].map((form) => {
      const pattern = `*${caseInsensitiveGlobPattern(form)}*`;
      return new TextEncoder().encode(pattern).length <= 50
        ? sql`${documentChunkTable.content} glob ${pattern}`
        : sql`instr(lower(${documentChunkTable.content}), lower(${form})) > 0`;
    }),
    sql` or `,
  );
}

const FOLLOW_UP_MARKER_PATTERN =
  /\b(it|that|they|those|this|these|what about|how about|how much|and|also|same)\b/i;

export function rewriteRetrievalQuery(
  history: { role: "user" | "assistant"; content: string }[],
  latestMessage: string,
): string {
  const cleanedLatest = latestMessage.trim();
  if (!cleanedLatest || history.length === 0) return cleanedLatest;
  if (cleanedLatest.length >= 45 && !FOLLOW_UP_MARKER_PATTERN.test(cleanedLatest)) {
    return cleanedLatest;
  }

  const lastUserTurn = [...history]
    .reverse()
    .find((entry) => entry.role === "user" && entry.content.trim().length > 0);
  if (!lastUserTurn) return cleanedLatest;
  return `${lastUserTurn.content.trim().slice(0, 120)} - ${cleanedLatest}`;
}

async function hydrateDocumentChunksByIds(
  db: Db,
  workspaceId: string,
  chunkIds: string[],
  requestedSet: Set<string> | null,
): Promise<Map<string, KnowledgeContext>> {
  const map = new Map<string, KnowledgeContext>();
  if (chunkIds.length === 0) return map;

  for (const idBatch of chunkArray(chunkIds, 80)) {
    const rows = await db
      .select({
        chunkId: documentChunkTable.id,
        documentId: documentTable.id,
        title: documentTable.title,
        sourceUrl: documentTable.sourceUrl,
        sourceType: documentTable.sourceType,
        content: documentChunkTable.content,
        revisionId: documentRevision.id,
        revisionNumber: documentRevision.revisionNumber,
      })
      .from(documentChunkTable)
      .innerJoin(documentTable, eq(documentChunkTable.documentId, documentTable.id))
      .leftJoin(
        documentRevision,
        and(
          eq(documentRevision.documentId, documentTable.id),
          eq(documentRevision.workspaceId, documentTable.workspaceId),
          eq(documentRevision.status, "CURRENT"),
        ),
      )
      .where(
        and(
          eq(documentTable.workspaceId, workspaceId),
          eq(documentTable.status, "READY"),
          inArray(documentChunkTable.id, idBatch),
        ),
      );

    for (const row of rows) {
      if (requestedSet && !requestedSet.has(row.documentId)) continue;
      map.set(row.chunkId, {
        documentId: row.documentId,
        title: row.title,
        content: row.content,
        revisionId: row.revisionId ?? null,
        revisionNumber: row.revisionNumber ?? null,
        sourceUrl: row.sourceUrl ?? null,
        sourceType: row.sourceType,
        sourceKind: "document",
      });
    }
  }

  return map;
}

async function hydrateQaPairsByIds(
  db: Db,
  workspaceId: string,
  qaIds: string[],
): Promise<Map<string, KnowledgeContext>> {
  const map = new Map<string, KnowledgeContext>();
  if (qaIds.length === 0) return map;

  for (const idBatch of chunkArray(qaIds, 80)) {
    const rows = await db
      .select({
        id: qaPairTable.id,
        question: qaPairTable.question,
        answer: qaPairTable.answer,
      })
      .from(qaPairTable)
      .where(
        and(
          eq(qaPairTable.workspaceId, workspaceId),
          eq(qaPairTable.enabled, true),
          inArray(qaPairTable.id, idBatch),
        ),
      );

    for (const row of rows) {
      const syntheticId = `qa:${row.id}`;
      map.set(syntheticId, {
        documentId: syntheticId,
        title: row.question,
        content: `Q: ${row.question}\nA: ${row.answer}`,
        revisionId: null,
        revisionNumber: null,
        sourceUrl: null,
        sourceType: "QA",
        sourceKind: "qa_pair",
      });
    }
  }

  return map;
}

async function runVectorLane(
  db: Db,
  workspaceId: string,
  query: string,
  requestedSet: Set<string> | null,
): Promise<{ id: string; item: KnowledgeContext }[]> {
  const vectorIndex = readWorkerEnv()?.VECTOR_INDEX;
  if (!vectorIndex) return [];

  const vectors = await embedTexts([query]);
  const queryVector = vectors?.[0];
  if (!queryVector) return [];

  let matches: VectorizeMatch[] = [];
  try {
    const response = await vectorIndex.query(queryVector, {
      topK: 15,
      namespace: workspaceId,
      returnMetadata: "all",
    });
    matches = response.matches ?? [];
  } catch (error) {
    logInfo("knowledge.retrieval.vector_unavailable", {
      workspaceId,
      error: error instanceof Error ? error.message : "Vectorize query failed.",
    });
    return [];
  }

  if (matches.length === 0) return [];

  const docChunkIds: string[] = [];
  const qaPairIds: string[] = [];
  for (const match of matches) {
    if (isQaSyntheticId(match.id)) {
      if (!requestedSet) {
        qaPairIds.push(stripQaSyntheticPrefix(match.id));
      }
    } else {
      docChunkIds.push(match.id);
    }
  }

  const [docMap, qaMap] = await Promise.all([
    hydrateDocumentChunksByIds(db, workspaceId, docChunkIds, requestedSet),
    hydrateQaPairsByIds(db, workspaceId, qaPairIds),
  ]);

  const ordered: { id: string; item: KnowledgeContext }[] = [];
  for (const match of matches) {
    const item = isQaSyntheticId(match.id) ? qaMap.get(match.id) : docMap.get(match.id);
    if (item) {
      ordered.push({ id: match.id, item });
    }
  }
  return ordered;
}

type FtsRow = {
  chunk_id: string;
  document_id: string;
  title: string;
  content: string;
  rank: number;
};

async function runFtsLane(
  db: Db,
  workspaceId: string,
  query: string,
  requestedSet: Set<string> | null,
): Promise<{ id: string; item: KnowledgeContext }[]> {
  const matchQuery = buildFtsMatchQuery(query);
  if (!matchQuery) return [];

  let rows: FtsRow[] = [];
  try {
    const result = await db.$client
      .prepare(
        "SELECT chunk_id, document_id, title, content, bm25(document_chunk_fts, 2.0, 1.0) AS rank FROM document_chunk_fts WHERE workspace_id = ? AND document_chunk_fts MATCH ? ORDER BY rank LIMIT 15",
      )
      .bind(workspaceId, matchQuery)
      .all<FtsRow>();
    rows = result.results ?? [];
  } catch (error) {
    logInfo("knowledge.retrieval.fts_unavailable", {
      workspaceId,
      error: error instanceof Error ? error.message : "FTS5 query failed.",
    });
    return [];
  }

  if (rows.length === 0) return [];

  const docChunkIds: string[] = [];
  const qaPairIds: string[] = [];
  for (const row of rows) {
    if (isQaSyntheticId(row.document_id)) {
      if (!requestedSet) {
        qaPairIds.push(stripQaSyntheticPrefix(row.document_id));
      }
    } else {
      docChunkIds.push(row.chunk_id);
    }
  }

  const [docMap, qaMap] = await Promise.all([
    hydrateDocumentChunksByIds(db, workspaceId, docChunkIds, requestedSet),
    hydrateQaPairsByIds(db, workspaceId, qaPairIds),
  ]);

  const ordered: { id: string; item: KnowledgeContext }[] = [];
  for (const row of rows) {
    const item = isQaSyntheticId(row.document_id)
      ? qaMap.get(row.document_id)
      : docMap.get(row.chunk_id);
    if (item) {
      ordered.push({ id: row.chunk_id, item });
    }
  }
  return ordered;
}

function fuseWithRrf(
  vectorLane: { id: string; item: KnowledgeContext }[],
  ftsLane: { id: string; item: KnowledgeContext }[],
): RankedCandidate[] {
  const fused = new Map<string, RankedCandidate>();

  const accumulate = (
    lane: { id: string; item: KnowledgeContext }[],
    laneName: "vector" | "fts",
  ) => {
    lane.forEach((entry, index) => {
      const rank = index + 1;
      const boost = entry.item.sourceKind === "qa_pair" ? QA_PAIR_RRF_BOOST : 1;
      const contribution = (1 / (RRF_K + rank)) * boost;
      const existing = fused.get(entry.id);
      if (existing) {
        existing.rrfScore += contribution;
        if (laneName === "vector") existing.vectorRank = rank;
        else existing.ftsRank = rank;
      } else {
        fused.set(entry.id, {
          id: entry.id,
          item: entry.item,
          rrfScore: contribution,
          ...(laneName === "vector" ? { vectorRank: rank } : { ftsRank: rank }),
        });
      }
    });
  };

  accumulate(vectorLane, "vector");
  accumulate(ftsLane, "fts");

  return [...fused.values()].sort((left, right) => right.rrfScore - left.rrfScore).slice(0, 10);
}

async function rerankCandidates(
  query: string,
  candidates: RankedCandidate[],
  safeLimit: number,
): Promise<RankedCandidate[]> {
  if (candidates.length <= safeLimit) {
    return candidates;
  }

  const ai = readWorkerEnv()?.AI;
  if (!ai) {
    return candidates.slice(0, safeLimit);
  }

  try {
    const rerankPromise = (
      ai as unknown as {
        run: (model: string, input: unknown) => Promise<unknown>;
      }
    ).run(RERANKER_MODEL, {
      query,
      top_k: safeLimit,
      contexts: candidates.map((entry) => ({ text: entry.item.content.slice(0, 1500) })),
    });
    const timeoutPromise = new Promise<null>((resolve) => {
      setTimeout(() => resolve(null), 1_500);
    });
    const output = (await Promise.race([rerankPromise, timeoutPromise])) as {
      response?: { id?: number; score?: number }[];
    } | null;

    const scores = output?.response;
    if (!Array.isArray(scores) || scores.length === 0) {
      return candidates.slice(0, safeLimit);
    }

    const picked: RankedCandidate[] = [];
    const seen = new Set<number>();
    const sorted = [...scores].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    for (const entry of sorted) {
      if (typeof entry.id !== "number" || entry.id < 0 || entry.id >= candidates.length) {
        continue;
      }
      if (seen.has(entry.id)) continue;
      seen.add(entry.id);
      const candidate = candidates[entry.id];
      if (candidate) {
        picked.push({
          ...candidate,
          rerankScore: typeof entry.score === "number" ? entry.score : 0,
        });
      }
      if (picked.length >= safeLimit) break;
    }

    if (picked.length > 0) return picked;
  } catch {
    // Fall back silently to RRF order when reranker is unavailable.
  }

  return candidates.slice(0, safeLimit);
}

function candidateToMatch(candidate: RankedCandidate): KnowledgeRetrievalMatch {
  const matchLanes: KnowledgeRetrievalLane[] = [];
  if (candidate.vectorRank !== undefined) matchLanes.push("vector");
  if (candidate.ftsRank !== undefined) matchLanes.push("fts");
  const scoreKind: KnowledgeRetrievalScoreKind =
    candidate.rerankScore !== undefined ? "rerank" : "rrf";
  return {
    ...candidate.item,
    matchId: candidate.id,
    sourceType:
      candidate.item.sourceType ?? (candidate.item.sourceKind === "qa_pair" ? "QA" : "SOURCE"),
    score: scoreKind === "rerank" ? (candidate.rerankScore ?? 0) : candidate.rrfScore,
    scoreKind,
    matchLanes,
  };
}

export async function retrieveKnowledgeContextDetailedWith({
  db,
  workspaceId,
  query,
  limit = 4,
  documentIds,
}: {
  db: Db;
  search?: SearchKnowledge;
  workspaceId: string;
  query: string;
  limit?: number;
  documentIds?: string[] | null;
}): Promise<KnowledgeRetrievalResult> {
  const normalized = query.trim();
  if (!normalized || (documentIds && documentIds.length === 0)) {
    return { strategy: "none", matches: [] };
  }

  const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.min(Math.trunc(limit), 10)) : 4;
  const requestedDocumentIds = documentIds ? [...new Set(documentIds)] : null;
  const requestedSet = requestedDocumentIds ? new Set(requestedDocumentIds) : null;

  const [vectorLane, ftsLane] = await Promise.all([
    runVectorLane(db, workspaceId, normalized, requestedSet),
    runFtsLane(db, workspaceId, normalized, requestedSet),
  ]);

  if (vectorLane.length > 0 || ftsLane.length > 0) {
    const fused = fuseWithRrf(vectorLane, ftsLane);
    const reranked = await rerankCandidates(normalized, fused, safeLimit);
    return {
      strategy: "hybrid",
      matches: reranked.map(candidateToMatch),
    };
  }

  const lexicalTerms = getLexicalSearchTerms(normalized);
  const fallbackTerms = lexicalTerms.length > 0 ? lexicalTerms : [normalized.slice(0, 120)];

  const fetchLexicalMatches = (documentIdBatch: string[] | null) => {
    const termMatches = fallbackTerms.map((term) => sql`(${lexicalContains(term)})`);
    const lexicalScore = sql<number>`(${sql.join(
      termMatches.map((match) => sql`case when ${match} then 1 else 0 end`),
      sql` + `,
    )})`;
    const phraseMatch = sql<number>`case when ${lexicalContains(normalized)} then 1 else 0 end`;
    const minimumMatches = Math.max(1, Math.ceil(fallbackTerms.length * 0.5));

    return db
      .select({
        chunkId: documentChunkTable.id,
        documentId: documentTable.id,
        title: documentTable.title,
        sourceUrl: documentTable.sourceUrl,
        sourceType: documentTable.sourceType,
        content: documentChunkTable.content,
        position: documentChunkTable.position,
        score: lexicalScore,
        phraseScore: phraseMatch,
        revisionId: documentRevision.id,
        revisionNumber: documentRevision.revisionNumber,
      })
      .from(documentChunkTable)
      .innerJoin(documentTable, eq(documentChunkTable.documentId, documentTable.id))
      .leftJoin(
        documentRevision,
        and(
          eq(documentRevision.documentId, documentTable.id),
          eq(documentRevision.workspaceId, documentTable.workspaceId),
          eq(documentRevision.status, "CURRENT"),
        ),
      )
      .where(
        and(
          eq(documentTable.workspaceId, workspaceId),
          eq(documentTable.status, "READY"),
          sql`${lexicalScore} >= ${minimumMatches}`,
          ...(documentIdBatch ? [inArray(documentTable.id, documentIdBatch)] : []),
        ),
      )
      .orderBy(desc(lexicalScore), desc(phraseMatch), asc(documentChunkTable.position))
      .limit(safeLimit);
  };

  const lexicalMatches = requestedDocumentIds
    ? (
        await Promise.all(
          chunkArray(requestedDocumentIds, 32).map((idBatch) => fetchLexicalMatches(idBatch)),
        )
      )
        .flat()
        .sort(
          (left, right) =>
            right.score - left.score ||
            right.phraseScore - left.phraseScore ||
            left.position - right.position,
        )
        .slice(0, safeLimit)
    : await fetchLexicalMatches(null);

  const results: KnowledgeRetrievalMatch[] = lexicalMatches.map((match) => ({
    matchId: match.chunkId,
    documentId: match.documentId,
    title: match.title,
    content: match.content,
    revisionId: match.revisionId ?? null,
    revisionNumber: match.revisionNumber ?? null,
    sourceUrl: match.sourceUrl ?? null,
    sourceType: match.sourceType,
    sourceKind: "document",
    score: Number(match.score) + Number(match.phraseScore) * 0.5,
    scoreKind: "lexical",
    matchLanes: ["lexical"],
  }));

  if (!requestedSet && results.length < safeLimit) {
    const qaRows = await db
      .select({
        id: qaPairTable.id,
        question: qaPairTable.question,
        answer: qaPairTable.answer,
      })
      .from(qaPairTable)
      .where(and(eq(qaPairTable.workspaceId, workspaceId), eq(qaPairTable.enabled, true)))
      .limit(40);

    const matchedQa = qaRows
      .map((row) => {
        const haystack = `${row.question} ${row.answer}`.toLowerCase();
        const hits = fallbackTerms.filter((term) => haystack.includes(term.toLowerCase())).length;
        return { row, hits };
      })
      .filter((entry) => entry.hits > 0)
      .sort((a, b) => b.hits - a.hits)
      .slice(0, safeLimit - results.length);

    for (const entry of matchedQa) {
      const syntheticId = `qa:${entry.row.id}`;
      results.push({
        matchId: syntheticId,
        documentId: syntheticId,
        title: entry.row.question,
        content: `Q: ${entry.row.question}\nA: ${entry.row.answer}`,
        revisionId: null,
        revisionNumber: null,
        sourceUrl: null,
        sourceType: "QA",
        sourceKind: "qa_pair",
        score: entry.hits,
        scoreKind: "lexical",
        matchLanes: ["qa"],
      });
    }
  }

  return {
    strategy: results.length > 0 ? "lexical_fallback" : "none",
    matches: results,
  };
}

export async function retrieveKnowledgeContextWith(
  input: Parameters<typeof retrieveKnowledgeContextDetailedWith>[0],
): Promise<KnowledgeContext[]> {
  const result = await retrieveKnowledgeContextDetailedWith(input);
  return result.matches;
}

export async function retrieveKnowledgeContext(
  workspaceId: string,
  query: string,
  limit = 4,
  documentIds?: string[] | null,
): Promise<KnowledgeContext[]> {
  return retrieveKnowledgeContextWith({
    db: getDb(),
    search: searchCloudflareIndex,
    workspaceId,
    query,
    limit,
    documentIds,
  });
}
