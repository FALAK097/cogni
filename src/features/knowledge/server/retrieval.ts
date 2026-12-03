import "server-only";

import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";

import type { Db } from "@/lib/db/client";
import { getDb } from "@/lib/db/client";
import { chunkArray } from "@/lib/db/utils";
import {
  document as documentTable,
  documentChunk as documentChunkTable,
  documentRevision,
} from "@/lib/db/schema";
import {
  type CloudflareSearchChunk,
  type CloudflareSearchFilters,
  searchCloudflareIndex,
} from "@/lib/search/cloudflare-search";

type KnowledgeContext = {
  documentId: string;
  title: string;
  content: string;
  revisionId: string | null;
  revisionNumber: number | null;
};
type SearchKnowledge = typeof searchCloudflareIndex;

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

function readSearchMetadataString(metadata: Record<string, unknown> | undefined, key: string) {
  const value = metadata?.[key] ?? metadata?.[key.toLowerCase()];
  return typeof value === "string" && value.length > 0 ? value : null;
}

export async function retrieveKnowledgeContextWith({
  db,
  search,
  workspaceId,
  query,
  limit = 4,
  documentIds,
}: {
  db: Db;
  search: SearchKnowledge;
  workspaceId: string;
  query: string;
  limit?: number;
  documentIds?: string[] | null;
}): Promise<KnowledgeContext[]> {
  const normalized = query.trim();
  if (!normalized || (documentIds && documentIds.length === 0)) return [];

  const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.min(Math.trunc(limit), 10)) : 4;
  const requestedDocumentIds = documentIds ? [...new Set(documentIds)] : null;
  const searchFilters: CloudflareSearchFilters = requestedDocumentIds
    ? { workspaceid: workspaceId, documentid: { $in: requestedDocumentIds } }
    : { workspaceid: workspaceId };
  let searchMatches: CloudflareSearchChunk[] = [];
  try {
    searchMatches = await search({
      query: normalized,
      limit: safeLimit,
      filters: searchFilters,
    });
  } catch {
    // Keep knowledge answers available through lexical retrieval when remote search is unavailable.
  }

  const searchDocumentIds = [
    ...new Set(
      searchMatches
        .map((match) => readSearchMetadataString(match.item?.metadata, "documentId"))
        .filter((documentId): documentId is string => Boolean(documentId)),
    ),
  ];

  const requestedSet = requestedDocumentIds ? new Set(requestedDocumentIds) : null;
  const candidateDocumentIds = requestedSet
    ? searchDocumentIds.filter((id) => requestedSet.has(id))
    : searchDocumentIds;

  if (candidateDocumentIds.length > 0) {
    const documents = (
      await Promise.all(
        chunkArray(candidateDocumentIds, 80).map((idBatch) =>
          db
            .select({
              id: documentTable.id,
              title: documentTable.title,
              providerItemKey: documentRevision.providerItemKey,
              revisionId: documentRevision.id,
              revisionNumber: documentRevision.revisionNumber,
            })
            .from(documentTable)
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
                inArray(documentTable.id, idBatch),
              ),
            ),
        ),
      )
    ).flat();
    const titlesByDocumentId = new Map(
      documents.map((document) => [document.id, document.title] as const),
    );
    const keysByDocumentId = new Map(
      documents.map((document) => [document.id, document.providerItemKey ?? `${document.id}.txt`]),
    );
    const revisionsByDocumentId = new Map(
      documents.map((document) => [
        document.id,
        {
          revisionId: document.revisionId ?? null,
          revisionNumber: document.revisionNumber ?? null,
        },
      ]),
    );

    const contexts = searchMatches.flatMap((match: CloudflareSearchChunk) => {
      const documentId = readSearchMetadataString(match.item?.metadata, "documentId");
      const title = documentId ? titlesByDocumentId.get(documentId) : null;
      const currentItemKey = documentId ? keysByDocumentId.get(documentId) : null;
      if (
        !documentId ||
        !title ||
        !currentItemKey ||
        match.item?.key !== currentItemKey ||
        !match.text.trim()
      )
        return [];
      const revision = revisionsByDocumentId.get(documentId);
      return [
        {
          documentId,
          title,
          content: match.text,
          revisionId: revision?.revisionId ?? null,
          revisionNumber: revision?.revisionNumber ?? null,
        },
      ];
    });
    if (contexts.length > 0) return contexts.slice(0, safeLimit);
  }

  const lexicalTerms = getLexicalSearchTerms(normalized);
  const fallbackTerms = lexicalTerms.length > 0 ? lexicalTerms : [normalized.slice(0, 120)];

  const fetchLexicalMatches = (documentIdBatch: string[] | null) => {
    const termMatches = fallbackTerms.map((term) => {
      return sql`(${lexicalContains(term)})`;
    });
    const lexicalScore = sql<number>`(${sql.join(
      termMatches.map((match) => sql`case when ${match} then 1 else 0 end`),
      sql` + `,
    )})`;
    const phraseMatch = sql<number>`case when ${lexicalContains(normalized)} then 1 else 0 end`;
    const minimumMatches = Math.max(1, Math.ceil(fallbackTerms.length * 0.6));

    return db
      .select({
        documentId: documentTable.id,
        title: documentTable.title,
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
          // Each of eight terms can bind twice per expression and the score is repeated
          // in SELECT, WHERE, and ORDER BY. Keep space under D1's 100 bind limit.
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

  return lexicalMatches.map((match) => {
    const hasCurrentRevision =
      match.revisionId !== null &&
      match.revisionId !== undefined &&
      match.revisionNumber !== null &&
      match.revisionNumber !== undefined;
    if (hasCurrentRevision) {
      return {
        documentId: match.documentId,
        title: match.title,
        content: match.content,
        revisionId: match.revisionId,
        revisionNumber: match.revisionNumber,
      };
    }
    const fallbackItem = {
      documentId: match.documentId,
      title: match.title,
      content: match.content,
    } as KnowledgeContext;
    Object.defineProperties(fallbackItem, {
      revisionId: { value: null, enumerable: false, configurable: true, writable: true },
      revisionNumber: { value: null, enumerable: false, configurable: true, writable: true },
    });
    return fallbackItem;
  });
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
