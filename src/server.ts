import handler from "@tanstack/react-start/server-entry";
import {
  DurableObject,
  WorkflowEntrypoint,
  type WorkflowEvent,
  type WorkflowStep,
} from "cloudflare:workers";

import { and, eq, inArray, isNotNull, lte } from "drizzle-orm";

import { drainConversationQaQueue } from "@/features/conversation-qa/server/queue";
import { drainSearchItemCleanup } from "@/features/knowledge/server/source-revisions";
import { runSourceSync } from "@/features/knowledge/server/sync";
import {
  executeOnboardingPipeline,
  type StepRunner,
} from "@/features/onboarding/server/run-onboarding";
import { setActiveWorkerEnv } from "@/lib/cloudflare/bindings";
import { getDb } from "@/lib/db/client";
import { document as documentTable } from "@/lib/db/schema";
import { processScheduledLifecycleEmails } from "@/lib/email/lifecycle";
import { env as appEnv } from "@/lib/env/server";
import { drainIngestionQueue, processIngestionWorkflowRun } from "@/lib/jobs/ingestion";
import { logError } from "@/lib/logging/logger";
import { pruneExpiredRateLimitBuckets } from "@/lib/rate-limit/shared";

export type OnboardingCrawlPayload = {
  workspaceId: string;
  workflowRunId: string;
  websiteUrl: string;
  uploadedFileKeys?: string[];
};

export type SourceSyncPayload = {
  workspaceId: string;
  documentId?: string;
};

/**
 * Hibernatable WebSocket room for real-time Inbox <-> Widget messaging.
 * Phase 5 wires authenticated room join, typing, takeover, and message fan-out.
 */
export class ConversationRoomDO extends DurableObject<CloudflareEnv> {
  async fetch(_request: Request): Promise<Response> {
    return new Response("ConversationRoomDO ready", { status: 200 });
  }
}

/**
 * Durable multi-step onboarding pipeline (brand extraction -> Browser Rendering crawl
 * -> heading-aware chunking -> Workers AI embeddings + Vectorize -> agent synthesis).
 * Phase 1 implements the full step sequence.
 */
export class OnboardingCrawlWorkflow extends WorkflowEntrypoint<
  CloudflareEnv,
  OnboardingCrawlPayload
> {
  async run(event: WorkflowEvent<OnboardingCrawlPayload>, step: WorkflowStep) {
    setActiveWorkerEnv(this.env);
    return executeOnboardingPipeline({
      db: getDb(),
      workspaceId: event.payload.workspaceId,
      workflowRunId: event.payload.workflowRunId,
      websiteUrl: event.payload.websiteUrl,
      uploadedFileKeys: event.payload.uploadedFileKeys ?? [],
      runStep: ((name: string, fn: () => Promise<unknown>) =>
        step.do(name, fn as () => Promise<never>)) as StepRunner,
    });
  }
}

/**
 * Weekly incremental source re-crawl and SHA-256 diff workflow.
 */
export class SourceSyncWorkflow extends WorkflowEntrypoint<CloudflareEnv, SourceSyncPayload> {
  async run(event: WorkflowEvent<SourceSyncPayload>, step: WorkflowStep) {
    setActiveWorkerEnv(this.env);
    return step.do("sync-sources", async () =>
      runSourceSync({
        db: getDb(),
        workspaceId: event.payload.workspaceId,
        documentId: event.payload.documentId,
      }),
    );
  }
}

function getCanonicalHost(env: CloudflareEnv): string {
  return String(env.APP_ROOT_DOMAIN || "cogni.morrowoodstudio.dev").toLowerCase();
}

function applySecurityHeaders(response: Response, url: URL): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  if (url.pathname.startsWith("/embed/")) {
    const host = url.searchParams.get("hostname")?.toLowerCase();
    const allowed =
      host &&
      /^[a-z0-9._-]+$/.test(host) &&
      !url.searchParams.has("preview") &&
      url.searchParams.getAll("hostname").length === 1;
    const ancestor = allowed ? `http://${host}:* https://${host}:*` : "'none'";
    headers.append("Content-Security-Policy", `frame-ancestors ${ancestor}`);
  } else {
    headers.set("X-Frame-Options", "DENY");
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: CloudflareEnv, _ctx: ExecutionContext): Promise<Response> {
    setActiveWorkerEnv(env);
    const url = new URL(request.url);
    const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
    const appRoot = getCanonicalHost(env);

    if (hostname === `www.${appRoot}` || hostname.endsWith(".workers.dev")) {
      const target = new URL(url.toString());
      target.hostname = appRoot;
      return Response.redirect(target.toString(), 301);
    }

    const response = await handler.fetch(request);
    return applySecurityHeaders(response, url);
  },

  async queue(batch: MessageBatch<unknown>, env: CloudflareEnv): Promise<void> {
    setActiveWorkerEnv(env);
    const db = getDb();

    for (const message of batch.messages) {
      let body = message.body;
      if (typeof body === "string") {
        try {
          body = JSON.parse(body);
        } catch {
          message.ack();
          continue;
        }
      }

      if (!body || typeof body !== "object") {
        message.ack();
        continue;
      }

      const { workflowRunId, workspaceId } = body as {
        workflowRunId?: string;
        workspaceId?: string;
      };
      if (!workflowRunId || !workspaceId) {
        message.ack();
        continue;
      }

      try {
        await processIngestionWorkflowRun({
          db,
          workspaceId,
          workflowRunId,
          allowStaleRunning: appEnv.INGESTION_RECLAIM_STALE !== "false",
        });
        message.ack();
      } catch (error) {
        logError("queue.ingestion.failed", {
          workflowRunId,
          workspaceId,
          messageId: message.id,
          error: error instanceof Error ? error.message : "Unknown queue error",
        });
        const delaySeconds = Math.min(30 * 2 ** Math.max((message.attempts || 1) - 1, 0), 3600);
        message.retry({ delaySeconds });
      }
    }
  },

  async scheduled(
    _controller: ScheduledController,
    env: CloudflareEnv,
    ctx: ExecutionContext,
  ): Promise<void> {
    setActiveWorkerEnv(env);
    const db = getDb();
    const work = (async () => {
      try {
        await pruneExpiredRateLimitBuckets();
        await drainIngestionQueue(db, 10, {
          allowStaleRunning: appEnv.INGESTION_RECLAIM_STALE !== "false",
        });
        await drainSearchItemCleanup(db, 50);
        await drainConversationQaQueue(db, 4);
        await processScheduledLifecycleEmails(db);

        const nowIso = new Date().toISOString();
        const dueDocs = await db
          .select({ workspaceId: documentTable.workspaceId })
          .from(documentTable)
          .where(
            and(
              eq(documentTable.sourceType, "URL"),
              inArray(documentTable.status, ["READY", "FAILED"]),
              isNotNull(documentTable.syncIntervalHours),
              lte(documentTable.nextSyncAt, nowIso),
            ),
          )
          .limit(30);
        const dueWorkspaceIds = [...new Set(dueDocs.map((row) => row.workspaceId))].slice(0, 10);
        for (const workspaceId of dueWorkspaceIds) {
          if (env.SOURCE_SYNC_WORKFLOW) {
            try {
              await env.SOURCE_SYNC_WORKFLOW.create({
                id: `sync-${workspaceId}-${Date.now()}`,
                params: { workspaceId },
              });
              continue;
            } catch {
              // Fall back to inline sync when Workflow dispatch fails.
            }
          }
          await runSourceSync({ db, workspaceId });
        }
      } catch (error) {
        logError("cron.maintenance.failed", {
          error: error instanceof Error ? error.message : "Unknown cron failure",
        });
      }
    })();

    ctx.waitUntil(work);
    await work;
  },
};
