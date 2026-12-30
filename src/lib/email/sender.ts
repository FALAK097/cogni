import { eq } from "drizzle-orm";

import { readWorkerEnv } from "@/lib/cloudflare/bindings";
import type { Db } from "@/lib/db/client";
import { emailDeliveryLog, user as userTable } from "@/lib/db/schema";
import { env } from "@/lib/env/server";
import { logError, logInfo } from "@/lib/logging/logger";

export type PlatformEmailCategory = "transactional" | "lifecycle";

export type SendPlatformEmailInput = {
  db?: Db;
  dedupeKey?: string;
  emailType: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  userId?: string | null;
  workspaceId?: string | null;
  widgetId?: string | null;
  category: PlatformEmailCategory;
  replyTo?: string;
  throwOnFailure?: boolean;
  devMeta?: Record<string, string>;
};

export type SendPlatformEmailResult = {
  ok: boolean;
  status: "SENT" | "SKIPPED" | "FAILED";
  error?: string;
};

const DEFAULT_FROM = "Cogni <no-reply@cogni.morrowoodstudio.dev>";

function isUniqueError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /unique|constraint/i.test(message);
}

export async function sendPlatformEmail({
  db,
  dedupeKey,
  emailType,
  to,
  subject,
  html,
  text,
  userId = null,
  workspaceId = null,
  widgetId = null,
  category,
  replyTo,
  throwOnFailure = false,
  devMeta,
}: SendPlatformEmailInput): Promise<SendPlatformEmailResult> {
  const recipient = to.trim().toLowerCase();
  const isProduction = env.ENV === "production";
  const from = env.AUTH_EMAIL_FROM?.trim() || DEFAULT_FROM;
  const resolvedReplyTo = replyTo ?? env.PLATFORM_EMAIL_REPLY_TO ?? "hello@morrowoodstudio.dev";
  const nowIso = new Date().toISOString();

  // Honor lifecycle unsubscribe preference before claiming/sending.
  if (category === "lifecycle" && db && userId) {
    try {
      const [row] = await db
        .select({ marketingEmailsOptOut: userTable.marketingEmailsOptOut })
        .from(userTable)
        .where(eq(userTable.id, userId))
        .limit(1);
      if (row?.marketingEmailsOptOut) {
        if (dedupeKey) {
          await db
            .insert(emailDeliveryLog)
            .values({
              id: crypto.randomUUID(),
              dedupeKey,
              emailType,
              recipientEmail: recipient,
              userId,
              workspaceId,
              widgetId,
              status: "SKIPPED",
              errorMessage: "User opted out of lifecycle emails.",
              createdAt: nowIso,
            })
            .onConflictDoNothing();
        }
        return { ok: true, status: "SKIPPED" };
      }
    } catch (error) {
      logError("email.opt_out_check.failed", {
        emailType,
        userId,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  let logId: string | null = null;
  if (db) {
    const candidateId = crypto.randomUUID();
    const resolvedDedupeKey = dedupeKey ?? `${emailType}:${candidateId}`;
    try {
      const inserted = await db
        .insert(emailDeliveryLog)
        .values({
          id: candidateId,
          dedupeKey: resolvedDedupeKey,
          emailType,
          recipientEmail: recipient,
          userId,
          workspaceId,
          widgetId,
          status: "PENDING",
          createdAt: nowIso,
        })
        .onConflictDoNothing()
        .returning({ id: emailDeliveryLog.id });

      if (dedupeKey && inserted.length === 0) {
        return { ok: true, status: "SKIPPED" };
      }
      logId = inserted[0]?.id ?? null;
    } catch (error) {
      if (dedupeKey && isUniqueError(error)) {
        return { ok: true, status: "SKIPPED" };
      }
      logError("email.log_claim.failed", {
        emailType,
        dedupeKey: resolvedDedupeKey,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  const markLog = async (
    status: "SENT" | "FAILED",
    options?: { providerMessageId?: string | null; errorMessage?: string | null },
  ) => {
    if (!db || !logId) return;
    try {
      await db
        .update(emailDeliveryLog)
        .set({
          status,
          providerMessageId: options?.providerMessageId ?? null,
          errorMessage: options?.errorMessage ?? null,
          ...(status === "SENT" ? { sentAt: new Date().toISOString() } : {}),
        })
        .where(eq(emailDeliveryLog.id, logId));
    } catch (error) {
      logError("email.log_update.failed", {
        logId,
        status,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  };

  const binding = readWorkerEnv()?.EMAIL;
  if (!binding) {
    if (!isProduction) {
      logInfo("platform_email.dev_logged", {
        from,
        to: recipient,
        subject,
        emailType,
        category,
        ...(devMeta ?? {}),
      });
      await markLog("SENT", { providerMessageId: "dev-console" });
      return { ok: true, status: "SENT" };
    }
    const message = "Email delivery is not configured. Please try again later.";
    await markLog("FAILED", { errorMessage: "EMAIL binding missing." });
    logError("platform_email.binding_missing", { emailType, to: recipient });
    if (throwOnFailure) throw new Error(message);
    return { ok: false, status: "FAILED", error: message };
  }

  try {
    const result = await binding.send({
      from,
      to: recipient,
      subject,
      text,
      html,
      ...(resolvedReplyTo ? { replyTo: resolvedReplyTo } : {}),
    });
    const messageId =
      result &&
      typeof result === "object" &&
      "messageId" in result &&
      typeof result.messageId === "string"
        ? result.messageId
        : null;
    if (!isProduction) {
      logInfo("platform_email.dev_sent", {
        from,
        to: recipient,
        subject,
        emailType,
        messageId,
        ...(devMeta ?? {}),
      });
    }
    await markLog("SENT", { providerMessageId: messageId });
    return { ok: true, status: "SENT" };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown email error";
    await markLog("FAILED", { errorMessage });
    logError("platform_email.send_failed", { emailType, to: recipient, error: errorMessage });
    if (throwOnFailure) {
      throw new Error("Could not send the email. Please try again.");
    }
    return { ok: false, status: "FAILED", error: errorMessage };
  }
}
