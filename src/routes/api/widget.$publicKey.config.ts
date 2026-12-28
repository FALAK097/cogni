import { createFileRoute } from "@tanstack/react-router";

import {
  assertPreviewWidgetAccess,
  assertPublicWidgetAccess,
  resolveRequestHostname,
} from "@/features/widget/server/widget-public";
import { validateEmbedOrigin } from "@/features/widget/server/widget-service";
import { getRequestOrigin, widgetPreflightResponse } from "@/features/widget/server/widget-utils";
import { normalizeHostnameForMatch } from "@/features/widget/domain";
import { emitDomainEvent } from "@/lib/events/domain-events";
import { checkRateLimits, getTrustedClientIp } from "@/lib/rate-limit/shared";
import { getDb } from "@/lib/db/client";
import type { Db } from "@/lib/db/client";
import { logError } from "@/lib/logging/logger";

async function recordInstallationSignal({
  db,
  widget,
  hostname,
  version,
  clientIp,
}: {
  db: Db;
  widget: { id: string; workspaceId: string; publishedVersion: number };
  hostname: string;
  version: number;
  clientIp: string;
}) {
  try {
    const rate = await checkRateLimits([
      {
        key: `widget-install:ip:${clientIp}`,
        limit: 30,
        windowMs: 60000,
      },
      {
        key: `widget-install:site:${widget.id}:${version}:${hostname}`,
        limit: 1,
        windowMs: 3600000,
      },
    ]);
    if (!rate.allowed) return;
    await emitDomainEvent({
      db,
      workspaceId: widget.workspaceId,
      type: "widget.installed",
      entityId: widget.id,
      payload: { hostname, version },
    });
  } catch (error) {
    logError("widget.install_signal.failed", {
      workspaceId: widget.workspaceId,
      widgetId: widget.id,
      error: error instanceof Error ? error.message : "Unknown installation signal error",
    });
  }
}

export const Route = createFileRoute("/api/widget/$publicKey/config")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => widgetPreflightResponse(request),
      POST: async ({ request, params }) => {
        const url = new URL(request.url);
        const origin = request.headers.get("origin");
        if (!origin || !URL.canParse(origin) || !/^https?:$/.test(new URL(origin).protocol))
          return new Response(null, { status: 403 });
        const hostname = normalizeHostnameForMatch(new URL(origin).hostname);
        const db = getDb();
        const access = await assertPublicWidgetAccess(db, params.publicKey, request, { hostname });
        if ("error" in access) return access.error;
        const { widget } = access;
        if (!hostname) return new Response(null, { status: 403 });
        const versionParam = url.searchParams.get("version");
        if (versionParam !== null) {
          const requestedVersion = Number(versionParam);
          if (!Number.isInteger(requestedVersion) || requestedVersion !== widget.publishedVersion) {
            return new Response(null, { status: 204 });
          }
        }
        await recordInstallationSignal({
          db,
          widget,
          hostname,
          version: widget.publishedVersion,
          clientIp: getTrustedClientIp(request.headers),
        });
        return new Response(null, { status: 204 });
      },
      GET: async ({ request, params }) => {
        const url = new URL(request.url);
        const preview = url.searchParams.get("preview") === "1";
        const hostname = normalizeHostnameForMatch(
          url.searchParams.get("hostname") || resolveRequestHostname(request),
        );
        const db = getDb();
        const access = preview
          ? await assertPreviewWidgetAccess(db, params.publicKey, request)
          : await assertPublicWidgetAccess(db, params.publicKey, request, { hostname });
        if ("error" in access) return access.error;

        if (!preview && hostname) {
          await recordInstallationSignal({
            db,
            widget: access.widget,
            hostname,
            version: access.widget.publishedVersion,
            clientIp: getTrustedClientIp(request.headers),
          });
        }

        const response = Response.json(
          {
            preview,
            version: access.widget.publishedVersion,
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
