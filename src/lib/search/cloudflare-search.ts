export type CloudflareSearchFilterValue =
  | string
  | number
  | boolean
  | {
      $in?: (string | number | boolean)[];
    };

export type CloudflareSearchFilters = Record<string, CloudflareSearchFilterValue>;

export type CloudflareSearchChunk = {
  id: string;
  score: number;
  text: string;
  item?: {
    key?: string;
    metadata?: Record<string, unknown>;
  };
};

/**
 * Cloudflare AI Search was retired in favor of Cloudflare Vectorize + D1 FTS5 hybrid
 * retrieval (Phase 2). These stubs keep existing ingestion callers compiling cleanly
 * without depending on retired AI Search credentials.
 */
export function isCloudflareSearchConfigured() {
  return false;
}

export async function uploadCloudflareSearchDocument(_input: {
  documentId: string;
  workspaceId: string;
  title: string;
  text: string;
  itemKey?: string;
}): Promise<string | null> {
  return null;
}

export async function deleteCloudflareSearchItem(_itemId: string) {
  return false;
}

export async function deleteCloudflareSearchItemsByKey(_itemKey: string) {
  return false;
}

export async function searchCloudflareIndex(_input: {
  query: string;
  limit?: number;
  filters?: CloudflareSearchFilters;
}): Promise<CloudflareSearchChunk[]> {
  return [];
}
