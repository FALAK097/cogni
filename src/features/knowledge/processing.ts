export const SOURCE_PROCESSING_TIMEOUT_MS = 5 * 60 * 1000;

export function isProcessingClaimStale(updatedAt: string, now = Date.now()): boolean {
  const timestamp = Date.parse(updatedAt);
  return !Number.isFinite(timestamp) || now - timestamp >= SOURCE_PROCESSING_TIMEOUT_MS;
}

export function nextProcessingToken(previousUpdatedAt: string, now = Date.now()): number {
  const previous = Date.parse(previousUpdatedAt);
  return Math.max(now, Number.isFinite(previous) ? previous + 1 : now);
}
