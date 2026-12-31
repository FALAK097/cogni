import { KnowledgeGaps } from "@/features/insights/components/knowledge-gaps";
import { getInsightsData } from "@/features/insights/server-fn";
import { INSIGHTS_QUERY_KEY } from "@/features/insights/utils";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import {
  createColumnHelper,
  FlexRender,
  tableFeatures,
  useTable,
  type ColumnDef,
} from "@tanstack/react-table";
import { toast } from "sonner";

import {
  AlertTriangle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  FileUp,
  Globe,
  Loader2,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  addTextSource,
  addUrlSource,
  bulkDeleteDocumentSources,
  bulkSetDocumentSourcesEnabled,
  deleteDocumentSource,
  deleteQaPair,
  inspectSource,
  listWorkspaceKnowledge,
  renameSource,
  resyncDocumentSource,
  setDocumentSourceEnabled,
  testKnowledgeRetrieval,
  uploadFileSource,
  upsertQaPair,
  type KnowledgeDocumentRow,
  type KnowledgeQaRow,
  type KnowledgeTestMatch,
  type KnowledgeTestResult,
} from "@/features/knowledge/server-fn";
import { isProcessingClaimStale } from "@/features/knowledge/processing";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/knowledge")({
  loader: async () => listWorkspaceKnowledge(),
  component: KnowledgePage,
});

type TabValue = "SOURCES" | "QA" | "TEST" | "SUGGESTIONS";
type SourceMode = "URL" | "SITEMAP" | "FILE" | "TEXT";
type SortValue = "latest" | "title" | "status";
type StatusFilter = "ALL" | "READY" | "PROCESSING" | "FAILED" | "DISABLED";
type TypeFilter = "ALL" | "URL" | "SITEMAP" | "FILE" | "TEXT";

type PendingConfirm =
  | { kind: "source"; id: string; title: string; description: string }
  | { kind: "bulk-sources"; ids: string[]; title: string; description: string }
  | { kind: "qa"; id: string; title: string; description: string };

const SOURCE_MODES: { value: SourceMode; label: string }[] = [
  { value: "URL", label: "URL" },
  { value: "SITEMAP", label: "Sitemap" },
  { value: "FILE", label: "File" },
  { value: "TEXT", label: "Text" },
];

const SORT_OPTIONS: { value: SortValue; label: string }[] = [
  { value: "latest", label: "Last updated" },
  { value: "title", label: "Name" },
  { value: "status", label: "Status" },
];

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "READY", label: "Ready" },
  { value: "PROCESSING", label: "Processing" },
  { value: "FAILED", label: "Failed" },
  { value: "DISABLED", label: "Disabled" },
];

const TYPE_FILTERS: { value: TypeFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "URL", label: "URL" },
  { value: "SITEMAP", label: "Sitemap" },
  { value: "FILE", label: "Files" },
  { value: "TEXT", label: "Text" },
];

const INPUT_CLASS =
  "h-11 min-h-11 w-full rounded-xl bg-muted px-3 text-base text-foreground sm:h-10 sm:min-h-10 sm:text-sm";
const TEXTAREA_CLASS =
  "min-h-24 w-full rounded-xl bg-muted px-3 py-2 text-base text-foreground sm:text-sm";
const LABEL_CLASS = "text-xs font-medium text-muted-foreground";
const TAB_CLASS =
  "min-h-11 shrink-0 rounded-full px-3 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] sm:min-h-8 sm:text-xs";
const MODE_TAB_CLASS =
  "min-h-11 rounded-full px-3 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] sm:min-h-9";

function readFileAsBase64(file: File): Promise<string> {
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

function formatShortDate(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function sourceStatusLabel(status: string, staleProcessing = false): string {
  if (status === "PROCESSING" && staleProcessing) return "Stalled";
  return status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, " ");
}

function sourceStatusClass(status: string, staleProcessing = false): string {
  if (status === "PROCESSING" && staleProcessing) {
    return "bg-destructive-muted text-destructive-foreground";
  }
  if (status === "READY") return "bg-success-muted text-success-foreground";
  if (status === "PROCESSING") return "bg-info-muted text-info-foreground";
  if (status === "FAILED") return "bg-destructive-muted text-destructive-foreground";
  return "bg-muted text-muted-foreground";
}

function sourceTypeLabel(sourceType: string): string {
  if (sourceType === "SITEMAP") return "Sitemap";
  if (sourceType === "TEXT") return "Text";
  if (sourceType === "QA") return "Q&A";
  return sourceType;
}

function typeMatchesFilter(sourceType: string, filter: TypeFilter): boolean {
  if (filter === "ALL") return true;
  if (filter === "FILE")
    return sourceType === "PDF" || sourceType === "DOCX" || sourceType === "TXT";
  return sourceType === filter;
}

function canResyncSource(doc: KnowledgeDocumentRow): boolean {
  if (doc.status === "DISABLED" || doc.sourceType === "TEXT") return false;
  const staleProcessing = doc.status === "PROCESSING" && isProcessingClaimStale(doc.updatedAt);
  if (doc.status === "PROCESSING" && !staleProcessing) return false;
  if (doc.sourceType === "URL" || doc.sourceType === "SITEMAP") return true;
  return doc.status === "READY" || doc.status === "FAILED" || staleProcessing;
}

function formatMatchScore(match: KnowledgeTestMatch): string {
  if (match.scoreKind === "rerank") return `Rerank ${match.score.toFixed(3)}`;
  if (match.scoreKind === "rrf") return `Score ${match.score.toFixed(4)}`;
  return `Keyword ${Number.isInteger(match.score) ? match.score : match.score.toFixed(1)}`;
}

function formatMatchLanes(lanes: KnowledgeTestMatch["matchLanes"]): string {
  const labels = lanes.map((lane) => {
    if (lane === "vector") return "Vector";
    if (lane === "fts") return "Keyword";
    if (lane === "qa") return "Q&A";
    return "Lexical";
  });
  return labels.join(" + ");
}

function strategyLabel(strategy: KnowledgeTestResult["strategy"]): string {
  if (strategy === "hybrid") return "Hybrid retrieval";
  if (strategy === "lexical_fallback") return "Keyword fallback";
  return "No retrieval";
}

function isStatusFilter(value: string): value is StatusFilter {
  return (
    value === "ALL" ||
    value === "READY" ||
    value === "PROCESSING" ||
    value === "FAILED" ||
    value === "DISABLED"
  );
}

function isTypeFilter(value: string): value is TypeFilter {
  return (
    value === "ALL" ||
    value === "URL" ||
    value === "SITEMAP" ||
    value === "FILE" ||
    value === "TEXT"
  );
}

function isSortValue(value: string): value is SortValue {
  return value === "latest" || value === "title" || value === "status";
}

type KnowledgeColumnMeta = {
  cellClassName?: string;
  headerClassName?: string;
};

type SourceTableMeta = {
  canManage: boolean;
  selectedIds: ReadonlySet<string>;
  pageAllSelected: boolean;
  pageCount: number;
  actionBusy: boolean;
  syncingId: string | null;
  togglingSourceId: string | null;
  onToggleSelected: (id: string) => void;
  onTogglePageSelection: () => void;
  onOpenSource: (id: string) => void;
  onResync: (id: string) => void;
  onToggleSource: (doc: KnowledgeDocumentRow) => void;
  onRequestDelete: (doc: KnowledgeDocumentRow) => void;
};

type QaTableMeta = {
  canManage: boolean;
  togglingQaId: string | null;
  onToggle: (item: KnowledgeQaRow, enabled: boolean) => void;
  onEdit: (item: KnowledgeQaRow) => void;
  onRequestDelete: (item: KnowledgeQaRow) => void;
};

const sourceTableFeatures = tableFeatures({
  tableMeta: {} as SourceTableMeta,
  columnMeta: {} as KnowledgeColumnMeta,
});
const qaTableFeatures = tableFeatures({
  tableMeta: {} as QaTableMeta,
  columnMeta: {} as KnowledgeColumnMeta,
});

const sourceHelper = createColumnHelper<typeof sourceTableFeatures, KnowledgeDocumentRow>();
const qaHelper = createColumnHelper<typeof qaTableFeatures, KnowledgeQaRow>();

const sourceSelectColumn = sourceHelper.display({
  id: "select",
  header: ({ table }) => {
    const meta = table.options.meta;
    if (!meta) return null;
    return (
      <Checkbox
        checked={meta.pageAllSelected}
        onCheckedChange={() => meta.onTogglePageSelection()}
        aria-label={
          meta.pageAllSelected
            ? "Clear page selection"
            : meta.pageCount > 1
              ? "Select page"
              : "Select all sources"
        }
        className="size-4"
      />
    );
  },
  cell: ({ row, table }) => {
    const meta = table.options.meta;
    if (!meta) return null;
    return (
      <Checkbox
        checked={meta.selectedIds.has(row.original.id)}
        onCheckedChange={() => meta.onToggleSelected(row.original.id)}
        aria-label={`Select ${row.original.title}`}
        className="size-4"
      />
    );
  },
  meta: { cellClassName: "w-8", headerClassName: "w-8" },
});

const sourceMainColumn = sourceHelper.display({
  id: "source",
  header: "Source",
  cell: ({ row, table }) => {
    const meta = table.options.meta;
    if (!meta) return null;
    const doc = row.original;
    const isUrl = doc.sourceType === "URL" || doc.sourceType === "SITEMAP";
    return (
      <div className="flex min-w-0 items-start gap-2">
        {isUrl ? (
          <Globe className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        ) : (
          <FileText className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        )}
        <div className="min-w-0">
          <button
            type="button"
            className="block max-w-full truncate rounded-lg text-left text-sm font-medium text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            onClick={() => meta.onOpenSource(doc.id)}
          >
            {doc.title}
          </button>
          {doc.sourceUrl && (
            <p className="truncate text-xs text-muted-foreground" title={doc.sourceUrl}>
              {doc.sourceUrl}
            </p>
          )}
          {doc.errorMessage && (
            <p
              className={cn(
                "line-clamp-1 text-xs break-words",
                doc.status === "FAILED" ? "text-destructive-foreground" : "text-muted-foreground",
              )}
            >
              {doc.errorMessage}
            </p>
          )}
        </div>
      </div>
    );
  },
  meta: { cellClassName: "min-w-[220px]", headerClassName: "min-w-[220px]" },
});

const sourceTypeColumn = sourceHelper.display({
  id: "type",
  header: "Type",
  cell: ({ row }) => (
    <span className="text-xs text-muted-foreground">
      {sourceTypeLabel(row.original.sourceType)}
    </span>
  ),
  meta: { cellClassName: "w-20", headerClassName: "w-20" },
});

const sourceStatusColumn = sourceHelper.display({
  id: "status",
  header: "Status",
  cell: ({ row }) => {
    const doc = row.original;
    const staleProcessing = doc.status === "PROCESSING" && isProcessingClaimStale(doc.updatedAt);
    return (
      <span
        className={cn(
          "inline-flex h-6 items-center gap-1 rounded-sm px-2 text-xs font-medium whitespace-nowrap",
          sourceStatusClass(doc.status, staleProcessing),
        )}
      >
        {doc.status === "PROCESSING" && !staleProcessing && (
          <Loader2 className="size-3 animate-spin" aria-hidden="true" />
        )}
        {staleProcessing && <AlertTriangle className="size-3" aria-hidden="true" />}
        {sourceStatusLabel(doc.status, staleProcessing)}
      </span>
    );
  },
  meta: { cellClassName: "w-28", headerClassName: "w-28" },
});

const sourceChunksColumn = sourceHelper.display({
  id: "chunks",
  header: "Chunks",
  cell: ({ row }) => (
    <span className="text-xs text-muted-foreground tabular-nums">{row.original.chunkCount}</span>
  ),
  meta: { cellClassName: "w-16", headerClassName: "w-16" },
});

const sourceUpdatedColumn = sourceHelper.display({
  id: "updated",
  header: "Updated",
  cell: ({ row }) => (
    <span
      className="text-xs whitespace-nowrap text-muted-foreground"
      title={formatDateTime(row.original.updatedAt)}
    >
      {formatShortDate(row.original.updatedAt)}
    </span>
  ),
  meta: { cellClassName: "w-24", headerClassName: "w-24" },
});

const sourceActionsColumn = sourceHelper.display({
  id: "actions",
  header: () => <span className="sr-only">Actions</span>,
  cell: ({ row, table }) => {
    const meta = table.options.meta;
    if (!meta?.canManage) return null;
    const doc = row.original;
    const showResync = canResyncSource(doc);
    const syncing = meta.syncingId === doc.id;
    const toggling = meta.togglingSourceId === doc.id;
    const rowBusy = meta.actionBusy;
    return (
      <div className="flex items-center justify-end gap-1">
        {showResync && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Sync ${doc.title}`}
                  disabled={rowBusy}
                  onClick={() => meta.onResync(doc.id)}
                  className="size-9 rounded-full text-muted-foreground hover:bg-accent hover:text-foreground sm:size-8"
                >
                  <RefreshCw className={cn("size-4", syncing && "animate-spin")} />
                </Button>
              }
            />
            <TooltipContent side="top">
              {doc.status === "FAILED" ? "Retry sync" : "Sync source"}
            </TooltipContent>
          </Tooltip>
        )}
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`${doc.status === "DISABLED" ? "Enable" : "Disable"} ${doc.title}`}
                disabled={rowBusy}
                onClick={() => meta.onToggleSource(doc)}
                className="size-9 rounded-full text-muted-foreground hover:bg-accent hover:text-foreground sm:size-8"
              >
                {toggling ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : doc.status === "DISABLED" ? (
                  <Play className="size-4" />
                ) : (
                  <Pause className="size-4" />
                )}
              </Button>
            }
          />
          <TooltipContent side="top">
            {doc.status === "DISABLED" ? "Enable source" : "Disable source"}
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Delete ${doc.title}`}
                disabled={rowBusy}
                onClick={() => meta.onRequestDelete(doc)}
                className="size-9 rounded-full text-muted-foreground hover:bg-destructive-muted hover:text-destructive-foreground sm:size-8"
              >
                <Trash2 className="size-4" />
              </Button>
            }
          />
          <TooltipContent side="top">Delete source</TooltipContent>
        </Tooltip>
      </div>
    );
  },
  meta: { cellClassName: "w-28", headerClassName: "w-28" },
});

const qaQuestionColumn = qaHelper.display({
  id: "qa",
  header: "Question",
  cell: ({ row }) => {
    const item = row.original;
    return (
      <div className="min-w-0">
        <p
          className={cn(
            "text-sm font-medium break-words",
            item.enabled ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {item.question}
        </p>
        <p
          className={cn(
            "mt-1 line-clamp-2 text-xs break-words whitespace-pre-wrap",
            item.enabled ? "text-muted-foreground" : "text-muted-foreground/70",
          )}
          title={item.answer}
        >
          {item.answer}
        </p>
      </div>
    );
  },
  meta: { cellClassName: "min-w-[240px]", headerClassName: "min-w-[240px]" },
});

const qaCategoryColumn = qaHelper.display({
  id: "category",
  header: "Category",
  cell: ({ row }) => (
    <span className="inline-flex h-6 items-center rounded-sm bg-muted px-2 text-xs font-medium whitespace-nowrap text-muted-foreground">
      {row.original.category}
    </span>
  ),
  meta: { cellClassName: "w-24", headerClassName: "w-24" },
});

const qaEnabledColumn = qaHelper.display({
  id: "enabled",
  header: "Status",
  cell: ({ row, table }) => {
    const meta = table.options.meta;
    if (!meta) return null;
    const item = row.original;
    if (!meta.canManage) {
      return (
        <span
          className={cn(
            "inline-flex h-6 items-center rounded-sm px-2 text-xs font-medium whitespace-nowrap",
            item.enabled
              ? "bg-success-muted text-success-foreground"
              : "bg-muted text-muted-foreground",
          )}
        >
          {item.enabled ? "Enabled" : "Disabled"}
        </span>
      );
    }
    const toggling = meta.togglingQaId === item.id;
    const qaBusy = meta.togglingQaId !== null;
    return (
      <div className="flex items-center gap-2" aria-busy={toggling || undefined}>
        <Switch
          aria-label={`${item.enabled ? "Disable" : "Enable"} Q&A: ${item.question}`}
          checked={item.enabled}
          disabled={qaBusy}
          onCheckedChange={(checked) => meta.onToggle(item, checked)}
        />
        <span className="w-6 text-xs font-medium text-muted-foreground">
          {item.enabled ? "On" : "Off"}
        </span>
        {toggling && (
          <Loader2 className="size-3 animate-spin text-muted-foreground" aria-hidden="true" />
        )}
      </div>
    );
  },
  meta: { cellClassName: "w-28", headerClassName: "w-28" },
});

const qaActionsColumn = qaHelper.display({
  id: "actions",
  header: () => <span className="sr-only">Actions</span>,
  cell: ({ row, table }) => {
    const meta = table.options.meta;
    if (!meta?.canManage) return null;
    const item = row.original;
    const qaBusy = meta.togglingQaId !== null;
    return (
      <div className="flex items-center justify-end gap-1">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Edit Q&A: ${item.question}`}
                disabled={qaBusy}
                onClick={() => meta.onEdit(item)}
                className="size-9 rounded-full text-muted-foreground hover:bg-accent hover:text-foreground sm:size-8"
              >
                <Pencil className="size-4" />
              </Button>
            }
          />
          <TooltipContent side="top">Edit Q&amp;A</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Delete Q&A: ${item.question}`}
                disabled={qaBusy}
                onClick={() => meta.onRequestDelete(item)}
                className="size-9 rounded-full text-muted-foreground hover:bg-destructive-muted hover:text-destructive-foreground sm:size-8"
              >
                <Trash2 className="size-4" />
              </Button>
            }
          />
          <TooltipContent side="top">Delete Q&amp;A</TooltipContent>
        </Tooltip>
      </div>
    );
  },
  meta: { cellClassName: "w-20", headerClassName: "w-20" },
});

function KnowledgePage() {
  const initialData = Route.useLoaderData();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortValue>("latest");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<TabValue>("SOURCES");
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState<"enable" | "disable" | "delete" | "sync" | null>(null);
  const [syncProgress, setSyncProgress] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [sourceMode, setSourceMode] = useState<SourceMode>("URL");
  const [urlInput, setUrlInput] = useState("");
  const [titleInput, setTitleInput] = useState("");
  const [textContent, setTextContent] = useState("");
  const [uploadProgress, setUploadProgress] = useState("");
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [composerError, setComposerError] = useState<string | null>(null);
  const cancelBatch = useRef(false);
  const [busy, setBusy] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [togglingSourceId, setTogglingSourceId] = useState<string | null>(null);
  const [togglingQaId, setTogglingQaId] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [confirmPending, setConfirmPending] = useState(false);

  const [editingQaId, setEditingQaId] = useState<string | null>(null);
  const [qaQuestion, setQaQuestion] = useState("");
  const [qaAnswer, setQaAnswer] = useState("");
  const [qaCategory, setQaCategory] = useState("GENERAL");
  const [qaEnabled, setQaEnabled] = useState(true);
  const [qaSearch, setQaSearch] = useState("");
  const [qaCategoryFilter, setQaCategoryFilter] = useState("ALL");

  const [testQuestion, setTestQuestion] = useState("");
  const [testResult, setTestResult] = useState<KnowledgeTestResult | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  const [testPending, setTestPending] = useState(false);

  const {
    data = initialData,
    isError,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["knowledge", "list", initialData.workspaceId],
    refetchInterval: (query) =>
      query.state.data?.documents.some(
        (doc) => doc.status === "PROCESSING" && !isProcessingClaimStale(doc.updatedAt),
      )
        ? 5000
        : false,
    queryFn: () => listWorkspaceKnowledge(),
    initialData,
  });

  const suggestions = useQuery({
    queryKey: [...INSIGHTS_QUERY_KEY, data.workspaceId, { range: 30 }],
    queryFn: () => getInsightsData({ data: { range: 30 } }),
    enabled: data.canManage && tab === "SUGGESTIONS",
  });

  const selectedSource = data.documents.find((doc) => doc.id === selected);
  const selectedDocs = data.documents.filter((doc) => selectedIds.has(doc.id));
  const syncableDocuments = data.documents.filter(canResyncSource);
  const normalizedSearch = search.trim().toLowerCase();
  const matching = useMemo(
    () =>
      data.documents
        .filter((doc) => {
          if (statusFilter !== "ALL" && doc.status !== statusFilter) return false;
          if (!typeMatchesFilter(doc.sourceType, typeFilter)) return false;
          if (!normalizedSearch) return true;
          return [
            doc.title,
            doc.sourceUrl ?? "",
            doc.status,
            doc.sourceType,
            doc.errorMessage ?? "",
          ]
            .join(" ")
            .toLowerCase()
            .includes(normalizedSearch);
        })
        .sort((a, b) => {
          if (sort === "title") return a.title.localeCompare(b.title);
          if (sort === "status") {
            return a.status.localeCompare(b.status) || b.updatedAt.localeCompare(a.updatedAt);
          }
          return b.updatedAt.localeCompare(a.updatedAt);
        }),
    [data.documents, statusFilter, typeFilter, normalizedSearch, sort],
  );
  const pageCount = Math.max(1, Math.ceil(matching.length / 20));
  const currentPage = Math.min(page, pageCount - 1);
  const pageDocs = useMemo(
    () => matching.slice(currentPage * 20, (currentPage + 1) * 20),
    [matching, currentPage],
  );
  const pageAllSelected = pageDocs.length > 0 && pageDocs.every((doc) => selectedIds.has(doc.id));
  const activeFilterCount =
    (statusFilter !== "ALL" ? 1 : 0) + (typeFilter !== "ALL" ? 1 : 0) + (sort !== "latest" ? 1 : 0);
  const statusCounts = data.documents.reduce<Record<string, number>>((counts, doc) => {
    counts[doc.status] = (counts[doc.status] ?? 0) + 1;
    return counts;
  }, {});
  const sourceStatusOptions = STATUS_FILTERS.map((option) => ({
    value: option.value,
    label: `${option.label} ${
      option.value === "ALL" ? data.documents.length : (statusCounts[option.value] ?? 0)
    }`,
  }));

  const qaCategories = useMemo(
    () => [...new Set(data.qaPairs.map((item) => item.category))].sort(),
    [data.qaPairs],
  );
  const effectiveQaCategory =
    qaCategoryFilter === "ALL" || qaCategories.includes(qaCategoryFilter)
      ? qaCategoryFilter
      : "ALL";
  const qaCategoryOptions = [
    { value: "ALL", label: "All categories" },
    ...qaCategories.map((category) => ({ value: category, label: category })),
  ];
  const normalizedQaSearch = qaSearch.trim().toLowerCase();
  const filteredQa = useMemo(
    () =>
      data.qaPairs.filter((item) => {
        if (effectiveQaCategory !== "ALL" && item.category !== effectiveQaCategory) return false;
        if (!normalizedQaSearch) return true;
        return [item.question, item.answer, item.category]
          .join(" ")
          .toLowerCase()
          .includes(normalizedQaSearch);
      }),
    [data.qaPairs, effectiveQaCategory, normalizedQaSearch],
  );

  const actionBusy = syncingId !== null || togglingSourceId !== null || bulkBusy !== null;
  const sourceColumns = useMemo<
    ColumnDef<typeof sourceTableFeatures, KnowledgeDocumentRow>[]
  >(() => {
    const columns: ColumnDef<typeof sourceTableFeatures, KnowledgeDocumentRow>[] = [];
    if (data.canManage && selectionMode) columns.push(sourceSelectColumn);
    columns.push(
      sourceMainColumn,
      sourceTypeColumn,
      sourceStatusColumn,
      sourceChunksColumn,
      sourceUpdatedColumn,
    );
    if (data.canManage) columns.push(sourceActionsColumn);
    return columns;
  }, [data.canManage, selectionMode]);
  const qaColumns = useMemo<ColumnDef<typeof qaTableFeatures, KnowledgeQaRow>[]>(() => {
    const columns: ColumnDef<typeof qaTableFeatures, KnowledgeQaRow>[] = [
      qaQuestionColumn,
      qaCategoryColumn,
      qaEnabledColumn,
    ];
    if (data.canManage) columns.push(qaActionsColumn);
    return columns;
  }, [data.canManage]);
  const sourceMeta: SourceTableMeta = {
    canManage: data.canManage,
    selectedIds,
    pageAllSelected,
    pageCount,
    actionBusy,
    syncingId,
    togglingSourceId,
    onToggleSelected: (id) => toggleSelected(id),
    onTogglePageSelection: togglePageSelection,
    onOpenSource: (id) => setSelected(id),
    onResync: (id) => void handleResync(id),
    onToggleSource: (doc) => void handleToggleSource(doc),
    onRequestDelete: (doc) =>
      setPendingConfirm({
        kind: "source",
        id: doc.id,
        title: "Remove this source?",
        description: "Spark will stop using this source for answers.",
      }),
  };
  const sourceTable = useTable({
    features: sourceTableFeatures,
    columns: sourceColumns,
    data: pageDocs,
    meta: sourceMeta,
  });
  const qaMeta: QaTableMeta = {
    canManage: data.canManage,
    togglingQaId,
    onToggle: (item, enabled) => void handleToggleQa(item, enabled),
    onEdit: (item) => startEditQa(item),
    onRequestDelete: (item) =>
      setPendingConfirm({
        kind: "qa",
        id: item.id,
        title: "Delete this Q&A pair?",
        description: "This question and answer will be removed from the knowledge base.",
      }),
  };
  const qaTable = useTable({
    features: qaTableFeatures,
    columns: qaColumns,
    data: filteredQa,
    meta: qaMeta,
  });
  const tabItems: { value: TabValue; label: string; count?: number }[] = [
    { value: "SOURCES", label: "Sources", count: data.totals.sources },
    { value: "QA", label: "Q&A", count: data.totals.qaPairs },
    { value: "TEST", label: "Test" },
    ...(data.canManage
      ? [
          {
            value: "SUGGESTIONS" as const,
            label: "Suggestions",
            ...(suggestions.data ? { count: suggestions.data.knowledgeGaps.counts.open } : {}),
          },
        ]
      : []),
  ];

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["knowledge", "list"] });
  }

  function selectTab(next: TabValue) {
    setTab(next);
    setComposerOpen(false);
    setComposerError(null);
    setUploadErrors([]);
    if (next !== "SOURCES") {
      setSelectionMode(false);
      setSelectedIds(new Set());
    }
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % tabItems.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabItems.length) % tabItems.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = tabItems.length - 1;
    if (nextIndex === null) return;
    const next = tabItems[nextIndex];
    if (!next) return;
    event.preventDefault();
    selectTab(next.value);
    const tabs =
      event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    tabs?.[nextIndex]?.focus();
  }

  function resetQaForm() {
    setEditingQaId(null);
    setQaQuestion("");
    setQaAnswer("");
    setQaCategory("GENERAL");
    setQaEnabled(true);
    setComposerError(null);
  }

  function openSourceComposer(mode?: SourceMode) {
    setComposerError(null);
    setUploadErrors([]);
    if (mode) setSourceMode(mode);
    setComposerOpen(true);
  }

  function openComposer() {
    setComposerError(null);
    setUploadErrors([]);
    if (tab === "QA") {
      resetQaForm();
    } else if (tab === "SOURCES") {
      setSourceMode("URL");
    }
    setComposerOpen(true);
  }

  function startEditQa(item: KnowledgeQaRow) {
    setTab("QA");
    setEditingQaId(item.id);
    setQaQuestion(item.question);
    setQaAnswer(item.answer);
    setQaCategory(item.category);
    setQaEnabled(item.enabled);
    setComposerError(null);
    setComposerOpen(true);
  }

  function updateSourceSearch(value: string) {
    setSearch(value);
    setPage(0);
    setSelectedIds(new Set());
  }

  function resetSourceFilters() {
    setStatusFilter("ALL");
    setTypeFilter("ALL");
    setSort("latest");
    setPage(0);
    setSelectedIds(new Set());
  }

  function clearAllSourceFilters() {
    setSearch("");
    resetSourceFilters();
  }

  function toggleSelectionMode() {
    if (selectionMode) {
      setSelectionMode(false);
      setSelectedIds(new Set());
    } else {
      setSelectionMode(true);
    }
  }

  function toggleSelected(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function togglePageSelection() {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (pageAllSelected) {
        for (const doc of pageDocs) next.delete(doc.id);
      } else {
        for (const doc of pageDocs) next.add(doc.id);
      }
      return next;
    });
  }

  async function handleAddSourceSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setComposerError(null);
    const trimmedTitle = titleInput.trim();
    const trimmedUrl = urlInput.trim();
    if (sourceMode === "URL" || sourceMode === "SITEMAP") {
      if (!trimmedUrl) {
        const message = sourceMode === "SITEMAP" ? "Enter a sitemap URL." : "Enter a page URL.";
        setComposerError(message);
        toast.error(message);
        return;
      }
    } else if (sourceMode === "TEXT") {
      if (!trimmedTitle) {
        setComposerError("Enter a title.");
        toast.error("Enter a title.");
        return;
      }
      if (trimmedTitle.length < 2) {
        setComposerError("Title must be at least 2 characters.");
        toast.error("Title must be at least 2 characters.");
        return;
      }
      if (textContent.trim().length < 10) {
        setComposerError("Add at least 10 characters of content.");
        toast.error("Add at least 10 characters of content.");
        return;
      }
    }
    setBusy(true);
    try {
      if (sourceMode === "URL" || sourceMode === "SITEMAP") {
        const result = await addUrlSource({
          data: {
            url: trimmedUrl,
            title: trimmedTitle || undefined,
            mode: sourceMode,
          },
        });
        setUrlInput("");
        setTitleInput("");
        toast.success(result.refreshed ? "Source refreshed." : "Source indexed.");
        if (result.warning) toast.warning(result.warning);
      } else if (sourceMode === "TEXT") {
        await addTextSource({
          data: {
            title: trimmedTitle,
            content: textContent.trim(),
          },
        });
        setTitleInput("");
        setTextContent("");
        toast.success("Note indexed.");
      }
      setComposerOpen(false);
      setComposerError(null);
      await refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not add source.";
      setComposerError(message);
      await refresh();
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function handleFileUpload(list: FileList | null) {
    if (!list?.length || busy) return;
    const files = Array.from(list);
    cancelBatch.current = false;
    setBusy(true);
    setComposerError(null);
    setUploadErrors([]);
    let indexed = 0;
    const errors: string[] = [];
    try {
      for (const [index, file] of files.entries()) {
        if (cancelBatch.current) break;
        setUploadProgress(`Indexing ${index + 1} of ${files.length} · ${file.name}`);
        try {
          if (!file.size || file.size > 5 * 1024 * 1024) {
            throw new Error("Choose a nonempty file up to 5 MB.");
          }
          const name = file.name.toLowerCase();
          const mimeType = name.endsWith(".pdf")
            ? "application/pdf"
            : name.endsWith(".docx")
              ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              : name.endsWith(".txt") || name.endsWith(".md")
                ? "text/plain"
                : null;
          if (!mimeType) throw new Error("Unsupported file type.");
          const base64 = await readFileAsBase64(file);
          const result = await uploadFileSource({
            data: { fileName: file.name, mimeType, base64 },
          });
          indexed++;
          if (result.warning) toast.warning(`${file.name}: ${result.warning}`);
        } catch (error) {
          const message = error instanceof Error ? error.message : "Upload failed.";
          const line = `${file.name}: ${message}`;
          errors.push(line);
          toast.error(line);
        }
      }
      if (errors.length) setUploadErrors(errors);
      await refresh();
      if (indexed) {
        toast.success(
          `Indexed ${indexed} of ${files.length} ${files.length === 1 ? "file" : "files"}.`,
        );
      }
      if (indexed === files.length) setComposerOpen(false);
    } finally {
      setBusy(false);
      setUploadProgress("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleResync(documentId: string) {
    if (syncingId !== null || bulkBusy !== null || togglingSourceId !== null) return;
    setSyncingId(documentId);
    try {
      const res = await resyncDocumentSource({ data: { documentId } });
      await refresh();
      if (res.warning) toast.warning(res.warning);
      else toast.success("Source updated.");
    } catch (error) {
      await refresh();
      toast.error(error instanceof Error ? error.message : "Sync failed.");
    } finally {
      setSyncingId(null);
    }
  }

  async function handleSyncMany(docs: KnowledgeDocumentRow[]) {
    if (bulkBusy || syncingId !== null || togglingSourceId !== null) return;
    const targets = docs.filter(canResyncSource);
    if (targets.length === 0) {
      toast.error("No syncable sources available.");
      return;
    }
    setBulkBusy("sync");
    let updated = 0;
    let failed = 0;
    let lastError = "Sync failed.";
    try {
      for (const [index, doc] of targets.entries()) {
        setSyncingId(doc.id);
        setSyncProgress(`Syncing ${index + 1} of ${targets.length}`);
        try {
          const res = await resyncDocumentSource({ data: { documentId: doc.id } });
          updated += 1;
          if (res.warning) toast.warning(`${doc.title}: ${res.warning}`);
        } catch (error) {
          failed += 1;
          lastError = error instanceof Error ? error.message : "Sync failed.";
        }
      }
      await refresh();
      if (failed === 0) {
        toast.success(targets.length === 1 ? "Source updated." : `Synced ${updated} sources.`);
      } else if (updated > 0) {
        toast.error(`Synced ${updated} of ${targets.length}. ${lastError}`);
      } else {
        toast.error(lastError);
      }
    } finally {
      setSyncingId(null);
      setSyncProgress(null);
      setBulkBusy(null);
    }
  }

  async function handleDeleteSource(documentId: string) {
    try {
      await deleteDocumentSource({ data: { documentId } });
      await refresh();
      toast.success("Source removed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove source.");
    }
  }

  async function handleBulkDelete(documentIds: string[]) {
    setBulkBusy("delete");
    try {
      const result = await bulkDeleteDocumentSources({ data: { documentIds } });
      await refresh();
      setSelectedIds(new Set());
      setSelectionMode(false);
      if (result.removed > 0) {
        toast.success(
          result.removed === 1 ? "Source removed." : `Removed ${result.removed} sources.`,
        );
      } else {
        toast.error("Could not remove selected sources.");
      }
    } catch (error) {
      await refresh();
      toast.error(error instanceof Error ? error.message : "Could not remove sources.");
    } finally {
      setBulkBusy(null);
    }
  }

  async function handleBulkSetEnabled(enabled: boolean) {
    if (bulkBusy || selectedDocs.length === 0) return;
    const ids = selectedDocs.map((doc) => doc.id);
    setBulkBusy(enabled ? "enable" : "disable");
    try {
      const result = await bulkSetDocumentSourcesEnabled({
        data: { documentIds: ids, enabled },
      });
      await refresh();
      if (result.updated > 0) {
        const verb = enabled ? "Enabled" : "Disabled";
        toast.success(`${verb} ${result.updated} ${result.updated === 1 ? "source" : "sources"}.`);
      }
      if (result.skipped > 0) {
        toast.warning(
          `${result.skipped} ${result.skipped === 1 ? "source was" : "sources were"} skipped.`,
        );
      }
      if (result.updated === 0 && result.skipped === 0) {
        toast.error("Could not update selected sources.");
      }
      setSelectedIds(new Set());
    } catch (error) {
      await refresh();
      toast.error(error instanceof Error ? error.message : "Could not update sources.");
    } finally {
      setBulkBusy(null);
    }
  }

  async function handleToggleSource(doc: KnowledgeDocumentRow) {
    if (togglingSourceId !== null || syncingId !== null || bulkBusy !== null) return;
    const enabling = doc.status === "DISABLED";
    setTogglingSourceId(doc.id);
    try {
      const updated = await setDocumentSourceEnabled({
        data: { documentId: doc.id, enabled: enabling },
      });
      await refresh();
      if (enabling) {
        if (updated.status === "FAILED") {
          toast.warning("Source enabled, but it still needs indexing. Retry sync.");
        } else {
          toast.success("Source enabled.");
        }
      } else {
        toast.success("Source disabled.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update source.");
    } finally {
      setTogglingSourceId(null);
    }
  }

  async function handleSaveQa(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setComposerError(null);
    const question = qaQuestion.trim();
    const answer = qaAnswer.trim();
    const rawCategory = qaCategory.trim();
    if (!question) {
      setComposerError("Enter a question.");
      toast.error("Enter a question.");
      return;
    }
    if (question.length < 3) {
      setComposerError("Question must be at least 3 characters.");
      toast.error("Question must be at least 3 characters.");
      return;
    }
    if (!answer) {
      setComposerError("Enter an answer.");
      toast.error("Enter an answer.");
      return;
    }
    if (answer.length < 3) {
      setComposerError("Answer must be at least 3 characters.");
      toast.error("Answer must be at least 3 characters.");
      return;
    }
    if (rawCategory && rawCategory.length < 2) {
      setComposerError("Category must be at least 2 characters.");
      toast.error("Category must be at least 2 characters.");
      return;
    }
    const category = rawCategory ? rawCategory.toUpperCase() : "GENERAL";
    const duplicate = data.qaPairs.some(
      (item) =>
        item.id !== editingQaId && item.question.trim().toLowerCase() === question.toLowerCase(),
    );
    if (duplicate) {
      setComposerError("This question already exists.");
      toast.error("This question already exists.");
      return;
    }
    setBusy(true);
    try {
      await upsertQaPair({
        data: {
          id: editingQaId ?? undefined,
          question,
          answer,
          category,
          enabled: qaEnabled,
        },
      });
      const wasEditing = editingQaId !== null;
      resetQaForm();
      setComposerOpen(false);
      await refresh();
      toast.success(wasEditing ? "Q&A updated." : "Q&A saved.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save Q&A.";
      setComposerError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleQa(item: KnowledgeQaRow, enabled: boolean) {
    if (togglingQaId !== null) return;
    setTogglingQaId(item.id);
    try {
      await upsertQaPair({
        data: {
          id: item.id,
          question: item.question,
          answer: item.answer,
          category: item.category,
          enabled,
        },
      });
      await refresh();
      toast.success(enabled ? "Q&A enabled." : "Q&A disabled.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update Q&A.");
    } finally {
      setTogglingQaId(null);
    }
  }

  async function handleDeleteQa(id: string) {
    try {
      await deleteQaPair({ data: { id } });
      await refresh();
      toast.success("Q&A deleted.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete Q&A.");
    }
  }

  async function handleTestSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = testQuestion.trim();
    if (question.length < 2) {
      setTestError("Enter a question.");
      return;
    }
    if (testPending) return;
    setTestPending(true);
    setTestError(null);
    try {
      const result = await testKnowledgeRetrieval({ data: { query: question, limit: 6 } });
      setTestResult(result);
    } catch (error) {
      setTestResult(null);
      setTestError(error instanceof Error ? error.message : "Could not test retrieval.");
    } finally {
      setTestPending(false);
    }
  }

  return (
    <div className="w-full px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="font-display text-page-title text-foreground">Knowledge Base</h1>
          {!data.canManage && (
            <span className="inline-flex h-6 items-center rounded-sm bg-muted px-2 text-xs font-medium text-muted-foreground">
              Read only
            </span>
          )}
          {isFetching && (
            <Loader2
              className="size-4 animate-spin text-muted-foreground"
              aria-label="Refreshing knowledge"
            />
          )}
        </div>
        {data.canManage && (tab === "SOURCES" || tab === "QA") && (
          <Button
            type="button"
            size="sm"
            className="min-h-11 gap-2 rounded-full px-4 text-sm sm:min-h-9 sm:text-xs"
            onClick={openComposer}
          >
            <Plus className="size-4" />
            {tab === "SOURCES" ? "Add source" : "Add Q&A"}
          </Button>
        )}
      </div>

      <div className="-mx-1 mt-4 flex items-center overflow-x-auto px-1">
        <div
          role="tablist"
          aria-label="Knowledge views"
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted p-1"
        >
          {tabItems.map((item, index) => {
            const active = tab === item.value;
            return (
              <Button
                key={item.value}
                type="button"
                variant="ghost"
                role="tab"
                id={`knowledge-tab-${item.value.toLowerCase()}`}
                aria-controls="knowledge-tabpanel"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                onClick={() => selectTab(item.value)}
                className={cn(
                  TAB_CLASS,
                  active
                    ? "bg-background text-foreground hover:bg-background"
                    : "text-muted-foreground hover:bg-transparent hover:text-foreground",
                )}
              >
                {item.label}
                {item.count !== undefined ? ` (${item.count})` : ""}
              </Button>
            );
          })}
        </div>
      </div>

      {isError && (
        <div
          role="alert"
          className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-destructive-muted px-3 py-2 text-xs text-destructive-foreground"
        >
          <span>Could not refresh knowledge.</span>
          <Button
            type="button"
            variant="ghost"
            onClick={() => void refetch()}
            className="min-h-11 rounded-full px-3 text-xs text-destructive-foreground hover:bg-destructive/15 sm:min-h-8"
          >
            Retry
          </Button>
        </div>
      )}

      <div
        id="knowledge-tabpanel"
        role="tabpanel"
        aria-labelledby={`knowledge-tab-${tab.toLowerCase()}`}
      >
        {tab === "SOURCES" && (
          <section className="mt-4 space-y-3" aria-label="Sources">
            {data.documents.length > 0 && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex min-h-11 min-w-48 flex-1 basis-52 items-center gap-2 rounded-xl bg-muted px-3 transition-[box-shadow] duration-150 ease-out focus-within:ring-2 focus-within:ring-ring sm:min-h-10">
                    <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <Input
                      type="search"
                      className="h-auto min-h-11 min-w-0 flex-1 border-0 bg-transparent p-0 text-base shadow-none focus-visible:ring-0 [&::-webkit-search-cancel-button]:hidden sm:min-h-10 sm:text-sm"
                      aria-label="Search sources"
                      placeholder="Search sources"
                      value={search}
                      onChange={(event) => updateSourceSearch(event.target.value)}
                    />
                    {search && (
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <button
                              type="button"
                              aria-label="Clear search"
                              onClick={() => updateSourceSearch("")}
                              className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-[background-color,color] duration-150 ease-out hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:size-8"
                            >
                              <X className="size-4" />
                            </button>
                          }
                        />
                        <TooltipContent side="bottom">Clear search</TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                  <Select
                    value={statusFilter}
                    items={sourceStatusOptions}
                    onValueChange={(next) => {
                      if (typeof next === "string" && isStatusFilter(next)) {
                        setStatusFilter(next);
                        setPage(0);
                        setSelectedIds(new Set());
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Filter sources by status"
                      className="h-11 w-auto min-w-28 flex-1 rounded-xl border-0 bg-muted px-3 text-base shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-11 sm:h-10 sm:w-32 sm:flex-none sm:text-xs sm:data-[size=default]:h-10"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {sourceStatusOptions.map((option) => (
                        <SelectItem
                          key={option.value}
                          value={option.value}
                          className="min-h-11 sm:min-h-9"
                        >
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={typeFilter}
                    items={TYPE_FILTERS}
                    onValueChange={(next) => {
                      if (typeof next === "string" && isTypeFilter(next)) {
                        setTypeFilter(next);
                        setPage(0);
                        setSelectedIds(new Set());
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Filter sources by type"
                      className="h-11 w-auto min-w-24 flex-1 rounded-xl border-0 bg-muted px-3 text-base shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-11 sm:h-10 sm:w-28 sm:flex-none sm:text-xs sm:data-[size=default]:h-10"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TYPE_FILTERS.map((option) => (
                        <SelectItem
                          key={option.value}
                          value={option.value}
                          className="min-h-11 sm:min-h-9"
                        >
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={sort}
                    items={SORT_OPTIONS}
                    onValueChange={(next) => {
                      if (typeof next === "string" && isSortValue(next)) {
                        setSort(next);
                        setPage(0);
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Sort sources"
                      className="h-11 w-auto min-w-32 flex-1 rounded-xl border-0 bg-muted px-3 text-base shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-11 sm:h-10 sm:w-36 sm:flex-none sm:text-xs sm:data-[size=default]:h-10"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SORT_OPTIONS.map((option) => (
                        <SelectItem
                          key={option.value}
                          value={option.value}
                          className="min-h-11 sm:min-h-9"
                        >
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {activeFilterCount > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={resetSourceFilters}
                      className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-9"
                    >
                      Reset
                    </Button>
                  )}
                  {data.canManage && (
                    <>
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              aria-label="Sync all sources"
                              disabled={syncableDocuments.length === 0 || actionBusy}
                              onClick={() => void handleSyncMany(data.documents)}
                              className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-9"
                            >
                              {bulkBusy === "sync" ? (
                                <Loader2 className="size-4 animate-spin" />
                              ) : (
                                <RefreshCw className="size-4" />
                              )}
                              <span className="hidden sm:inline">Sync all</span>
                            </Button>
                          }
                        />
                        <TooltipContent side="bottom">Sync all sources</TooltipContent>
                      </Tooltip>
                      <Button
                        type="button"
                        variant={selectionMode ? "secondary" : "ghost"}
                        aria-pressed={selectionMode}
                        disabled={bulkBusy !== null}
                        onClick={toggleSelectionMode}
                        className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-9"
                      >
                        {selectionMode ? "Done" : "Select"}
                      </Button>
                    </>
                  )}
                </div>

                {syncProgress && (
                  <output
                    aria-live="polite"
                    className="flex items-center gap-2 text-xs text-muted-foreground"
                  >
                    <Loader2 className="size-4 animate-spin" />
                    {syncProgress}
                  </output>
                )}

                {data.canManage && selectionMode && (
                  <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-surface-subtle px-3 py-2">
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={pageDocs.length === 0}
                      onClick={togglePageSelection}
                      className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8"
                    >
                      {pageAllSelected
                        ? "Clear page"
                        : pageCount > 1
                          ? "Select page"
                          : "Select all"}
                    </Button>
                    <span
                      aria-live="polite"
                      className="text-xs font-medium text-muted-foreground tabular-nums"
                    >
                      {selectedDocs.length} selected
                    </span>
                    <div className="ml-auto flex flex-wrap items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={
                          selectedDocs.length === 0 ||
                          actionBusy ||
                          !selectedDocs.some(canResyncSource)
                        }
                        onClick={() => void handleSyncMany(selectedDocs)}
                        className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8"
                      >
                        Sync
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={selectedDocs.length === 0 || actionBusy}
                        onClick={() => void handleBulkSetEnabled(true)}
                        className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8"
                      >
                        Enable
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={selectedDocs.length === 0 || actionBusy}
                        onClick={() => void handleBulkSetEnabled(false)}
                        className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8"
                      >
                        Disable
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={selectedDocs.length === 0 || actionBusy}
                        onClick={() =>
                          setPendingConfirm({
                            kind: "bulk-sources",
                            ids: selectedDocs.map((doc) => doc.id),
                            title: "Remove selected sources?",
                            description: `Spark will stop using ${selectedDocs.length} selected ${
                              selectedDocs.length === 1 ? "source" : "sources"
                            } for answers.`,
                          })
                        }
                        className="min-h-11 rounded-full px-3 text-xs font-medium text-destructive-foreground hover:bg-destructive-muted sm:min-h-8"
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}

            {data.documents.length === 0 ? (
              <EmptyState
                mode="pane"
                icon={BookOpen}
                title="No sources indexed."
                titleAs="h2"
                className="min-h-48 rounded-2xl bg-surface-subtle"
              >
                <Button
                  disabled={!data.canManage}
                  type="button"
                  onClick={() => openSourceComposer("URL")}
                  className="min-h-11 gap-2 rounded-full px-4 text-sm sm:min-h-9"
                >
                  <Plus className="size-4" />
                  Add source
                </Button>
              </EmptyState>
            ) : matching.length === 0 ? (
              <EmptyState
                mode="inline"
                icon={Search}
                title="No matching sources."
                titleAs="h2"
                className="min-h-32 rounded-2xl bg-surface-subtle"
              >
                <Button
                  type="button"
                  variant="secondary"
                  onClick={clearAllSourceFilters}
                  className="min-h-11 rounded-full px-4 text-sm sm:min-h-9"
                >
                  Clear filters
                </Button>
              </EmptyState>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table
                    className={cn(
                      "w-full text-left text-sm",
                      data.canManage ? "min-w-[680px]" : "min-w-[520px]",
                    )}
                  >
                    <thead>
                      {sourceTable.getHeaderGroups().map((group) => (
                        <tr key={group.id} className="text-xs text-muted-foreground">
                          {group.headers.map((header) => (
                            <th
                              key={header.id}
                              scope="col"
                              className={cn(
                                "px-3 py-2 text-left font-medium",
                                header.column.columnDef.meta?.headerClassName,
                              )}
                            >
                              {header.isPlaceholder ? null : <FlexRender header={header} />}
                            </th>
                          ))}
                        </tr>
                      ))}
                    </thead>
                    <tbody>
                      {sourceTable.getRowModel().rows.map((row) => {
                        const doc = row.original;
                        const rowBusy =
                          syncingId === doc.id || togglingSourceId === doc.id || bulkBusy !== null;
                        return (
                          <tr
                            key={row.id}
                            aria-busy={rowBusy || undefined}
                            className="transition-[background-color] duration-150 ease-out hover:bg-hover-subtle"
                          >
                            {row.getAllCells().map((cell) => (
                              <td
                                key={cell.id}
                                className={cn(
                                  "px-3 py-2 align-middle",
                                  cell.column.columnDef.meta?.cellClassName,
                                )}
                              >
                                <FlexRender cell={cell} />
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {pageCount > 1 && (
                  <div className="flex items-center justify-between gap-2 pt-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={!currentPage}
                      onClick={() => setPage(currentPage - 1)}
                      className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8"
                    >
                      <ChevronLeft className="size-4" />
                      Previous
                    </Button>
                    <span className="text-xs font-medium text-muted-foreground tabular-nums">
                      Page {currentPage + 1} of {pageCount}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={currentPage + 1 === pageCount}
                      onClick={() => setPage(currentPage + 1)}
                      className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8"
                    >
                      Next
                      <ChevronRight className="size-4" />
                    </Button>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {tab === "QA" && (
          <section className="mt-4 space-y-3" aria-label="Q&A">
            {data.qaPairs.length > 0 && (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl bg-muted px-3 transition-[box-shadow] duration-150 ease-out focus-within:ring-2 focus-within:ring-ring sm:min-h-10">
                  <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <Input
                    type="search"
                    className="h-auto min-h-11 min-w-0 flex-1 border-0 bg-transparent p-0 text-base shadow-none focus-visible:ring-0 [&::-webkit-search-cancel-button]:hidden sm:min-h-10 sm:text-sm"
                    aria-label="Search Q&A"
                    placeholder="Search Q&A"
                    value={qaSearch}
                    onChange={(event) => setQaSearch(event.target.value)}
                  />
                  {qaSearch && (
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <button
                            type="button"
                            aria-label="Clear Q&A search"
                            onClick={() => setQaSearch("")}
                            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-[background-color,color] duration-150 ease-out hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:size-8"
                          >
                            <X className="size-4" />
                          </button>
                        }
                      />
                      <TooltipContent side="bottom">Clear search</TooltipContent>
                    </Tooltip>
                  )}
                </div>
                {qaCategories.length > 1 && (
                  <Select
                    value={effectiveQaCategory}
                    items={qaCategoryOptions}
                    onValueChange={(next) => {
                      if (typeof next === "string") setQaCategoryFilter(next);
                    }}
                  >
                    <SelectTrigger
                      aria-label="Filter Q&A category"
                      className="h-11 w-full min-w-0 rounded-xl border-0 bg-muted px-3 text-base shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-11 sm:h-10 sm:w-44 sm:text-xs sm:data-[size=default]:h-10"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {qaCategoryOptions.map((option) => (
                        <SelectItem
                          key={option.value}
                          value={option.value}
                          className="min-h-11 sm:min-h-9"
                        >
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}
            {data.qaPairs.length === 0 ? (
              <EmptyState
                mode="pane"
                icon={BookOpen}
                title="No Q&A pairs yet."
                titleAs="h2"
                className="min-h-48 rounded-2xl bg-surface-subtle"
              >
                <Button
                  disabled={!data.canManage}
                  type="button"
                  onClick={() => {
                    if (tab === "QA") resetQaForm();
                    setComposerOpen(true);
                  }}
                  className="min-h-11 gap-2 rounded-full px-4 text-sm sm:min-h-9"
                >
                  <Plus className="size-4" />
                  Add Q&amp;A
                </Button>
              </EmptyState>
            ) : filteredQa.length === 0 ? (
              <EmptyState
                mode="inline"
                icon={Search}
                title="No matching Q&A."
                titleAs="h2"
                className="min-h-32 rounded-2xl bg-surface-subtle"
              >
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setQaSearch("");
                    setQaCategoryFilter("ALL");
                  }}
                  className="min-h-11 rounded-full px-4 text-sm sm:min-h-9"
                >
                  Clear filters
                </Button>
              </EmptyState>
            ) : (
              <div className="overflow-x-auto">
                <table
                  className={cn(
                    "w-full text-left text-sm",
                    data.canManage ? "min-w-[560px]" : "min-w-[440px]",
                  )}
                >
                  <thead>
                    {qaTable.getHeaderGroups().map((group) => (
                      <tr key={group.id} className="text-xs text-muted-foreground">
                        {group.headers.map((header) => (
                          <th
                            key={header.id}
                            scope="col"
                            className={cn(
                              "px-3 py-2 text-left font-medium",
                              header.column.columnDef.meta?.headerClassName,
                            )}
                          >
                            {header.isPlaceholder ? null : <FlexRender header={header} />}
                          </th>
                        ))}
                      </tr>
                    ))}
                  </thead>
                  <tbody>
                    {qaTable.getRowModel().rows.map((row) => (
                      <tr
                        key={row.id}
                        aria-busy={togglingQaId === row.original.id || undefined}
                        className="transition-[background-color] duration-150 ease-out hover:bg-hover-subtle"
                      >
                        {row.getAllCells().map((cell) => (
                          <td
                            key={cell.id}
                            className={cn(
                              "px-3 py-2 align-middle",
                              cell.column.columnDef.meta?.cellClassName,
                            )}
                          >
                            <FlexRender cell={cell} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {tab === "TEST" && (
          <section className="mt-4 space-y-4" aria-label="Test retrieval">
            <form
              onSubmit={(event) => void handleTestSubmit(event)}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <Input
                type="text"
                aria-label="Question to test"
                placeholder="Ask a question to test retrieval"
                maxLength={500}
                value={testQuestion}
                onChange={(event) => setTestQuestion(event.target.value)}
                className={cn(INPUT_CLASS, "sm:flex-1")}
              />
              <Button
                type="submit"
                disabled={testPending}
                className="min-h-11 gap-2 rounded-full px-4 text-sm sm:min-h-10"
              >
                {testPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Search className="size-4" />
                )}
                Test
              </Button>
            </form>

            {testError && (
              <p
                role="alert"
                className="rounded-xl bg-destructive-muted px-3 py-2 text-xs text-destructive-foreground"
              >
                {testError}
              </p>
            )}

            {testPending ? (
              <output
                aria-live="polite"
                className="flex min-h-32 items-center justify-center gap-2 rounded-2xl bg-surface-subtle text-xs text-muted-foreground"
              >
                <Loader2 className="size-4 animate-spin" />
                Searching sources…
              </output>
            ) : testResult ? (
              testResult.outcome === "matches" ? (
                <div className="space-y-3">
                  <p aria-live="polite" className="text-xs break-words text-muted-foreground">
                    <span className="font-medium text-foreground">“{testResult.query}”</span>
                    {" · "}
                    {testResult.matches.length}{" "}
                    {testResult.matches.length === 1 ? "match" : "matches"}
                    {" · "}
                    {strategyLabel(testResult.strategy)}
                    {" · "}
                    {testResult.latencyMs} ms
                  </p>
                  <ol className="space-y-1">
                    {testResult.matches.map((match, index) => {
                      const linkedDoc = data.documents.find((doc) => doc.id === match.documentId);
                      return (
                        <li
                          key={match.matchId || `${match.documentId}-${index}`}
                          className="rounded-xl px-3 py-2 transition-[background-color] duration-150 ease-out hover:bg-hover-subtle"
                        >
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <span className="text-xs font-medium text-muted-foreground tabular-nums">
                              {index + 1}
                            </span>
                            {linkedDoc ? (
                              <button
                                type="button"
                                onClick={() => setSelected(linkedDoc.id)}
                                className="min-h-11 max-w-full truncate rounded-lg text-left text-sm font-medium text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-0 sm:py-1"
                              >
                                {match.title}
                              </button>
                            ) : (
                              <span className="min-w-0 truncate text-sm font-medium text-foreground">
                                {match.title}
                              </span>
                            )}
                            <span className="inline-flex h-6 items-center rounded-sm bg-muted px-2 text-xs font-medium text-muted-foreground">
                              {sourceTypeLabel(match.sourceType)}
                            </span>
                            {match.revisionNumber !== null && (
                              <span className="text-xs text-muted-foreground">
                                Rev {match.revisionNumber}
                              </span>
                            )}
                          </div>
                          {match.sourceUrl && (
                            <p className="mt-1 truncate text-xs text-muted-foreground">
                              {match.sourceUrl}
                            </p>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <span className="inline-flex h-6 items-center rounded-sm bg-muted px-2 font-medium text-foreground">
                              {formatMatchScore(match)}
                            </span>
                            <span>{formatMatchLanes(match.matchLanes)}</span>
                          </div>
                          <p className="mt-2 line-clamp-4 text-sm leading-relaxed break-words whitespace-pre-wrap text-foreground">
                            {match.snippet}
                          </p>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ) : (
                <EmptyState
                  mode="inline"
                  icon={testResult.outcome === "no_sources" ? BookOpen : Search}
                  title={
                    testResult.outcome === "no_sources"
                      ? "No indexed sources."
                      : "No matching source."
                  }
                  titleAs="h2"
                  description={
                    testResult.outcome === "no_sources"
                      ? "Add a source and wait for indexing, then test again."
                      : "Nothing in the knowledge base matched this question."
                  }
                  className="min-h-32 rounded-2xl bg-surface-subtle"
                />
              )
            ) : (
              <EmptyState
                mode="inline"
                icon={Search}
                title="Ask a question to test retrieval."
                titleAs="h2"
                className="min-h-32 rounded-2xl bg-surface-subtle"
              />
            )}
          </section>
        )}

        {data.canManage && tab === "SUGGESTIONS" && (
          <section className="mt-4">
            {suggestions.isError ? (
              <EmptyState
                mode="pane"
                isError
                title="Could not load suggestions."
                titleAs="h2"
                className="min-h-48"
              >
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void suggestions.refetch()}
                  className="min-h-11 px-4 text-sm sm:min-h-9"
                >
                  Retry
                </Button>
              </EmptyState>
            ) : suggestions.data ? (
              <KnowledgeGaps gaps={suggestions.data.knowledgeGaps} />
            ) : (
              <output
                aria-live="polite"
                className="flex min-h-40 items-center justify-center rounded-2xl bg-surface-subtle text-xs text-muted-foreground"
              >
                Loading suggestions…
              </output>
            )}
          </section>
        )}
      </div>

      {data.canManage && (
        <Dialog
          open={composerOpen}
          onOpenChange={(open) => {
            if (busy) return;
            if (!open) {
              setComposerOpen(false);
              setComposerError(null);
              setUploadErrors([]);
              setUploadProgress("");
            } else {
              setComposerOpen(true);
            }
          }}
        >
          <DialogContent
            showCloseButton={false}
            className="max-h-[90dvh] gap-6 overflow-y-auto sm:max-w-xl"
          >
            <div className="flex items-center justify-between gap-3">
              <DialogTitle>
                {tab === "QA" ? (editingQaId ? "Edit Q&A" : "Add Q&A") : "Add source"}
              </DialogTitle>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Close"
                      disabled={busy}
                      onClick={() => {
                        if (!busy) {
                          setComposerOpen(false);
                          setComposerError(null);
                          setUploadErrors([]);
                          setUploadProgress("");
                        }
                      }}
                      className="size-11 shrink-0 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground sm:size-9"
                    >
                      <X className="size-4" />
                    </Button>
                  }
                />
                <TooltipContent side="top">Close</TooltipContent>
              </Tooltip>
            </div>

            {tab === "SOURCES" && (
              <div className="flex flex-col gap-4">
                <div className="inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-full bg-muted p-1">
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      resetQaForm();
                      setTab("QA");
                    }}
                    className={cn(
                      MODE_TAB_CLASS,
                      "text-muted-foreground hover:bg-transparent hover:text-foreground",
                    )}
                  >
                    Q&amp;A
                  </Button>
                  {SOURCE_MODES.map((mode) => {
                    const active = sourceMode === mode.value;
                    return (
                      <Button
                        key={mode.value}
                        type="button"
                        variant="ghost"
                        disabled={busy}
                        aria-pressed={active}
                        onClick={() => {
                          setSourceMode(mode.value);
                          setComposerError(null);
                          setUploadErrors([]);
                        }}
                        className={cn(
                          MODE_TAB_CLASS,
                          active
                            ? "bg-background text-foreground hover:bg-background"
                            : "text-muted-foreground hover:bg-transparent hover:text-foreground",
                        )}
                      >
                        {mode.label}
                      </Button>
                    );
                  })}
                </div>

                {sourceMode === "FILE" ? (
                  <div
                    className="flex flex-col gap-3 rounded-xl bg-muted p-4"
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault();
                      void handleFileUpload(event.dataTransfer.files);
                    }}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      disabled={busy}
                      accept=".md,.pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                      onChange={(event) => void handleFileUpload(event.target.files)}
                      aria-hidden="true"
                      className="sr-only"
                      tabIndex={-1}
                    />
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        type="button"
                        disabled={busy}
                        className="min-h-11 gap-2 rounded-full px-4 text-sm sm:min-h-10"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        {busy ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <FileUp className="size-4" />
                        )}
                        Choose files
                      </Button>
                      <span className="text-xs text-muted-foreground">
                        PDF, DOCX, TXT or Markdown · up to 5 MB
                      </span>
                    </div>
                    {uploadProgress && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-3 py-2">
                        <output
                          aria-live="polite"
                          className="min-w-0 text-xs break-all text-foreground"
                        >
                          {uploadProgress}
                        </output>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            cancelBatch.current = true;
                            setUploadProgress("Finishing current file…");
                          }}
                          className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8"
                        >
                          Stop after current file
                        </Button>
                      </div>
                    )}
                    {uploadErrors.length > 0 && (
                      <ul
                        role="alert"
                        className="space-y-1 rounded-xl bg-background px-3 py-2 text-xs text-destructive-foreground"
                      >
                        {uploadErrors.map((error, index) => (
                          <li key={`${index}-${error}`} className="break-words">
                            {error}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ) : (
                  <form
                    onSubmit={(event) => void handleAddSourceSubmit(event)}
                    className="space-y-4"
                  >
                    <div className="space-y-2">
                      <Label htmlFor="knowledge-title" className={LABEL_CLASS}>
                        {sourceMode === "TEXT" ? "Title" : "Title (optional)"}
                      </Label>
                      <Input
                        id="knowledge-title"
                        type="text"
                        placeholder={
                          sourceMode === "TEXT" ? "Warranty policy" : "Label for this source"
                        }
                        required={sourceMode === "TEXT"}
                        minLength={sourceMode === "TEXT" ? 2 : undefined}
                        maxLength={140}
                        value={titleInput}
                        onChange={(event) => setTitleInput(event.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                    {sourceMode === "TEXT" ? (
                      <div className="space-y-2">
                        <Label htmlFor="knowledge-text" className={LABEL_CLASS}>
                          Content
                        </Label>
                        <Textarea
                          id="knowledge-text"
                          required
                          rows={5}
                          placeholder="Paste policy, pricing, warranty, or service details"
                          minLength={10}
                          maxLength={50_000}
                          value={textContent}
                          onChange={(event) => setTextContent(event.target.value)}
                          className={TEXTAREA_CLASS}
                        />
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <Label htmlFor="knowledge-url" className={LABEL_CLASS}>
                          {sourceMode === "SITEMAP" ? "Sitemap URL" : "Page URL"}
                        </Label>
                        <Input
                          id="knowledge-url"
                          type="text"
                          inputMode="url"
                          autoCapitalize="none"
                          autoComplete="off"
                          spellCheck={false}
                          maxLength={500}
                          required
                          placeholder={
                            sourceMode === "SITEMAP"
                              ? "https://example.com/sitemap.xml"
                              : "https://example.com/services"
                          }
                          value={urlInput}
                          onChange={(event) => setUrlInput(event.target.value)}
                          className={INPUT_CLASS}
                        />
                      </div>
                    )}
                    {composerError && (
                      <p
                        role="alert"
                        className="rounded-xl bg-destructive-muted px-3 py-2 text-xs break-words text-destructive-foreground"
                      >
                        {composerError}
                      </p>
                    )}
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => {
                          if (!busy) setComposerOpen(false);
                        }}
                        className="min-h-11 rounded-full px-4 text-sm sm:min-h-10"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        disabled={busy}
                        className="min-h-11 gap-2 rounded-full px-6 text-sm sm:min-h-10"
                      >
                        {busy && <Loader2 className="size-4 animate-spin" />}
                        Index
                      </Button>
                    </div>
                  </form>
                )}
                {sourceMode === "FILE" && composerError && (
                  <p
                    role="alert"
                    className="rounded-xl bg-destructive-muted px-3 py-2 text-xs break-words text-destructive-foreground"
                  >
                    {composerError}
                  </p>
                )}
              </div>
            )}

            {tab === "QA" && (
              <form onSubmit={(event) => void handleSaveQa(event)} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="knowledge-qa-question" className={LABEL_CLASS}>
                    Question
                  </Label>
                  <Input
                    id="knowledge-qa-question"
                    type="text"
                    required
                    minLength={3}
                    maxLength={240}
                    placeholder="Do you offer emergency service?"
                    value={qaQuestion}
                    onChange={(event) => setQaQuestion(event.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="knowledge-qa-answer" className={LABEL_CLASS}>
                    Answer
                  </Label>
                  <Textarea
                    id="knowledge-qa-answer"
                    required
                    minLength={3}
                    maxLength={2000}
                    rows={4}
                    placeholder="Yes, 24/7 for urgent repairs."
                    value={qaAnswer}
                    onChange={(event) => setQaAnswer(event.target.value)}
                    className={TEXTAREA_CLASS}
                  />
                </div>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="min-w-44 flex-1 space-y-2 sm:max-w-56">
                    <Label htmlFor="knowledge-qa-category" className={LABEL_CLASS}>
                      Category
                    </Label>
                    <Input
                      id="knowledge-qa-category"
                      type="text"
                      list="knowledge-qa-category-options"
                      maxLength={40}
                      placeholder="General"
                      value={qaCategory}
                      onChange={(event) => setQaCategory(event.target.value)}
                      className={INPUT_CLASS}
                    />
                    <datalist id="knowledge-qa-category-options">
                      {qaCategories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </datalist>
                  </div>
                  <div className="flex min-h-11 items-center gap-2">
                    <Label
                      htmlFor="knowledge-qa-enabled"
                      className="text-sm font-medium text-foreground"
                    >
                      Enabled
                    </Label>
                    <Switch
                      id="knowledge-qa-enabled"
                      checked={qaEnabled}
                      onCheckedChange={setQaEnabled}
                    />
                  </div>
                </div>
                {composerError && (
                  <p
                    role="alert"
                    className="rounded-xl bg-destructive-muted px-3 py-2 text-xs break-words text-destructive-foreground"
                  >
                    {composerError}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => {
                      resetQaForm();
                      setComposerOpen(false);
                    }}
                    className="min-h-11 rounded-full px-4 text-sm sm:min-h-10"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={busy}
                    className="min-h-11 gap-2 rounded-full px-6 text-sm sm:min-h-10"
                  >
                    {busy && <Loader2 className="size-4 animate-spin" />}
                    Save
                  </Button>
                </div>
              </form>
            )}
          </DialogContent>
        </Dialog>
      )}

      {selectedSource && (
        <SourceInspector
          key={selectedSource.id}
          doc={selectedSource}
          workspaceId={data.workspaceId}
          canManage={data.canManage}
          onClose={() => setSelected(null)}
          refresh={refresh}
        />
      )}

      <ConfirmDialog
        open={pendingConfirm !== null}
        onOpenChange={(open) => {
          if (!open && !confirmPending) setPendingConfirm(null);
        }}
        title={pendingConfirm?.title ?? ""}
        description={pendingConfirm?.description ?? ""}
        confirmLabel={pendingConfirm?.kind === "qa" ? "Delete" : "Remove"}
        destructive
        pending={confirmPending}
        onConfirm={() => {
          if (!pendingConfirm) return;
          setConfirmPending(true);
          const action =
            pendingConfirm.kind === "source"
              ? handleDeleteSource(pendingConfirm.id)
              : pendingConfirm.kind === "bulk-sources"
                ? handleBulkDelete(pendingConfirm.ids)
                : handleDeleteQa(pendingConfirm.id);
          void action.finally(() => {
            setConfirmPending(false);
            setPendingConfirm(null);
          });
        }}
      />
    </div>
  );
}

function SourceInspector({
  doc,
  workspaceId,
  canManage,
  onClose,
  refresh,
}: {
  doc: KnowledgeDocumentRow;
  workspaceId: string;
  canManage: boolean;
  onClose: () => void;
  refresh: () => Promise<void>;
}) {
  const [offset, setOffset] = useState(0);
  const [title, setTitle] = useState(doc.title);
  const [saving, setSaving] = useState(false);
  const query = useQuery({
    queryKey: ["knowledge", workspaceId, doc.id, doc.updatedAt, offset],
    queryFn: () => inspectSource({ data: { documentId: doc.id, offset } }),
  });
  const staleProcessing = doc.status === "PROCESSING" && isProcessingClaimStale(doc.updatedAt);
  const nextSyncLabel =
    doc.syncIntervalHours !== null && doc.nextSyncAt ? formatDateTime(doc.nextSyncAt) : "Manual";
  const revisionLabel =
    doc.revisionNumber !== null
      ? `v${doc.revisionNumber}${doc.revisionCount > 1 ? ` (${doc.revisionCount} total)` : ""}`
      : "—";

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-h-[90dvh] gap-6 overflow-y-auto sm:max-w-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <DialogTitle className="min-w-0 break-words">{doc.title}</DialogTitle>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Close source details"
                  onClick={onClose}
                  className="size-11 shrink-0 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground sm:size-9"
                >
                  <X className="size-4" />
                </Button>
              }
            />
            <TooltipContent side="top">Close source details</TooltipContent>
          </Tooltip>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span
            className={cn(
              "inline-flex h-6 items-center gap-1 rounded-sm px-2 text-xs font-medium",
              sourceStatusClass(doc.status, staleProcessing),
            )}
          >
            {staleProcessing && <AlertTriangle className="size-3" />}
            {sourceStatusLabel(doc.status, staleProcessing)}
          </span>
          <span className="inline-flex h-6 items-center rounded-sm bg-muted px-2 text-xs font-medium text-muted-foreground">
            {sourceTypeLabel(doc.sourceType)}
          </span>
          {doc.sourceUrl && <span className="min-w-0 break-all">{doc.sourceUrl}</span>}
          <span aria-hidden="true">·</span>
          <span>Updated {formatShortDate(doc.updatedAt)}</span>
        </div>
        <dl className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
          <div className="min-w-0">
            <dt className="text-muted-foreground">Last sync</dt>
            <dd className="mt-1 font-medium break-words text-foreground">
              {doc.lastSyncedAt ? formatDateTime(doc.lastSyncedAt) : "Never"}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-muted-foreground">Next sync</dt>
            <dd className="mt-1 font-medium break-words text-foreground">{nextSyncLabel}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-muted-foreground">Chunks</dt>
            <dd className="mt-1 font-medium text-foreground tabular-nums">{doc.chunkCount}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-muted-foreground">Revision</dt>
            <dd className="mt-1 font-medium text-foreground">{revisionLabel}</dd>
          </div>
        </dl>
        {doc.errorMessage && (
          <p
            role={doc.status === "FAILED" ? "alert" : undefined}
            className={cn(
              "rounded-xl px-3 py-2 text-xs break-words whitespace-pre-wrap",
              doc.status === "FAILED"
                ? "bg-destructive-muted text-destructive-foreground"
                : "bg-muted text-muted-foreground",
            )}
          >
            {doc.errorMessage}
          </p>
        )}
        {canManage && (
          <form
            className="flex flex-wrap gap-2"
            onSubmit={async (event) => {
              event.preventDefault();
              const nextTitle = title.trim();
              if (saving || !nextTitle || nextTitle === doc.title) return;
              setSaving(true);
              try {
                await renameSource({ data: { documentId: doc.id, title: nextTitle } });
                setTitle(nextTitle);
                await refresh();
                toast.success("Source renamed.");
              } catch (error) {
                toast.error(
                  error instanceof Error ? error.message : "Could not rename this source.",
                );
              } finally {
                setSaving(false);
              }
            }}
          >
            <Input
              aria-label="Source name"
              className="h-11 min-h-11 flex-1 rounded-xl bg-muted px-3 text-base sm:h-10 sm:min-h-10 sm:text-sm"
              maxLength={140}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <Button
              type="submit"
              variant="secondary"
              disabled={saving || !title.trim() || title.trim() === doc.title}
              className="min-h-11 gap-2 rounded-full px-4 text-sm sm:min-h-10"
            >
              {saving && <Loader2 className="size-4 animate-spin" />}
              Rename
            </Button>
          </form>
        )}
        {query.isError ? (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-destructive-muted px-3 py-2 text-xs text-destructive-foreground">
            <span>Could not load content.</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void query.refetch()}
              className="min-h-11 rounded-full px-3 text-xs text-destructive-foreground hover:bg-destructive/15 sm:min-h-8"
            >
              Retry
            </Button>
          </div>
        ) : query.isPending ? (
          <output className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading content…
          </output>
        ) : query.data.chunks.length ? (
          <div className="space-y-2">
            {query.data.chunks.map((chunk) => (
              <p
                key={chunk.id}
                className="rounded-xl bg-muted px-4 py-3 text-sm leading-relaxed break-words whitespace-pre-wrap text-foreground"
              >
                {chunk.content}
              </p>
            ))}
          </div>
        ) : (
          <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
            No indexed content.
          </p>
        )}
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!offset || query.isFetching}
            onClick={() => setOffset(offset - 5)}
            className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-9"
          >
            <ChevronLeft className="size-4" />
            Previous
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!query.data?.more || query.isFetching}
            onClick={() => setOffset(offset + 5)}
            className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-9"
          >
            Next
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
