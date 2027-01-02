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

const WIDGET_CONFIG_CACHE_CONTROL = "public, max-age=60, s-maxage=300";

function getEdgeCache(): Cache | null {
  try {
    const storage = (
      globalThis as typeof globalThis & { caches?: CacheStorage & { default?: Cache } }
    ).caches;
    return storage?.default ?? null;
  } catch {
    return null;
  }
}

function buildWidgetConfigCacheKey(url: URL, hostname: string) {
  const cacheUrl = new URL(url);
  cacheUrl.searchParams.set("hostname", hostname);
  return new Request(cacheUrl.toString(), { method: "GET" });
}

function withWidgetCors(response: Response, origin: string) {
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", origin);
  headers.set("Vary", "Origin");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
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
        const origin = getRequestOrigin(request);
        const cache = preview ? null : getEdgeCache();
        const cacheKey = cache && hostname ? buildWidgetConfigCacheKey(url, hostname) : null;

        if (cache && cacheKey) {
          let cached: Response | undefined;
          try {
            cached = await cache.match(cacheKey);
          } catch {
            cached = undefined;
          }
          if (cached) {
            const sameOrigin = origin !== null && origin === new URL(request.url).origin;
            let originHostname: string | null = null;
            if (origin) {
              try {
                originHostname = normalizeHostnameForMatch(new URL(origin).hostname);
              } catch {
                originHostname = null;
              }
            }
            const matchesCaller = originHostname !== null && originHostname === hostname;
            if (!origin || (!sameOrigin && !matchesCaller)) {
              return Response.json({ error: "This domain is not authorized." }, { status: 403 });
            }
            const headers = new Headers(cached.headers);
            headers.set("Cache-Control", WIDGET_CONFIG_CACHE_CONTROL);
            if (matchesCaller) {
              headers.set("Access-Control-Allow-Origin", origin);
              headers.set("Vary", "Origin");
            }
            return new Response(cached.body, {
              status: cached.status,
              statusText: cached.statusText,
              headers,
            });
          }
        }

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
          {
            headers: {
              "Cache-Control": preview ? "no-store" : WIDGET_CONFIG_CACHE_CONTROL,
            },
          },
        );

        if (
          !preview &&
          cache &&
          cacheKey &&
          response.status === 200 &&
          !response.headers.has("Set-Cookie")
        ) {
          try {
            await cache.put(cacheKey, response.clone());
          } catch {
            // Edge cache is best-effort; the Cache-Control header still applies.
          }
        }

        if (origin && validateEmbedOrigin(origin, access.allowedDomains)) {
          return withWidgetCors(response, origin);
        }
        return response;
      },
    },
  },
});
