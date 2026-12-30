import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";

import { chunkMarkdownDocument } from "@/features/knowledge/server/chunk";
import { extractDocumentContent } from "@/features/knowledge/server/extract";
import {
  syncDocumentHybridIndex,
  upsertQaPairHybridIndex,
} from "@/features/knowledge/server/hybrid-index";
import { hashSourceContent } from "@/features/knowledge/server/source-revisions";
import { synthesizeContractorAgent } from "@/features/onboarding/server/agent-synthesizer";
import { extractSiteBrand } from "@/features/onboarding/server/brand-extractor";
import { crawlContractorWebsiteWithReport } from "@/features/onboarding/server/site-crawler";
import { DEFAULT_OPENAI_MODEL } from "@/lib/ai/providers";
import type { Db } from "@/lib/db/client";
import {
  document as documentTable,
  documentChunk as documentChunkTable,
  documentRevision,
  domainEvent,
  qaPair as qaPairTable,
  widget as widgetTable,
  workspace as workspaceTable,
  workflowRun as workflowRunTable,
} from "@/lib/db/schema";
import { chunkArray } from "@/lib/db/utils";
import { emitDomainEvent } from "@/lib/events/domain-events";
import { sendOnboardingCompleteEmails } from "@/lib/email/lifecycle";
import { logError } from "@/lib/logging/logger";

export type OnboardingStepKey =
  | "extract-brand"
  | "crawl-site"
  | "index-knowledge"
  | "synthesize-agent"
  | "finalize-demo";

export type OnboardingProgressState = {
  currentStep: OnboardingStepKey;
  stepIndex: number;
  totalSteps: number;
  label: string;
  pagesCrawled: number;
  chunksIndexed: number;
  qaPairsCreated: number;
  demoSlug: string | null;
  warnings?: string[];
  filesIndexed?: number;
};

export type StepRunner = <T>(name: string, fn: () => Promise<T>) => Promise<T>;

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1_000;
const MAX_CRAWL_PAGES = 20;

function inferUploadSourceType(storageKey: string): {
  sourceType: "PDF" | "DOCX" | "TXT";
  mimeType: string;
} {
  const lower = storageKey.toLowerCase();
  if (lower.endsWith(".pdf")) {
    return { sourceType: "PDF", mimeType: "application/pdf" };
  }
  if (lower.endsWith(".docx")) {
    return {
      sourceType: "DOCX",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    };
  }
  return { sourceType: "TXT", mimeType: "text/plain" };
}

function titleFromStorageKey(storageKey: string): string {
  const filePart = storageKey.split("/").pop() ?? "Document";
  return filePart.replace(/^[0-9a-f-]{36}-/i, "").slice(0, 120) || "Uploaded Document";
}

async function persistProgress(
  db: Db,
  workspaceId: string,
  workflowRunId: string,
  progress: OnboardingProgressState,
  status: "RUNNING" | "COMPLETED" | "FAILED" = "RUNNING",
  errorMessage?: string | null,
) {
  await db
    .update(workflowRunTable)
    .set({
      status,
      output: JSON.stringify(progress),
      errorMessage: errorMessage ?? null,
      ...(status === "COMPLETED" || status === "FAILED"
        ? { finishedAt: new Date().toISOString() }
        : {}),
    })
    .where(
      and(eq(workflowRunTable.id, workflowRunId), eq(workflowRunTable.workspaceId, workspaceId)),
    );
}

export async function executeOnboardingPipeline({
  db,
  workspaceId,
  workflowRunId,
  websiteUrl,
  uploadedFileKeys = [],
  runStep = async (_name, fn) => fn(),
}: {
  db: Db;
  workspaceId: string;
  workflowRunId: string;
  websiteUrl: string;
  uploadedFileKeys?: string[];
  runStep?: StepRunner;
}): Promise<OnboardingProgressState> {
  const existingWorkspace = await db.query.workspace.findFirst({
    where: (fields, { eq }) => eq(fields.id, workspaceId),
    columns: { id: true, name: true, demoSlug: true },
  });
  if (!existingWorkspace) {
    throw new Error("Workspace not found for onboarding.");
  }

  // Owner edits are preserved across retries and re-onboarding runs. Checking all
  // workspace history (not just events after this run started) prevents a retry
  // or rerun from overwriting customizations the owner saved after an earlier run.
  const collectOwnerFields = async (types: string[]) => {
    const rows = await db
      .select({ payload: domainEvent.payload })
      .from(domainEvent)
      .where(and(eq(domainEvent.workspaceId, workspaceId), inArray(domainEvent.type, types)));
    const fields = new Set<string>();
    for (const row of rows) {
      try {
        const parsed = JSON.parse(row.payload) as { fields?: unknown };
        if (!Array.isArray(parsed.fields)) {
          fields.add("*");
          continue;
        }
        for (const field of parsed.fields) {
          if (typeof field === "string") fields.add(field);
        }
      } catch {
        fields.add("*");
      }
    }
    return fields;
  };
  const hasOwnerActivity = async (types: string[]) => (await collectOwnerFields(types)).size > 0;

  const progress: OnboardingProgressState = {
    currentStep: "extract-brand",
    stepIndex: 1,
    totalSteps: 5,
    label: "Reading website brand",
    pagesCrawled: 0,
    chunksIndexed: 0,
    qaPairsCreated: 0,
    demoSlug: existingWorkspace.demoSlug,
    warnings: [],
    filesIndexed: 0,
  };

  const persistRunning = async () => {
    try {
      await persistProgress(db, workspaceId, workflowRunId, progress, "RUNNING");
    } catch {
      // Progress updates are best-effort and should never fail the build.
    }
  };

  const runPipelineStep = async <T>(
    name: string,
    label: string,
    fn: () => Promise<T>,
  ): Promise<T> => {
    try {
      return await runStep(name, fn);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unexpected error.";
      const message = detail.startsWith(`${label} failed`) ? detail : `${label} failed: ${detail}`;
      throw new Error(message);
    }
  };

  try {
    await persistProgress(db, workspaceId, workflowRunId, progress, "RUNNING");

    // Step 1: Extract brand
    const brand = await runPipelineStep("extract-brand", "Brand scan", async () => {
      const extracted = await extractSiteBrand(websiteUrl);
      const nowIso = new Date().toISOString();
      const ownerEditedWorkspace = await hasOwnerActivity(["workspace.profile_updated"]);
      const ownerWidgetFields = await collectOwnerFields(["widget.settings_saved"]);
      const skipWidgetField = (field: string) =>
        ownerWidgetFields.has("*") || ownerWidgetFields.has(field);

      if (!ownerEditedWorkspace) {
        await db
          .update(workspaceTable)
          .set({
            brandColor: extracted.primaryColor,
            logo: extracted.logoUrl,
            phone: extracted.phone,
            businessHours: extracted.businessHours,
            serviceAreas: JSON.stringify(extracted.serviceAreas),
            websiteUrl: extracted.websiteUrl,
            updatedAt: nowIso,
          })
          .where(eq(workspaceTable.id, workspaceId));
      }

      const brandWidgetUpdate = {
        ...(skipWidgetField("primaryColor") ? {} : { primaryColor: extracted.primaryColor }),
        ...(skipWidgetField("userBubbleColor") ? {} : { userBubbleColor: extracted.primaryColor }),
        ...(skipWidgetField("logoUrl") ? {} : { logoUrl: extracted.logoUrl }),
        ...(skipWidgetField("emergencyPhone") ? {} : { emergencyPhone: extracted.phone }),
      };
      if (Object.keys(brandWidgetUpdate).length > 0) {
        await db
          .update(widgetTable)
          .set({
            ...brandWidgetUpdate,
            ...(skipWidgetField("primaryColor")
              ? {}
              : {
                  headerGradientFrom: extracted.primaryColor,
                  headerGradientTo: extracted.primaryColor,
                }),
            updatedAt: nowIso,
          })
          .where(eq(widgetTable.workspaceId, workspaceId));
      }

      return extracted;
    });

    if (!brand.reachable) {
      progress.warnings = [
        ...(progress.warnings ?? []),
        "We couldn't load the website homepage directly. Continuing with any content we can reach.",
      ];
    }

    // Step 2: Crawl website + extract optional R2 files
    progress.currentStep = "crawl-site";
    progress.stepIndex = 2;
    progress.label = "Crawling site pages";
    await persistProgress(db, workspaceId, workflowRunId, progress, "RUNNING");

    const crawlResult = await runPipelineStep("crawl-site", "Site crawl", async () => {
      const report = await crawlContractorWebsiteWithReport(brand.websiteUrl, {
        maxPages: MAX_CRAWL_PAGES,
        homepageHtml: brand.homepageHtml,
        onProgress: async (info) => {
          if (info.pagesCrawled > progress.pagesCrawled) {
            progress.pagesCrawled = info.pagesCrawled;
            await persistRunning();
          }
        },
      });

      const uploadedTexts: {
        storageKey: string;
        title: string;
        text: string;
        sourceType: string;
        mimeType: string;
      }[] = [];
      const uploadWarnings: string[] = [];

      for (const storageKey of uploadedFileKeys) {
        if (!storageKey.startsWith(`${workspaceId}/`)) continue;
        const title = titleFromStorageKey(storageKey);
        const { sourceType, mimeType } = inferUploadSourceType(storageKey);
        try {
          const extracted = await extractDocumentContent({
            sourceType,
            storageKey,
            mimeType,
          });
          const text = extracted.text.trim();
          if (!text) {
            uploadWarnings.push(`${title}: no readable text found.`);
            continue;
          }
          uploadedTexts.push({
            storageKey,
            title,
            text,
            sourceType,
            mimeType,
          });
        } catch {
          uploadWarnings.push(`${title}: couldn't be read.`);
        }
      }

      return {
        pages: report.pages,
        uploadedTexts,
        warnings: [...report.warnings, ...uploadWarnings],
      };
    });

    progress.pagesCrawled = crawlResult.pages.length;
    progress.filesIndexed = crawlResult.uploadedTexts.length;
    progress.warnings = [...(progress.warnings ?? []), ...crawlResult.warnings];

    // Step 3: Index crawled pages & uploads into D1 chunks + FTS5 + Vectorize
    progress.currentStep = "index-knowledge";
    progress.stepIndex = 3;
    progress.label = "Indexing knowledge";
    await persistProgress(db, workspaceId, workflowRunId, progress, "RUNNING");

    const totalChunksIndexed = await runPipelineStep(
      "index-knowledge",
      "Knowledge indexing",
      async () => {
        const now = new Date();
        const nowIso = now.toISOString();
        const nextSyncIso = new Date(now.getTime() + SEVEN_DAYS_MS).toISOString();
        let chunkCount = 0;

        const reportIndexProgress = async () => {
          if (chunkCount > progress.chunksIndexed) {
            progress.chunksIndexed = chunkCount;
            await persistRunning();
          }
        };

        const itemsToIndex = [
          ...crawlResult.pages.map((page) => ({
            sourceType: "URL" as const,
            sourceUrl: page.url,
            storageKey: null as string | null,
            mimeType: "text/markdown",
            title: page.title || brand.businessName,
            content: page.markdown,
            syncIntervalHours: 168 as number | null,
          })),
          ...crawlResult.uploadedTexts.map((upload) => ({
            sourceType: upload.sourceType,
            sourceUrl: null as string | null,
            storageKey: upload.storageKey,
            mimeType: upload.mimeType,
            title: upload.title,
            content: upload.text,
            syncIntervalHours: null as number | null,
          })),
        ];

        for (const item of itemsToIndex) {
          const chunks = chunkMarkdownDocument(item.content, {
            title: item.title,
            sourceUrl: item.sourceUrl,
          });
          if (chunks.length === 0) continue;

          const existingDoc = await db.query.document.findFirst({
            where: (fields, { and: andOp, eq: eqOp }) =>
              andOp(
                eqOp(fields.workspaceId, workspaceId),
                item.sourceUrl
                  ? eqOp(fields.sourceUrl, item.sourceUrl)
                  : eqOp(fields.storageKey, item.storageKey ?? ""),
              ),
            columns: { id: true },
          });

          const docId = existingDoc?.id ?? randomUUID();
          const existingRevs = existingDoc
            ? await db
                .select({
                  revisionNumber: documentRevision.revisionNumber,
                  contentSha256: documentRevision.contentSha256,
                  status: documentRevision.status,
                })
                .from(documentRevision)
                .where(
                  and(
                    eq(documentRevision.workspaceId, workspaceId),
                    eq(documentRevision.documentId, docId),
                  ),
                )
            : [];
          const existingChunkRows = existingDoc
            ? await db
                .select({
                  id: documentChunkTable.id,
                  content: documentChunkTable.content,
                  position: documentChunkTable.position,
                })
                .from(documentChunkTable)
                .where(eq(documentChunkTable.documentId, docId))
                .orderBy(documentChunkTable.position)
            : [];
          const currentRev = existingRevs.find((row) => row.status === "CURRENT");
          const sha = hashSourceContent(item.content);
          const unchanged =
            Boolean(existingDoc) &&
            currentRev?.contentSha256 === sha &&
            existingChunkRows.length > 0 &&
            existingChunkRows.length === chunks.length &&
            existingChunkRows.every((row, index) => row.content === chunks[index]);

          const docMetadataUpdate = {
            title: item.title,
            status: "READY",
            errorMessage: null,
            syncIntervalHours: item.syncIntervalHours,
            lastSyncedAt: nowIso,
            nextSyncAt: item.syncIntervalHours ? nextSyncIso : null,
            pageCount: 1,
            updatedAt: nowIso,
          };

          if (unchanged && existingDoc) {
            await db
              .update(documentTable)
              .set(docMetadataUpdate)
              .where(and(eq(documentTable.id, docId), eq(documentTable.workspaceId, workspaceId)));

            await syncDocumentHybridIndex(db, {
              workspaceId,
              documentId: docId,
              title: item.title,
              sourceUrl: item.sourceUrl,
              chunks: existingChunkRows.map((c) => ({ id: c.id, content: c.content })),
              obsoleteChunkIds: [],
            });

            chunkCount += existingChunkRows.length;
            await reportIndexProgress();
            continue;
          }

          if (existingDoc) {
            await db
              .update(documentTable)
              .set({
                ...docMetadataUpdate,
                sourceType: item.sourceType,
                mimeType: item.mimeType,
                storageKey: item.storageKey,
              })
              .where(and(eq(documentTable.id, docId), eq(documentTable.workspaceId, workspaceId)));
          } else {
            await db.insert(documentTable).values({
              id: docId,
              workspaceId,
              title: item.title,
              sourceType: item.sourceType,
              sourceUrl: item.sourceUrl,
              storageKey: item.storageKey,
              mimeType: item.mimeType,
              status: "READY",
              syncIntervalHours: item.syncIntervalHours,
              lastSyncedAt: nowIso,
              nextSyncAt: item.syncIntervalHours ? nextSyncIso : null,
              pageCount: 1,
              createdAt: nowIso,
              updatedAt: nowIso,
            });
          }

          const obsoleteChunkIds = existingChunkRows.map((row) => row.id);
          if (obsoleteChunkIds.length > 0) {
            await db.delete(documentChunkTable).where(eq(documentChunkTable.documentId, docId));
          }

          const chunkRows = chunks.map((content, position) => ({
            id: randomUUID(),
            documentId: docId,
            content,
            position,
          }));

          for (const batch of chunkArray(chunkRows, 20)) {
            await db.insert(documentChunkTable).values(batch);
          }

          await db
            .update(documentRevision)
            .set({ status: "SUPERSEDED", retiredAt: nowIso })
            .where(
              and(
                eq(documentRevision.workspaceId, workspaceId),
                eq(documentRevision.documentId, docId),
                eq(documentRevision.status, "CURRENT"),
              ),
            );

          const maxRev = existingRevs.reduce((max, row) => Math.max(max, row.revisionNumber), 0);

          await db.insert(documentRevision).values({
            id: randomUUID(),
            workspaceId,
            documentId: docId,
            revisionNumber: maxRev + 1,
            contentSha256: sha,
            sourceType: item.sourceType,
            providerItemKey: `${docId}.md`,
            status: "CURRENT",
            createdAt: nowIso,
          });

          await syncDocumentHybridIndex(db, {
            workspaceId,
            documentId: docId,
            title: item.title,
            sourceUrl: item.sourceUrl,
            chunks: chunkRows.map((c) => ({ id: c.id, content: c.content })),
            obsoleteChunkIds,
          });

          chunkCount += chunkRows.length;
          await reportIndexProgress();
        }

        return chunkCount;
      },
    );

    progress.chunksIndexed = totalChunksIndexed;

    // Step 4: Synthesize tailored agent profile & starter Q&As
    progress.currentStep = "synthesize-agent";
    progress.stepIndex = 4;
    progress.label = "Configuring Spark";
    await persistProgress(db, workspaceId, workflowRunId, progress, "RUNNING");

    const qaPairsCreated = await runPipelineStep("synthesize-agent", "Spark setup", async () => {
      const synthesis = await synthesizeContractorAgent({
        brand,
        pages: crawlResult.pages,
        uploadedTexts: crawlResult.uploadedTexts.map((u) => ({ title: u.title, text: u.text })),
      });
      const nowIso = new Date().toISOString();
      const ownerEditedWorkspace = await hasOwnerActivity(["workspace.profile_updated"]);
      const ownerWidgetFields = await collectOwnerFields(["widget.settings_saved"]);
      const skipWidgetField = (field: string) =>
        ownerWidgetFields.has("*") || ownerWidgetFields.has(field);
      const ownerEditedQa = await hasOwnerActivity(["knowledge.qa_changed"]);

      if (!ownerEditedWorkspace) {
        await db
          .update(workspaceTable)
          .set({
            name:
              existingWorkspace.name && existingWorkspace.name !== brand.websiteUrl
                ? existingWorkspace.name
                : synthesis.businessName,
            tradeVertical: synthesis.tradeVertical,
            serviceAreas: JSON.stringify(
              synthesis.serviceAreas.length > 0 ? synthesis.serviceAreas : brand.serviceAreas,
            ),
            businessHours: synthesis.businessHours ?? brand.businessHours,
            phone: synthesis.emergencyPhone ?? brand.phone,
            updatedAt: nowIso,
          })
          .where(eq(workspaceTable.id, workspaceId));
      }

      const synthesisWidgetUpdate = {
        ...(skipWidgetField("displayName") ? {} : { displayName: synthesis.displayName }),
        ...(skipWidgetField("welcomeMessage") ? {} : { welcomeMessage: synthesis.welcomeMessage }),
        ...(skipWidgetField("instructions") ? {} : { instructions: synthesis.instructions }),
        ...(skipWidgetField("escalationKeywords")
          ? {}
          : { escalationKeywords: synthesis.escalationKeywords.join(",") }),
        ...(skipWidgetField("emergencyPhone")
          ? {}
          : { emergencyPhone: synthesis.emergencyPhone ?? brand.phone }),
        ...(skipWidgetField("starterPrompts")
          ? {}
          : { starterPrompts: JSON.stringify(synthesis.starterPrompts) }),
        ...(skipWidgetField("suggestions")
          ? {}
          : { suggestions: JSON.stringify(synthesis.starterPrompts) }),
        ...(skipWidgetField("modelProvider") ? {} : { modelProvider: "OPENAI" }),
        ...(skipWidgetField("modelName") ? {} : { modelName: DEFAULT_OPENAI_MODEL }),
      };
      if (Object.keys(synthesisWidgetUpdate).length > 0) {
        await db
          .update(widgetTable)
          .set({ ...synthesisWidgetUpdate, updatedAt: nowIso })
          .where(eq(widgetTable.workspaceId, workspaceId));
      }

      const existingQa = await db
        .select({
          id: qaPairTable.id,
          question: qaPairTable.question,
          answer: qaPairTable.answer,
          category: qaPairTable.category,
          enabled: qaPairTable.enabled,
        })
        .from(qaPairTable)
        .where(eq(qaPairTable.workspaceId, workspaceId));

      if (ownerEditedQa) {
        return existingQa.length;
      }

      const seenQuestions = new Set<string>();
      const generatedQaPairs = synthesis.qaPairs
        .map((qa) => ({
          question: qa.question.trim(),
          answer: qa.answer.trim(),
          category: qa.category.toUpperCase(),
        }))
        .filter((qa) => {
          const key = qa.question.toLowerCase();
          if (seenQuestions.has(key)) return false;
          seenQuestions.add(key);
          return true;
        });

      const existingKey = existingQa
        .map((qa) => `${qa.question}\u0000${qa.answer}\u0000${qa.category}\u0000${qa.enabled}`)
        .sort()
        .join("\u0001");
      const generatedKey = generatedQaPairs
        .map((qa) => `${qa.question}\u0000${qa.answer}\u0000${qa.category}\u0000true`)
        .sort()
        .join("\u0001");

      if (existingQa.length > 0 && existingKey === generatedKey) {
        return existingQa.length;
      }

      for (const oldQa of existingQa) {
        await upsertQaPairHybridIndex(db, {
          workspaceId,
          qaPairId: oldQa.id,
          question: oldQa.question,
          answer: oldQa.answer,
          enabled: false,
        });
      }
      if (existingQa.length > 0) {
        await db.delete(qaPairTable).where(eq(qaPairTable.workspaceId, workspaceId));
      }

      for (const qa of generatedQaPairs) {
        const qaId = randomUUID();
        await db.insert(qaPairTable).values({
          id: qaId,
          workspaceId,
          question: qa.question,
          answer: qa.answer,
          category: qa.category,
          enabled: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        await upsertQaPairHybridIndex(db, {
          workspaceId,
          qaPairId: qaId,
          question: qa.question,
          answer: qa.answer,
          enabled: true,
        });
      }

      return generatedQaPairs.length;
    });

    progress.qaPairsCreated = qaPairsCreated;

    // Step 5: Finalize workspace
    progress.currentStep = "finalize-demo";
    progress.stepIndex = 5;
    progress.label = "Finishing up";

    await runPipelineStep("finalize-demo", "Finalize", async () => {
      await persistProgress(db, workspaceId, workflowRunId, progress, "COMPLETED", null);
      await emitDomainEvent({
        db,
        workspaceId,
        type: "onboarding.completed",
        entityId: workflowRunId,
        payload: {
          pagesCrawled: progress.pagesCrawled,
          chunksIndexed: progress.chunksIndexed,
          qaPairsCreated: progress.qaPairsCreated,
          filesIndexed: progress.filesIndexed ?? 0,
          warnings: progress.warnings ?? [],
        },
      });
      await sendOnboardingCompleteEmails(db, workspaceId, progress, workflowRunId).catch(() => {});
    });

    return progress;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Onboarding failed.";
    await persistProgress(db, workspaceId, workflowRunId, progress, "FAILED", message).catch(
      () => {},
    );
    logError("onboarding.pipeline.failed", {
      workspaceId,
      workflowRunId,
      error: message,
    });
    throw error;
  }
}
