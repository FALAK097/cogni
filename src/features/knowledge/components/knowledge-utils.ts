import { isProcessingClaimStale } from "@/features/knowledge/processing";
import type {
  KnowledgeDocumentRow,
  KnowledgeTestMatch,
  KnowledgeTestResult,
} from "@/features/knowledge/server-fn";

export type KnowledgeTab = "sources" | "qa" | "test" | "suggestions";
export type SourceMode = "URL" | "SITEMAP" | "FILE" | "TEXT";
export type StatusFilter = "ALL" | "READY" | "PROCESSING" | "FAILED" | "DISABLED";
export type TypeFilter = "ALL" | "URL" | "SITEMAP" | "FILE" | "TEXT";
export type QaStatusFilter = "ALL" | "ENABLED" | "DISABLED";

export const SOURCE_MODES: { value: SourceMode; label: string }[] = [
  { value: "URL", label: "URL" },
  { value: "SITEMAP", label: "Sitemap" },
  { value: "FILE", label: "File" },
  { value: "TEXT", label: "Text" },
];

export const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "READY", label: "Ready" },
  { value: "PROCESSING", label: "Processing" },
  { value: "FAILED", label: "Failed" },
  { value: "DISABLED", label: "Disabled" },
];

export const TYPE_FILTERS: { value: TypeFilter; label: string }[] = [
  { value: "ALL", label: "All types" },
  { value: "URL", label: "URL" },
  { value: "SITEMAP", label: "Sitemap" },
  { value: "FILE", label: "Files" },
  { value: "TEXT", label: "Text" },
];

export const QA_STATUS_FILTERS: { value: QaStatusFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "ENABLED", label: "Enabled" },
  { value: "DISABLED", label: "Disabled" },
];

export function parseKnowledgeTab(value: unknown): KnowledgeTab {
  if (value === "qa" || value === "test" || value === "suggestions") return value;
  return "sources";
}

export function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIndex = result.indexOf(",");
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
});

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export const BULK_MUTATION_BATCH_SIZE = 100;

export function runInBatches<T, R>(
  items: readonly T[],
  batchSize: number,
  worker: (batch: T[]) => Promise<R>,
): Promise<R[]> {
  const batches: T[][] = [];
  for (let index = 0; index < items.length; index += batchSize) {
    batches.push(items.slice(index, index + batchSize));
  }
  return batches.reduce<Promise<R[]>>(
    (chain, batch) =>
      chain.then(async (results) => {
        results.push(await worker(batch));
        return results;
      }),
    Promise.resolve([]),
  );
}

export function formatShortDate(iso: string | null): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return SHORT_DATE_FORMATTER.format(date);
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return DATE_TIME_FORMATTER.format(date);
}

export function sourceStatusLabel(status: string, staleProcessing = false): string {
  if (status === "PROCESSING" && staleProcessing) return "Stalled";
  return status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, " ");
}

export function sourceStatusClass(status: string, staleProcessing = false): string {
  if (status === "PROCESSING" && staleProcessing) {
    return "bg-destructive-muted text-destructive-foreground";
  }
  if (status === "READY") return "bg-success-muted text-success-foreground";
  if (status === "PROCESSING") return "bg-info-muted text-info-foreground";
  if (status === "FAILED") return "bg-destructive-muted text-destructive-foreground";
  return "bg-muted text-muted-foreground";
}

export function sourceTypeLabel(sourceType: string): string {
  if (sourceType === "SITEMAP") return "Sitemap";
  if (sourceType === "TEXT") return "Text";
  if (sourceType === "QA") return "Q&A";
  return sourceType;
}

export function typeMatchesFilter(sourceType: string, filter: TypeFilter): boolean {
  if (filter === "ALL") return true;
  if (filter === "FILE") {
    return sourceType === "PDF" || sourceType === "DOCX" || sourceType === "TXT";
  }
  return sourceType === filter;
}

export function canResyncSource(doc: KnowledgeDocumentRow): boolean {
  if (doc.status === "DISABLED" || doc.sourceType === "TEXT") return false;
  const staleProcessing = doc.status === "PROCESSING" && isProcessingClaimStale(doc.updatedAt);
  if (doc.status === "PROCESSING" && !staleProcessing) return false;
  if (doc.sourceType === "URL" || doc.sourceType === "SITEMAP") return true;
  return doc.status === "READY" || doc.status === "FAILED" || staleProcessing;
}

export function formatMatchScore(match: KnowledgeTestMatch): string {
  if (match.scoreKind === "rerank") return `Rerank ${match.score.toFixed(3)}`;
  if (match.scoreKind === "rrf") return `Score ${match.score.toFixed(4)}`;
  return `Keyword ${Number.isInteger(match.score) ? match.score : match.score.toFixed(1)}`;
}

export function formatMatchLanes(lanes: KnowledgeTestMatch["matchLanes"]): string {
  return lanes
    .map((lane) => {
      if (lane === "vector") return "Vector";
      if (lane === "fts") return "Keyword";
      if (lane === "qa") return "Q&A";
      return "Lexical";
    })
    .join(" + ");
}

export function strategyLabel(strategy: KnowledgeTestResult["strategy"]): string {
  if (strategy === "hybrid") return "Hybrid retrieval";
  if (strategy === "lexical_fallback") return "Keyword fallback";
  return "No retrieval";
}
