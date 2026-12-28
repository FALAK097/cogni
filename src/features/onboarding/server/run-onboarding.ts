import { randomUUID } from "node:crypto";
import { and, eq, gte, inArray } from "drizzle-orm";

import { chunkMarkdownDocument } from "@/features/knowledge/server/chunk";
import { extractDocumentContent } from "@/features/knowledge/server/extract";
import {
  syncDocumentHybridIndex,
  upsertQaPairHybridIndex,
} from "@/features/knowledge/server/hybrid-index";
import { hashSourceContent } from "@/features/knowledge/server/source-revisions";
import { synthesizeContractorAgent } from "@/features/onboarding/server/agent-synthesizer";
import { extractSiteBrand } from "@/features/onboarding/server/brand-extractor";
import { crawlContractorWebsite } from "@/features/onboarding/server/site-crawler";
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
};

export type StepRunner = <T>(name: string, fn: () => Promise<T>) => Promise<T>;

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1_000;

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

  const [workflowRunRow] = await db
    .select({ startedAt: workflowRunTable.startedAt })
    .from(workflowRunTable)
    .where(
      and(eq(workflowRunTable.id, workflowRunId), eq(workflowRunTable.workspaceId, workspaceId)),
    )
    .limit(1);
  const runStartedAt = workflowRunRow?.startedAt ?? new Date().toISOString();
  const collectOwnerFields = async (types: string[]) => {
    const rows = await db
      .select({ payload: domainEvent.payload })
      .from(domainEvent)
      .where(
        and(
          eq(domainEvent.workspaceId, workspaceId),
          inArray(domainEvent.type, types),
          gte(domainEvent.createdAt, runStartedAt),
        ),
      );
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
  };

  try {
    await persistProgress(db, workspaceId, workflowRunId, progress, "RUNNING");

    // Step 1: Extract brand
    const brand = await runStep("extract-brand", async () => {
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

    // Step 2: Crawl website + extract optional R2 files
    progress.currentStep = "crawl-site";
    progress.stepIndex = 2;
    progress.label = "Crawling site pages";
    await persistProgress(db, workspaceId, workflowRunId, progress, "RUNNING");

    const crawlResult = await runStep("crawl-site", async () => {
      const pages = await crawlContractorWebsite(brand.websiteUrl, {
        maxPages: 12,
        homepageHtml: brand.homepageHtml,
      });

      const uploadedTexts: {
        storageKey: string;
        title: string;
        text: string;
        sourceType: string;
        mimeType: string;
      }[] = [];
      for (const storageKey of uploadedFileKeys) {
        if (!storageKey.startsWith(`${workspaceId}/`)) continue;
        const { sourceType, mimeType } = inferUploadSourceType(storageKey);
        try {
          const extracted = await extractDocumentContent({
            sourceType,
            storageKey,
            mimeType,
          });
          if (extracted.text.trim()) {
            uploadedTexts.push({
              storageKey,
              title: titleFromStorageKey(storageKey),
              text: extracted.text.trim(),
              sourceType,
              mimeType,
            });
          }
        } catch {
          // Skip unreadable optional files without breaking onboarding.
        }
      }

      return { pages, uploadedTexts };
    });

    progress.pagesCrawled = crawlResult.pages.length;

    // Step 3: Index crawled pages & uploads into D1 chunks + FTS5 + Vectorize
    progress.currentStep = "index-knowledge";
    progress.stepIndex = 3;
    progress.label = "Indexing knowledge";
    await persistProgress(db, workspaceId, workflowRunId, progress, "RUNNING");

    const totalChunksIndexed = await runStep("index-knowledge", async () => {
      const now = new Date();
      const nowIso = now.toISOString();
      const nextSyncIso = new Date(now.getTime() + SEVEN_DAYS_MS).toISOString();
      let chunkCount = 0;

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

        const existingDoc = item.sourceUrl
          ? await db.query.document.findFirst({
              where: (fields, { and: andOp, eq: eqOp }) =>
                andOp(
                  eqOp(fields.workspaceId, workspaceId),
                  eqOp(fields.sourceUrl, item.sourceUrl!),
                ),
              columns: { id: true },
            })
          : undefined;

        const docId = existingDoc?.id ?? randomUUID();
        if (existingDoc) {
          await db
            .update(documentTable)
            .set({
              title: item.title,
              status: "READY",
              errorMessage: null,
              syncIntervalHours: item.syncIntervalHours,
              lastSyncedAt: nowIso,
              nextSyncAt: item.syncIntervalHours ? nextSyncIso : null,
              pageCount: 1,
              updatedAt: nowIso,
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

        const previousChunks = await db
          .select({ id: documentChunkTable.id })
          .from(documentChunkTable)
          .where(eq(documentChunkTable.documentId, docId));
        const obsoleteChunkIds = previousChunks.map((row) => row.id);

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

        const sha = hashSourceContent(item.content);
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

        const existingRevs = await db
          .select({ revisionNumber: documentRevision.revisionNumber })
          .from(documentRevision)
          .where(
            and(
              eq(documentRevision.workspaceId, workspaceId),
              eq(documentRevision.documentId, docId),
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
      }

      return chunkCount;
    });

    progress.chunksIndexed = totalChunksIndexed;

    // Step 4: Synthesize tailored agent profile & starter Q&As
    progress.currentStep = "synthesize-agent";
    progress.stepIndex = 4;
    progress.label = "Configuring agent";
    await persistProgress(db, workspaceId, workflowRunId, progress, "RUNNING");

    const qaPairsCreated = await runStep("synthesize-agent", async () => {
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
        .select({ id: qaPairTable.id, question: qaPairTable.question, answer: qaPairTable.answer })
        .from(qaPairTable)
        .where(eq(qaPairTable.workspaceId, workspaceId));

      if (ownerEditedQa) {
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

      for (const qa of synthesis.qaPairs) {
        const qaId = randomUUID();
        await db.insert(qaPairTable).values({
          id: qaId,
          workspaceId,
          question: qa.question,
          answer: qa.answer,
          category: qa.category.toUpperCase(),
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

      return synthesis.qaPairs.length;
    });

    progress.qaPairsCreated = qaPairsCreated;

    // Step 5: Finalize workspace
    progress.currentStep = "finalize-demo";
    progress.stepIndex = 5;
    progress.label = "Finishing up";

    await runStep("finalize-demo", async () => {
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
        },
      });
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
