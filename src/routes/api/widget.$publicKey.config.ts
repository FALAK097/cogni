import { createFileRoute } from "@tanstack/react-router";

import {
  assertPreviewWidgetAccess,
  assertPublicWidgetAccess,
} from "@/features/widget/server/widget-public";
import { validateEmbedOrigin } from "@/features/widget/server/widget-service";
import { getRequestOrigin, widgetPreflightResponse } from "@/features/widget/server/widget-utils";
import { getDb } from "@/lib/db/client";

export const Route = createFileRoute("/api/widget/$publicKey/config")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => widgetPreflightResponse(request),
      GET: async ({ request, params }) => {
        const url = new URL(request.url);
        const preview = url.searchParams.get("preview") === "1";
        const hostname =
          url.searchParams.get("hostname") ?? request.headers.get("x-widget-hostname");
        const db = getDb();
        const access = preview
          ? await assertPreviewWidgetAccess(db, params.publicKey, request)
          : await assertPublicWidgetAccess(db, params.publicKey, request, { hostname });
        if ("error" in access) return access.error;

        const response = Response.json(
          {
            preview,
            config: access.config,
            workspaceName: access.widget.workspace.name,
            defaultCountryCode: access.config.defaultCountryCode,
          },
          { headers: { "Cache-Control": "no-store" } },
        );

        const origin = getRequestOrigin(request);
        if (origin && validateEmbedOrigin(origin, access.allowedDomains)) {
          const headers = new Headers(response.headers);
          headers.set("Access-Control-Allow-Origin", origin);
          headers.set("Vary", "Origin");
          return new Response(response.body, { status: response.status, headers });
        }
        return response;
      },
    },
  },
});
