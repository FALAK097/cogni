import { createFileRoute } from "@tanstack/react-router";

import { getAuth, isAgencyAdminEmail } from "@/lib/auth/server";
import { getDb } from "@/lib/db/client";
import { processScheduledLifecycleEmails } from "@/lib/email/lifecycle";
import { logError } from "@/lib/logging/logger";

export const Route = createFileRoute("/api/admin/lifecycle")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const session = await getAuth().api.getSession({ headers: request.headers });
          if (!session) {
            return Response.json({ error: "Sign in required." }, { status: 401 });
          }
          if (!isAgencyAdminEmail(session.user.email)) {
            return Response.json({ error: "Admin access required." }, { status: 403 });
          }
          const result = await processScheduledLifecycleEmails(getDb());
          return Response.json({ ok: true, ...result });
        } catch (error) {
          logError("admin.lifecycle.failed", {
            error: error instanceof Error ? error.message : "Unknown error",
          });
          return Response.json({ error: "Could not process lifecycle emails." }, { status: 500 });
        }
      },
    },
  },
});
