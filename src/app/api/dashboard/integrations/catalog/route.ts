import { NextResponse } from "next/server";

import { listComposioCatalog } from "@/features/integrations/server/composio-catalog";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { logError } from "@/lib/logging/logger";

export async function GET() {
  await requireDashboardContext();

  try {
    const items = await listComposioCatalog();
    return NextResponse.json(
      { items, total: items.length },
      { headers: { "Cache-Control": "private, max-age=300" } },
    );
  } catch {
    logError("integrations.composio_catalog.fetch_failed");
    return NextResponse.json(
      { error: "The Composio catalog is unavailable. Try again shortly." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
