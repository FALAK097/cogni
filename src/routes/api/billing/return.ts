import { createFileRoute } from "@tanstack/react-router";
import { and, eq } from "drizzle-orm";

import { extractSessionIdFromUrl, reconcileCheckoutSession } from "@/lib/billing/reconcile";
import { getAuth } from "@/lib/auth/server";
import { getDb } from "@/lib/db/client";
import { workspaceMember, workspaceSubscription } from "@/lib/db/schema";
import { sendPaymentBounceForWorkspace } from "@/lib/email/lifecycle";
import { logError } from "@/lib/logging/logger";

export const Route = createFileRoute("/api/billing/return")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const workspaceId = url.searchParams.get("workspaceId")?.trim() ?? "";
        const rawReturnTo = url.searchParams.get("returnTo");
        const returnTo =
          rawReturnTo === "onboarding" || rawReturnTo === "billing" ? rawReturnTo : "settings";
        const redirectTarget = new URL(
          returnTo === "onboarding" && workspaceId
            ? `/onboarding?resume=${encodeURIComponent(workspaceId)}&step=publish`
            : returnTo === "billing"
              ? "/billing?billing=updated"
              : "/settings?tab=billing&billing=updated",
          url.origin,
        );

        try {
          const session = await getAuth().api.getSession({ headers: request.headers });
          if (!session) {
            return Response.redirect(new URL("/sign-in", url.origin).toString(), 302);
          }

          if (workspaceId) {
            const db = getDb();
            const [member] = await db
              .select({ id: workspaceMember.id })
              .from(workspaceMember)
              .where(
                and(
                  eq(workspaceMember.workspaceId, workspaceId),
                  eq(workspaceMember.userId, session.user.id),
                ),
              )
              .limit(1);

            if (member) {
              const [sub] = await db
                .select()
                .from(workspaceSubscription)
                .where(eq(workspaceSubscription.workspaceId, workspaceId))
                .limit(1);
              const sessionId = sub?.checkoutSessionId ?? extractSessionIdFromUrl(sub?.checkoutUrl);
              let bounced = false;
              if (sessionId) {
                const result = await reconcileCheckoutSession(db, {
                  workspaceId,
                  intentId: sub?.checkoutIntentId ?? null,
                  sessionId,
                });
                bounced = result.state === "safe_to_retry" || result.state === "terminal";
              } else if (sub?.checkoutIntentId) {
                bounced = true;
              }
              if (sub && bounced) {
                await sendPaymentBounceForWorkspace(db, workspaceId, {
                  checkoutKey: sub.checkoutIntentId ?? sessionId,
                }).catch((bounceError) => {
                  logError("billing.return.payment_bounce_failed", {
                    workspaceId,
                    error: bounceError instanceof Error ? bounceError.message : "Unknown error",
                  });
                });
              }
            }
          }
        } catch (error) {
          logError("billing.return.reconcile_failed", {
            workspaceId,
            error: error instanceof Error ? error.message : "Unknown error",
          });
        }

        return Response.redirect(redirectTarget.toString(), 302);
      },
    },
  },
});
