import { NextResponse } from "next/server";
import { z } from "zod";

import { listComposioCatalog } from "@/features/integrations/server/composio-catalog";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { logError } from "@/lib/logging/logger";

const catalogQuerySchema = z.object({
  q: z.string().max(100).default(""),
  category: z.string().max(80).default(""),
  cursor: z.string().max(500).default(""),
});

export async function GET(request: Request) {
  const { workspace } = await requireDashboardContext();
  const params = new URL(request.url).searchParams;
  const query = catalogQuerySchema.safeParse({
    q: params.get("q")?.trim() ?? "",
    category: params.get("category")?.trim() ?? "",
    cursor: params.get("cursor") ?? "",
  });
  if (!query.success) {
    return NextResponse.json(
      { error: "Check the catalog search filters." },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  try {
    const page = await listComposioCatalog({
      workspaceId: workspace.id,
      search: query.data.q,
      category: query.data.category,
      cursor: query.data.cursor,
    });
    return NextResponse.json(page, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    logError("integrations.composio_catalog.fetch_failed");
    return NextResponse.json(
      { error: "The app catalog is unavailable. Try again shortly." },
      { status: 502, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
