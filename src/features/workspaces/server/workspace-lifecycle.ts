import { randomUUID } from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";

import { assertPublicHttpUrl } from "@/features/knowledge/server/safe-fetch";
import {
  executeOnboardingPipeline,
  type OnboardingProgressState,
} from "@/features/onboarding/server/run-onboarding";
import { DEFAULT_OPENAI_MODEL } from "@/lib/ai/providers";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { canManageWorkspace } from "@/lib/auth/permissions";
import {
  TRADE_VERTICALS,
  WORKSPACE_STATUSES,
  type TradeVertical,
  type WorkspaceStatus,
} from "@/lib/brand";
import { readWorkerEnv } from "@/lib/cloudflare/bindings";
import { putR2Object } from "@/lib/cloudflare/r2";
import {
  contact,
  conversation,
  document as documentTable,
  qaPair,
  widget as widgetTable,
  workflowRun,
  workspace as workspaceTable,
  workspaceMember,
} from "@/lib/db/schema";
import { BRAND_BUBBLE_COLOR, BRAND_COLOR } from "@/lib/widget-accent";

const ALLOWED_UPLOAD_MIMES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
]);

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

function expandAuthorizedDomains(hostname: string): string[] {
  const normalized = hostname.trim().toLowerCase().replace(/\.$/, "");
  if (!normalized) return [];
  if (normalized.startsWith("www.")) {
    const root = normalized.slice(4);
    return root ? [normalized, root] : [normalized];
  }
  if (!normalized.includes(".") || /^\d{1,3}(\.\d{1,3}){3}$/.test(normalized)) {
    return [normalized];
  }
  return [normalized, `www.${normalized}`];
}

function sanitizeSlug(input: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(/^www\./, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || "client";
}

function sanitizeFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "document.txt";
  return base.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 80) || "document.txt";
}

function safeParseProgress(raw: string | null | undefined): OnboardingProgressState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<OnboardingProgressState>;
    if (typeof parsed.stepIndex === "number" && typeof parsed.totalSteps === "number") {
      return parsed as OnboardingProgressState;
    }
    return null;
  } catch {
    return null;
  }
}

function requireMembership(
  ctx: Awaited<ReturnType<typeof requireDashboardContext>>,
  workspaceId: string,
) {
  const membership = ctx.memberships.find((entry) => entry.workspaceId === workspaceId);
  if (!membership) {
    throw new Error("Workspace access denied.");
  }
  return membership;
}

function requireWorkspaceOwner(
  ctx: Awaited<ReturnType<typeof requireDashboardContext>>,
  workspaceId: string,
) {
  const membership = requireMembership(ctx, workspaceId);
  if (!canManageWorkspace(membership.role)) {
    throw new Error("Only workspace owners can manage this workspace.");
  }
  return membership;
}

export type WorkspaceLifecycleRow = {
  id: string;
  name: string;
  slug: string;
  demoSlug: string | null;
  avatarSeed: string | null;
  logo: string | null;
  brandColor: string;
  websiteUrl: string | null;
  tradeVertical: TradeVertical;
  status: WorkspaceStatus;
  readySourceCount: number;
  qaPairCount: number;
  conversationCount: number;
  leadCount: number;
  publicKey: string | null;
  latestOnboarding: {
    id: string;
    status: string;
    progress: OnboardingProgressState | null;
    errorMessage: string | null;
  } | null;
  createdAt: string;
};

export const listAccessibleWorkspaces = createServerFn({ method: "GET" }).handler(
  async (): Promise<WorkspaceLifecycleRow[]> => {
    const ctx = await requireDashboardContext({ allowInactive: true });
    const { db } = ctx;
    const accessibleIds = ctx.memberships.map((entry) => entry.workspaceId);
    if (accessibleIds.length === 0) return [];

    const workspaces = await db
      .select()
      .from(workspaceTable)
      .where(inArray(workspaceTable.id, accessibleIds))
      .orderBy(desc(workspaceTable.createdAt));

    if (workspaces.length === 0) return [];

    const workspaceIds = workspaces.map((w) => w.id);

    const [docCounts, qaCounts, convCounts, leadCounts, widgets, runs] = await Promise.all([
      db
        .select({
          workspaceId: documentTable.workspaceId,
          count: sql<number>`count(*)`,
        })
        .from(documentTable)
        .where(
          and(inArray(documentTable.workspaceId, workspaceIds), eq(documentTable.status, "READY")),
        )
        .groupBy(documentTable.workspaceId),
      db
        .select({
          workspaceId: qaPair.workspaceId,
          count: sql<number>`count(*)`,
        })
        .from(qaPair)
        .where(inArray(qaPair.workspaceId, workspaceIds))
        .groupBy(qaPair.workspaceId),
      db
        .select({
          workspaceId: conversation.workspaceId,
          count: sql<number>`count(*)`,
        })
        .from(conversation)
        .where(inArray(conversation.workspaceId, workspaceIds))
        .groupBy(conversation.workspaceId),
      db
        .select({
          workspaceId: contact.workspaceId,
          count: sql<number>`count(*)`,
        })
        .from(contact)
        .where(inArray(contact.workspaceId, workspaceIds))
        .groupBy(contact.workspaceId),
      db
        .select({
          workspaceId: widgetTable.workspaceId,
          publicKey: widgetTable.publicKey,
        })
        .from(widgetTable)
        .where(inArray(widgetTable.workspaceId, workspaceIds)),
      db
        .select({
          id: workflowRun.id,
          workspaceId: workflowRun.workspaceId,
          name: workflowRun.name,
          status: workflowRun.status,
          output: workflowRun.output,
          errorMessage: workflowRun.errorMessage,
          startedAt: workflowRun.startedAt,
        })
        .from(workflowRun)
        .where(inArray(workflowRun.workspaceId, workspaceIds))
        .orderBy(desc(workflowRun.startedAt)),
    ]);

    const docMap = new Map(docCounts.map((r) => [r.workspaceId, Number(r.count)]));
    const qaMap = new Map(qaCounts.map((r) => [r.workspaceId, Number(r.count)]));
    const convMap = new Map(convCounts.map((r) => [r.workspaceId, Number(r.count)]));
    const leadMap = new Map(leadCounts.map((r) => [r.workspaceId, Number(r.count)]));
    const widgetMap = new Map(widgets.map((w) => [w.workspaceId, w.publicKey]));
    const latestRunMap = new Map<string, (typeof runs)[number]>();
    for (const run of runs) {
      if (run.name !== "onboarding.crawl") continue;
      if (!latestRunMap.has(run.workspaceId)) {
        latestRunMap.set(run.workspaceId, run);
      }
    }

    return workspaces.map((ws) => {
      const latestRun = latestRunMap.get(ws.id);
      return {
        id: ws.id,
        name: ws.name,
        slug: ws.slug,
        demoSlug: ws.demoSlug,
        avatarSeed: ws.avatarSeed,
        logo: ws.logo,
        brandColor: ws.brandColor,
        websiteUrl: ws.websiteUrl,
        tradeVertical: TRADE_VERTICALS.includes(ws.tradeVertical as TradeVertical)
          ? (ws.tradeVertical as TradeVertical)
          : "GENERAL_SERVICE",
        status: WORKSPACE_STATUSES.includes(ws.status as WorkspaceStatus)
          ? (ws.status as WorkspaceStatus)
          : "DEMO",
        readySourceCount: docMap.get(ws.id) ?? 0,
        qaPairCount: qaMap.get(ws.id) ?? 0,
        conversationCount: convMap.get(ws.id) ?? 0,
        leadCount: leadMap.get(ws.id) ?? 0,
        publicKey: widgetMap.get(ws.id) ?? null,
        latestOnboarding: latestRun
          ? {
              id: latestRun.id,
              status: latestRun.status,
              progress: safeParseProgress(latestRun.output),
              errorMessage: latestRun.errorMessage,
            }
          : null,
        createdAt: ws.createdAt,
      };
    });
  },
);

const uploadedFileInputSchema = z.object({
  name: z.string().min(1).max(160),
  mimeType: z.string().min(1).max(120),
  base64: z.string().min(1).max(6_500_000),
});

export const createWorkspaceFromWebsite = createServerFn({ method: "POST" })
  .validator(
    z.object({
      websiteUrl: z.string().trim().min(4).max(500),
      businessName: z.string().trim().max(120).optional(),
      tradeVertical: z.enum(TRADE_VERTICALS).optional(),
      files: z.array(uploadedFileInputSchema).max(3).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requireDashboardContext({ allowInactive: true });
    const { db } = ctx;

    const normalizedInputUrl = /^https?:\/\//i.test(data.websiteUrl)
      ? data.websiteUrl
      : `https://${data.websiteUrl}`;
    const safeUrl = assertPublicHttpUrl(normalizedInputUrl);

    const baseSlug = sanitizeSlug(data.businessName || safeUrl.hostname);
    const shortSuffix = randomUUID().slice(0, 6);
    const slug = `${baseSlug}-${shortSuffix}`;
    const demoSlug = slug;
    const nowIso = new Date().toISOString();
    const displayName = data.businessName?.trim() || safeUrl.hostname.replace(/^www\./i, "");
    const [existingWidget] = await db
      .select({ id: widgetTable.id })
      .from(widgetTable)
      .where(eq(widgetTable.workspaceId, ctx.workspace.id))
      .limit(1);
    const reuseStarterWorkspace =
      canManageWorkspace(ctx.membership.role) &&
      ctx.workspace.status === "DEMO" &&
      !ctx.workspace.websiteUrl &&
      !existingWidget;
    const workspaceId = reuseStarterWorkspace ? ctx.workspace.id : randomUUID();

    // Validate and upload every file before creating the workspace so a bad
    // upload never leaves a half-created workspace in the switcher.
    const preparedFiles: Array<{
      key: string;
      buffer: Buffer;
      contentType: string;
    }> = [];
    for (const file of data.files ?? []) {
      if (!ALLOWED_UPLOAD_MIMES.has(file.mimeType)) {
        throw new Error(`Unsupported file type: ${file.name}`);
      }
      const buffer = Buffer.from(file.base64, "base64");
      if (buffer.byteLength === 0 || buffer.byteLength > MAX_UPLOAD_BYTES) {
        throw new Error(`File ${file.name} exceeds 4 MB limit.`);
      }
      preparedFiles.push({
        key: `${workspaceId}/onboarding/${randomUUID()}-${sanitizeFilename(file.name)}`,
        buffer,
        contentType: file.mimeType,
      });
    }

    const uploadedFileKeys: string[] = [];
    for (const file of preparedFiles) {
      await putR2Object({
        key: file.key,
        body: file.buffer,
        contentType: file.contentType,
      });
      uploadedFileKeys.push(file.key);
    }

    if (reuseStarterWorkspace) {
      await db
        .update(workspaceTable)
        .set({
          name: displayName,
          slug,
          demoSlug,
          avatarSeed: slug,
          brandColor: BRAND_COLOR,
          websiteUrl: safeUrl.href,
          tradeVertical: data.tradeVertical ?? "GENERAL_SERVICE",
          status: "DEMO",
          updatedAt: nowIso,
        })
        .where(eq(workspaceTable.id, workspaceId));
    } else {
      await db.insert(workspaceTable).values({
        id: workspaceId,
        name: displayName,
        slug,
        demoSlug,
        avatarSeed: slug,
        brandColor: BRAND_COLOR,
        websiteUrl: safeUrl.href,
        tradeVertical: data.tradeVertical ?? "GENERAL_SERVICE",
        status: "DEMO",
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      await db.insert(workspaceMember).values({
        id: randomUUID(),
        userId: ctx.session.user.id,
        workspaceId,
        role: "OWNER",
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    await db.insert(widgetTable).values({
      id: randomUUID(),
      publicKey: randomUUID().replace(/-/g, ""),
      workspaceId,
      displayName: `${displayName} Assistant`,
      modelProvider: "OPENAI",
      modelName: DEFAULT_OPENAI_MODEL,
      openUiEnabled: true,
      avatarStyle: "WINKFOLD",
      avatarVariant: "bauhaus",
      primaryColor: BRAND_COLOR,
      userBubbleColor: BRAND_COLOR,
      headerGradientFrom: BRAND_COLOR,
      headerGradientTo: BRAND_COLOR,
      botBubbleColor: BRAND_BUBBLE_COLOR,
      authorizedDomains: JSON.stringify(expandAuthorizedDomains(safeUrl.hostname)),
      updatedAt: nowIso,
    });

    const workflowRunId = randomUUID();
    await db.insert(workflowRun).values({
      id: workflowRunId,
      workspaceId,
      name: "onboarding.crawl",
      status: "QUEUED",
      idempotencyKey: `onboarding:${workspaceId}:${workflowRunId}`,
      input: JSON.stringify({ websiteUrl: safeUrl.href, uploadedFileKeys }),
      startedAt: nowIso,
    });

    const workflowBinding = readWorkerEnv()?.ONBOARDING_WORKFLOW;
    if (workflowBinding) {
      try {
        await workflowBinding.create({
          id: workflowRunId,
          params: {
            workspaceId,
            workflowRunId,
            websiteUrl: safeUrl.href,
            uploadedFileKeys,
          },
        });
        return {
          workspaceId,
          demoSlug,
          workflowRunId,
          mode: "workflow" as const,
          progress: null as OnboardingProgressState | null,
        };
      } catch {
        // Fall through to inline execution in local dev when Workflows aren't emulated.
      }
    }

    const progress = await executeOnboardingPipeline({
      db,
      workspaceId,
      workflowRunId,
      websiteUrl: safeUrl.href,
      uploadedFileKeys,
    });

    return {
      workspaceId,
      demoSlug,
      workflowRunId,
      mode: "inline" as const,
      progress,
    };
  });

export const getOnboardingStatus = createServerFn({ method: "GET" })
  .validator(z.object({ workspaceId: z.string().min(1), workflowRunId: z.string().min(1) }))
  .handler(async ({ data }) => {
    const ctx = await requireDashboardContext({ allowInactive: true });
    requireMembership(ctx, data.workspaceId);
    const { db } = ctx;

    const run = await db.query.workflowRun.findFirst({
      where: (fields, { and, eq: eqOp }) =>
        and(eqOp(fields.id, data.workflowRunId), eqOp(fields.workspaceId, data.workspaceId)),
    });
    const ws = await db.query.workspace.findFirst({
      where: (fields, { eq: eqOp }) => eqOp(fields.id, data.workspaceId),
      columns: { demoSlug: true, name: true, status: true },
    });

    if (!run) {
      throw new Error("Onboarding run not found.");
    }

    return {
      status: run.status,
      errorMessage: run.errorMessage,
      progress: safeParseProgress(run.output),
      demoSlug: ws?.demoSlug ?? null,
      workspaceName: ws?.name ?? null,
    };
  });

export const promoteWorkspaceStatus = createServerFn({ method: "POST" })
  .validator(
    z.object({
      workspaceId: z.string().min(1),
      status: z.enum(WORKSPACE_STATUSES),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requireDashboardContext();
    requireWorkspaceOwner(ctx, data.workspaceId);
    const { db } = ctx;

    const ws = await db.query.workspace.findFirst({
      where: (fields, { eq: eqOp }) => eqOp(fields.id, data.workspaceId),
    });
    if (!ws) throw new Error("Workspace not found.");

    if (data.status === "LIVE") {
      const savedWidget = await db.query.widget.findFirst({
        where: (fields, { eq: eqOp }) => eqOp(fields.workspaceId, ws.id),
        columns: { publishedVersion: true },
      });
      if (!savedWidget || savedWidget.publishedVersion < 1) {
        throw new Error("Publish Spark before going live.");
      }
    }

    const nowIso = new Date().toISOString();
    await db
      .update(workspaceTable)
      .set({ status: data.status, updatedAt: nowIso })
      .where(eq(workspaceTable.id, ws.id));

    // Changing workspace status must preserve explicit domain revocations.
    return { ok: true, workspaceId: ws.id, status: data.status };
  });

export const rerunWorkspaceOnboarding = createServerFn({ method: "POST" })
  .validator(z.object({ workspaceId: z.string().min(1) }))
  .handler(async ({ data }) => {
    const ctx = await requireDashboardContext({ allowInactive: true });
    requireWorkspaceOwner(ctx, data.workspaceId);
    const { db } = ctx;

    const ws = await db.query.workspace.findFirst({
      where: (fields, { eq: eqOp }) => eqOp(fields.id, data.workspaceId),
    });
    if (!ws || !ws.websiteUrl) {
      throw new Error("Workspace website URL is missing.");
    }

    const safeUrl = assertPublicHttpUrl(ws.websiteUrl);
    const workflowRunId = randomUUID();
    const nowIso = new Date().toISOString();

    const [previousRun] = await db
      .select({ input: workflowRun.input })
      .from(workflowRun)
      .where(and(eq(workflowRun.workspaceId, ws.id), eq(workflowRun.name, "onboarding.crawl")))
      .orderBy(desc(workflowRun.startedAt))
      .limit(1);
    let uploadedFileKeys: string[] = [];
    if (previousRun?.input) {
      try {
        const parsed = JSON.parse(previousRun.input) as { uploadedFileKeys?: unknown };
        if (Array.isArray(parsed.uploadedFileKeys)) {
          uploadedFileKeys = parsed.uploadedFileKeys.filter(
            (key): key is string => typeof key === "string" && key.length > 0,
          );
        }
      } catch {
        uploadedFileKeys = [];
      }
    }

    await db.insert(workflowRun).values({
      id: workflowRunId,
      workspaceId: ws.id,
      name: "onboarding.crawl",
      status: "QUEUED",
      idempotencyKey: `onboarding:${ws.id}:${workflowRunId}`,
      input: JSON.stringify({ websiteUrl: safeUrl.href, uploadedFileKeys }),
      startedAt: nowIso,
    });

    const workflowBinding = readWorkerEnv()?.ONBOARDING_WORKFLOW;
    if (workflowBinding) {
      try {
        await workflowBinding.create({
          id: workflowRunId,
          params: {
            workspaceId: ws.id,
            workflowRunId,
            websiteUrl: safeUrl.href,
            uploadedFileKeys,
          },
        });
        return { workflowRunId, mode: "workflow" as const, progress: null };
      } catch {
        // Fall through to inline execution.
      }
    }

    const progress = await executeOnboardingPipeline({
      db,
      workspaceId: ws.id,
      workflowRunId,
      websiteUrl: safeUrl.href,
      uploadedFileKeys,
    });
    return { workflowRunId, mode: "inline" as const, progress };
  });
