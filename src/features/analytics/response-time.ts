import type { MessageJson } from "@/features/conversations/server/conversation-service";

export function collectAiResponseTimeSamplesMs(messages: readonly MessageJson[]): number[] {
  const responseTimes: number[] = [];
  let pendingVisitorMessageAt: number | null = null;

  for (const message of messages) {
    if (message.visibility === "INTERNAL") continue;

    if (message.authorType === "VISITOR") {
      if (pendingVisitorMessageAt === null) {
        const timestamp = new Date(message.createdAt).getTime();
        if (!Number.isNaN(timestamp)) pendingVisitorMessageAt = timestamp;
      }
      continue;
    }

    if (message.authorType !== "AI" && message.authorType !== "TEAM") continue;
    if (pendingVisitorMessageAt === null) continue;

    const responseAt = new Date(message.createdAt).getTime();
    if (
      message.authorType === "AI" &&
      !Number.isNaN(responseAt) &&
      responseAt >= pendingVisitorMessageAt
    ) {
      responseTimes.push(responseAt - pendingVisitorMessageAt);
    }
    pendingVisitorMessageAt = null;
  }

  return responseTimes;
}

export function averageAiResponseTimeMs(responseTimes: readonly number[]): number | null {
  if (responseTimes.length === 0) return null;
  return (
    responseTimes.reduce((total, responseTime) => total + responseTime, 0) / responseTimes.length
  );
}

/**
 * Nearest-rank percentile over a sample array of durations (ms).
 * Returns null when no samples are present.
 */
export function percentileMs(samples: readonly number[], percentile: number): number | null {
  if (samples.length === 0) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  const clamped = Math.max(0, Math.min(100, percentile));
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((clamped / 100) * sorted.length) - 1),
  );
  return sorted[index] ?? null;
}

/**
 * Time between the preceding public visitor message and the first public TEAM reply.
 */
export function collectTeamFirstResponseTimeMs(messages: readonly MessageJson[]): number | null {
  let precedingVisitorAt: number | null = null;
  for (const message of messages) {
    if (message.visibility === "INTERNAL") continue;
    if (message.authorType === "VISITOR") {
      const ts = Date.parse(message.createdAt);
      if (Number.isFinite(ts)) precedingVisitorAt = ts;
      continue;
    }
    if (message.authorType === "TEAM" && precedingVisitorAt !== null) {
      const teamAt = Date.parse(message.createdAt);
      if (Number.isFinite(teamAt) && teamAt >= precedingVisitorAt) {
        return teamAt - precedingVisitorAt;
      }
    }
  }
  return null;
}
