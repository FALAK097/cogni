import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import {
  getPublishedWidgetConfig,
  getPublicWidget,
  settingsFromPublishedConfig,
  toWidgetPublicConfig,
  toWidgetWidgetConfig,
  validateEmbedHostname,
} from "@/features/widget/server/widget-service";
import { parseJsonArray } from "@/features/widget/domain";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { getWorkspaceEntitlement } from "@/lib/billing/access";
import { getDb } from "@/lib/db/client";

export const getEmbedBootstrap = createServerFn({ method: "GET" })
  .validator(
    z.object({
      publicKey: z.string().trim().min(1).max(120),
      hostname: z.string().trim().max(253).optional(),
      preview: z.boolean().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const db = getDb();
    const widget = await getPublicWidget(db, data.publicKey);
    if (!widget) return { ok: false as const, reason: "not_found" as const };

    if (data.preview) {
      try {
        const ctx = await requireDashboardContext();
        if (ctx.workspace.id !== widget.workspaceId) {
          return { ok: false as const, reason: "forbidden" as const };
        }
      } catch {
        return { ok: false as const, reason: "forbidden" as const };
      }
      const settings = toWidgetWidgetConfig(widget);
      return {
        ok: true as const,
        preview: true,
        workspaceName: widget.workspace.name,
        hostname: data.hostname ?? "localhost",
        config: toWidgetPublicConfig(settings),
      };
    }

    if (!widget.isEnabled) return { ok: false as const, reason: "disabled" as const };

    const entitlement = await getWorkspaceEntitlement(db, widget.workspaceId);
    if (!entitlement.active) return { ok: false as const, reason: "disabled" as const };

    const allowedDomains = parseJsonArray(widget.authorizedDomains);
    if (!data.hostname || !validateEmbedHostname(data.hostname, allowedDomains)) {
      return { ok: false as const, reason: "domain" as const };
    }

    const published = await getPublishedWidgetConfig(db, widget);
    if (!published) return { ok: false as const, reason: "unpublished" as const };

    const settings = settingsFromPublishedConfig(widget, published);
    return {
      ok: true as const,
      preview: false,
      workspaceName: widget.workspace.name,
      hostname: data.hostname.toLowerCase().replace(/\.$/, ""),
      config: toWidgetPublicConfig(settings),
    };
  });
