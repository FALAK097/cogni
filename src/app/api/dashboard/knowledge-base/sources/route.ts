import { NextResponse } from "next/server";

import { listDocuments } from "@/features/knowledge/queries";
import { toKnowledgeSourceDisplayType } from "@/features/knowledge/source-type";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";

const DEFAULT_KB_ID = "default";

function mapDocumentToSource(document: Awaited<ReturnType<typeof listDocuments>>[number]) {
  return {
    id: document.id,
    knowledgeBaseId: DEFAULT_KB_ID,
    sourceType: toKnowledgeSourceDisplayType(document.sourceType),
    displayName: document.title,
    canonicalUrl: document.sourceUrl,
    previewUrl: document.sourceUrl,
    status: document.status === "READY" ? "ready" : document.status.toLowerCase(),
    lastError: document.status === "FAILED" ? document.errorMessage : null,
    warning: document.status === "READY" ? document.errorMessage : null,
    lastFetchedAt: document.updatedAt.toISOString(),
    chunkCount: document._count.chunks,
    metadata: {
      mimeType: document.mimeType,
      storageKey: document.storageKey,
    },
    createdAt: document.createdAt.toISOString(),
    updatedAt: document.updatedAt.toISOString(),
  };
}

export async function GET(request: Request) {
  const { workspace } = await requireDashboardContext();
  const { searchParams } = new URL(request.url);
  const knowledgeBaseId = searchParams.get("knowledgeBaseId") ?? DEFAULT_KB_ID;

  if (knowledgeBaseId !== DEFAULT_KB_ID) {
    return NextResponse.json({ error: "Knowledge base not found." }, { status: 404 });
  }

  const documents = await listDocuments(workspace.id);

  return NextResponse.json({
    knowledgeBase: {
      id: DEFAULT_KB_ID,
      workspaceId: workspace.id,
      name: "Workspace Knowledge",
      sourceCount: documents.length,
      createdAt: workspace.createdAt,
      updatedAt: documents[0]?.updatedAt.toISOString() ?? workspace.updatedAt,
    },
    sources: documents.map(mapDocumentToSource),
    count: documents.length,
  });
}
