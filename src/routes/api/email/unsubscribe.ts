import { createFileRoute } from "@tanstack/react-router";
import { eq } from "drizzle-orm";

import { getDb } from "@/lib/db/client";
import { user as userTable } from "@/lib/db/schema";
import { verifyUnsubscribeSignature } from "@/lib/email/layout";

function htmlPage(title: string, message: string, status: number): Response {
  const body = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title} - Cogni</title>
  </head>
  <body style="margin:0;min-height:100dvh;display:flex;align-items:center;justify-content:center;background:#ffffff;color:#121a36;font-family:'Plus Jakarta Sans',Inter,system-ui,sans-serif;padding:24px;">
    <main style="max-width:440px;text-align:center;">
      <p style="margin:0 0 18px;font-size:22px;font-weight:700;letter-spacing:-0.02em;">Cogni<span style="color:#ff8a4c;">.</span></p>
      <h1 style="margin:0 0 10px;font-size:24px;font-weight:600;letter-spacing:-0.02em;">${title}</h1>
      <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#4f566b;">${message}</p>
      <a href="/" style="display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 22px;border-radius:999px;background:#2f4bff;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">Return to Cogni</a>
    </main>
  </body>
</html>`;
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

export const Route = createFileRoute("/api/email/unsubscribe")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const uid = url.searchParams.get("uid")?.trim() ?? "";
        const sig = url.searchParams.get("sig")?.trim() ?? "";
        const valid = await verifyUnsubscribeSignature(uid, sig);
        if (!valid) {
          return htmlPage(
            "Invalid unsubscribe link",
            "This unsubscribe link is invalid or expired. Reply to any email or contact hello@morrowoodstudio.dev if you need help.",
            400,
          );
        }

        const db = getDb();
        await db
          .update(userTable)
          .set({ marketingEmailsOptOut: true, updatedAt: new Date() })
          .where(eq(userTable.id, uid));

        return htmlPage(
          "You're unsubscribed",
          "You won't receive onboarding tips or reminder emails from Cogni anymore. Essential security, invite, and billing emails will still be sent.",
          200,
        );
      },
    },
  },
});
