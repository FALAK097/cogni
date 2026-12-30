import { createHash } from "node:crypto";
import * as orm from "drizzle-orm";

import { chunkArray, type Db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";

const { and, eq, inArray } = orm;
const { agentTestCase, agentTestPublishCheck, document: documentTable, documentRevision } = schema;
import { getAgentTestSuiteVersion } from "../input";
import { resolveAgentTestPublishCandidateIdentity } from "../evaluation-context";
import { isSupportedKnowledgeSourceType } from "@/features/knowledge/server/source-revisions";
import * as widgetService from "@/features/widget/server/widget-service";

const { toWidgetPublishedConfig } = widgetService;

export class AgentTestPublishCheckError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AgentTestPublishCheckError";
  }
}

function digestSuite(suiteVersion: string) {
  return createHash("sha256").update(suiteVersion).digest("hex");
}

export async function getCurrentSourceBasisDigest(workspaceId: string, db: Db) {
  const documents = await db
    .select({
      documentId: documentTable.id,
      sourceType: documentTable.sourceType,
      status: documentTable.status,
    })
    .from(documentTable)
    .where(eq(documentTable.workspaceId, workspaceId))
    .orderBy(documentTable.id);
  const revisions = await db
    .select({
      documentId: documentRevision.documentId,
      revisionId: documentRevision.id,
      revisionNumber: documentRevision.revisionNumber,
      contentSha256: documentRevision.contentSha256,
    })
    .from(documentRevision)
    .where(
      and(eq(documentRevision.workspaceId, workspaceId), eq(documentRevision.status, "CURRENT")),
    )
    .orderBy(documentRevision.documentId, documentRevision.revisionNumber);
  const currentDocumentIds = new Set(revisions.map((revision) => revision.documentId));
  if (documents.some((source) => source.status === "PROCESSING")) {
    throw new AgentTestPublishCheckError(
      "Knowledge sources are still processing. Wait for them to finish before comparing or publishing.",
    );
  }
  if (
    documents.some(
      (source) =>
        source.status === "READY" &&
        isSupportedKnowledgeSourceType(source.sourceType) &&
        !currentDocumentIds.has(source.documentId),
    )
  ) {
    throw new AgentTestPublishCheckError(
      "A ready knowledge source has no current revision. Reindex it in place before comparing or publishing.",
    );
  }
  return createHash("sha256")
    .update(JSON.stringify({ workspaceId, documents, revisions }))
    .digest("hex");
}

async function findCurrentCases(workspaceId: string, db: Db) {
  const savedCases = await db.query.agentTestCase.findMany({
    where: eq(agentTestCase.workspaceId, workspaceId),
    columns: {
      id: true,
      updatedAt: true,
      prompt: true,
      expectedOutcome: true,
      expectedSourceIds: true,
    },
  });
  if (savedCases.length === 0)
    throw new AgentTestPublishCheckError("Add at least one saved test before comparing.");
  const suiteVersion = getAgentTestSuiteVersion(savedCases);
  return { savedCases, suiteVersion, suiteDigest: digestSuite(suiteVersion) };
}

export function getAgentTestPublishDraftConfig(
  saved: Parameters<typeof toWidgetPublishedConfig>[0],
) {
  try {
    return toWidgetPublishedConfig(saved);
  } catch {
    throw new AgentTestPublishCheckError("Check the current agent settings before comparing.");
  }
}

export function resolveAgentTestPublishDraftIdentity(
  saved: Parameters<typeof toWidgetPublishedConfig>[0],
  config = getAgentTestPublishDraftConfig(saved),
) {
  if (saved.modelProvider !== "OPENAI" && saved.modelProvider !== "OPENROUTER") {
    throw new AgentTestPublishCheckError("The current model configuration is unavailable.");
  }
  return resolveAgentTestPublishCandidateIdentity({ widgetId: saved.id, config });
}

export async function assertAgentTestPublishCheckCurrent(
  input: {
    workspaceId: string;
    widgetId: string;
    checkId: string | undefined;
    publishedVersion: number;
    candidateFingerprint: string;
  },
  db: Db,
) {
  if (!input.checkId) {
    const savedCase = await db.query.agentTestCase.findFirst({
      where: eq(agentTestCase.workspaceId, input.workspaceId),
      columns: { id: true },
    });
    if (!savedCase) return;
    throw new AgentTestPublishCheckError(
      "Run the full saved suite against the published agent and draft before publishing.",
    );
  }
  const check = await db.query.agentTestPublishCheck.findFirst({
    where: and(
      eq(agentTestPublishCheck.id, input.checkId),
      eq(agentTestPublishCheck.workspaceId, input.workspaceId),
      eq(agentTestPublishCheck.widgetId, input.widgetId),
    ),
  });
  if (
    !check ||
    check.status !== "COMPLETE" ||
    check.basePublishedVersion !== input.publishedVersion ||
    !check.candidateReferences ||
    check.candidateReferences.results.some((result) => result.status !== "passed")
  )
    throw new AgentTestPublishCheckError(
      "The full saved suite must pass against this draft before publishing.",
    );
  const { suiteDigest, savedCases } = await findCurrentCases(input.workspaceId, db);
  if (suiteDigest !== check.suiteDigest)
    throw new AgentTestPublishCheckError(
      "Saved tests changed after comparison. Run the suite again before publishing.",
    );
  const currentCaseIds = new Set(savedCases.map((testCase) => testCase.id));
  if (
    check.candidateReferences.results.length !== currentCaseIds.size ||
    check.candidateReferences.results.some((result) => !currentCaseIds.has(result.caseId)) ||
    (check.basePublishedVersion > 0 &&
      (!check.baselineReferences ||
        check.baselineReferences.results.length !== currentCaseIds.size ||
        check.baselineReferences.results.some((result) => !currentCaseIds.has(result.caseId))))
  ) {
    throw new AgentTestPublishCheckError(
      "This comparison does not cover the current saved suite. Run it again before publishing.",
    );
  }
  if (
    input.candidateFingerprint !== check.candidateFingerprint ||
    check.candidateReferences.configFingerprint !== input.candidateFingerprint
  )
    throw new AgentTestPublishCheckError(
      "Draft settings changed after comparison. Run the suite again before publishing.",
    );
  if ((await getCurrentSourceBasisDigest(input.workspaceId, db)) !== check.sourceBasisDigest)
    throw new AgentTestPublishCheckError(
      "Knowledge sources changed after comparison. Run the suite again before publishing.",
    );
  const sourceRefs = [
    ...(check.baselineReferences?.results.flatMap((result) => result.sources) ?? []),
    ...check.candidateReferences.results.flatMap((result) => result.sources),
  ];
  const revisionIds = [...new Set(sourceRefs.map((source) => source.revisionId))];
  if (revisionIds.length) {
    const revisions = (
      await Promise.all(
        chunkArray(revisionIds, 80).map((idBatch) =>
          db
            .select({
              id: documentRevision.id,
              documentId: documentRevision.documentId,
              revisionNumber: documentRevision.revisionNumber,
              status: documentRevision.status,
            })
            .from(documentRevision)
            .where(
              and(
                eq(documentRevision.workspaceId, input.workspaceId),
                inArray(documentRevision.id, idBatch),
              ),
            ),
        ),
      )
    ).flat();
    const byId = new Map(revisions.map((revision) => [revision.id, revision]));
    if (
      sourceRefs.some((source) => {
        const revision = byId.get(source.revisionId);
        return (
          revision?.documentId !== source.documentId ||
          revision.revisionNumber !== source.revisionNumber ||
          revision.status !== "CURRENT"
        );
      })
    )
      throw new AgentTestPublishCheckError(
        "Knowledge changed after comparison. Run the suite again before publishing.",
      );
  }
}
