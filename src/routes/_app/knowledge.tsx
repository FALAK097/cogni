import { KnowledgeGaps } from "@/features/insights/components/knowledge-gaps";
import { getInsightsData } from "@/features/insights/server-fn";
import { INSIGHTS_QUERY_KEY } from "@/features/insights/utils";
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";

import {
  BookOpen,
  FileText,
  FileUp,
  Globe,
  Loader2,
  Pencil,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  addTextSource,
  addUrlSource,
  deleteDocumentSource,
  deleteQaPair,
  listWorkspaceKnowledge,
  inspectSource,
  renameSource,
  type KnowledgeDocumentRow,
  resyncDocumentSource,
  setDocumentSourceEnabled,
  uploadFileSource,
  upsertQaPair,
  type KnowledgeQaRow,
} from "@/features/knowledge/server-fn";
import { isProcessingClaimStale } from "@/features/knowledge/processing";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/knowledge")({
  loader: async () => listWorkspaceKnowledge(),
  component: KnowledgePage,
});

type SourceMode = "URL" | "SITEMAP" | "FILE" | "TEXT";

const SOURCE_MODES: { value: SourceMode; label: string }[] = [
  { value: "URL", label: "URL" },
  { value: "SITEMAP", label: "Sitemap" },
  { value: "FILE", label: "File" },
  { value: "TEXT", label: "Text" },
];

const INPUT_CLASS =
  "h-11 min-h-11 w-full rounded-xl bg-background px-3.5 text-base text-foreground sm:h-10 sm:min-h-10 sm:text-sm";
const TEXTAREA_CLASS =
  "min-h-24 w-full rounded-xl bg-background px-3.5 py-2.5 text-base text-foreground sm:text-sm";
const LABEL_CLASS = "mb-1.5 text-xs font-medium text-muted-foreground";
const TAB_CLASS =
  "min-h-11 rounded-lg px-3.5 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] sm:min-h-8 sm:text-xs";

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

function KnowledgePage() {
  const initialData = Route.useLoaderData();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("latest");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<"SOURCES" | "QA" | "SUGGESTIONS">("SOURCES");
  const [composerOpen, setComposerOpen] = useState(false);
  const [sourceMode, setSourceMode] = useState<SourceMode>("URL");
  const [urlInput, setUrlInput] = useState("");
  const [titleInput, setTitleInput] = useState("");
  const [textContent, setTextContent] = useState("");
  const [uploadProgress, setUploadProgress] = useState("");
  const cancelBatch = useRef(false);
  const [busy, setBusy] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<
    | { kind: "source"; id: string; title: string; description: string }
    | { kind: "qa"; id: string; title: string; description: string }
    | null
  >(null);
  const [confirmPending, setConfirmPending] = useState(false);

  const [editingQaId, setEditingQaId] = useState<string | null>(null);
  const [qaQuestion, setQaQuestion] = useState("");
  const [qaAnswer, setQaAnswer] = useState("");
  const [qaCategory, setQaCategory] = useState("GENERAL");
  const [qaEnabled, setQaEnabled] = useState(true);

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

  const selectedSource = data.documents.find((doc) => doc.id === selected);
  const matching = data.documents.filter((doc) =>
    [doc.title, doc.sourceUrl, doc.status, doc.sourceType]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  if (sort === "title") matching.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === "status") matching.sort((a, b) => a.status.localeCompare(b.status));
  const pageCount = Math.max(1, Math.ceil(matching.length / 20));
  const currentPage = Math.min(page, pageCount - 1);
  const suggestions = useQuery({
    queryKey: [...INSIGHTS_QUERY_KEY, data.workspaceId, { range: 30 }],
    queryFn: () => getInsightsData({ data: { range: 30 } }),
    enabled: data.canManage && tab === "SUGGESTIONS",
  });
  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["knowledge", "list"] });
  }

  function resetQaForm() {
    setEditingQaId(null);
    setQaQuestion("");
    setQaAnswer("");
    setQaCategory("GENERAL");
    setQaEnabled(true);
  }

  function startEditQa(item: KnowledgeQaRow) {
    setTab("QA");
    setEditingQaId(item.id);
    setQaQuestion(item.question);
    setQaAnswer(item.answer);
    setQaCategory(item.category);
    setQaEnabled(item.enabled);
    setComposerOpen(true);
  }

  function openComposer() {
    if (tab === "QA") resetQaForm();
    setComposerOpen((open) => (tab === "QA" ? true : !open));
  }

  async function handleAddSourceSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      if (sourceMode === "URL" || sourceMode === "SITEMAP") {
        await addUrlSource({
          data: {
            url: urlInput.trim(),
            title: titleInput.trim() || undefined,
            mode: sourceMode,
          },
        });
        setUrlInput("");
        setTitleInput("");
        toast.success("Source indexed.");
      } else if (sourceMode === "TEXT") {
        await addTextSource({
          data: {
            title: titleInput.trim(),
            content: textContent.trim(),
          },
        });
        setTitleInput("");
        setTextContent("");
        toast.success("Note indexed.");
      }
      setComposerOpen(false);
      await refresh();
    } catch (error) {
      await refresh();
      toast.error(error instanceof Error ? error.message : "Could not add source.");
    } finally {
      setBusy(false);
    }
  }

  async function handleFileUpload(list: FileList | null) {
    if (!list?.length || busy) return;
    const files = Array.from(list);
    cancelBatch.current = false;
    setBusy(true);
    let indexed = 0;
    try {
      for (const [index, file] of files.entries()) {
        if (cancelBatch.current) break;
        setUploadProgress(`Indexing ${index + 1} of ${files.length} · ${file.name}`);
        try {
          if (!file.size || file.size > 5 * 1024 * 1024)
            throw new Error("Choose a nonempty file up to 5 MB.");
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
          await uploadFileSource({ data: { fileName: file.name, mimeType, base64 } });
          indexed++;
        } catch (error) {
          toast.error(
            file.name + " · " + (error instanceof Error ? error.message : "Upload failed."),
          );
        }
      }
      await refresh();
      if (indexed) toast.success(`Indexed ${indexed} of ${files.length} files.`);
      if (indexed === files.length) setComposerOpen(false);
    } finally {
      setBusy(false);
      setUploadProgress("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleResync(documentId: string) {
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

  async function handleDeleteSource(documentId: string) {
    try {
      await deleteDocumentSource({ data: { documentId } });
      await refresh();
      toast.success("Source removed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove source.");
    }
  }

  async function handleToggleSource(doc: KnowledgeDocumentRow) {
    try {
      const updated = await setDocumentSourceEnabled({
        data: { documentId: doc.id, enabled: doc.status === "DISABLED" },
      });
      await refresh();
      if (doc.status === "DISABLED") {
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
    }
  }

  async function handleSaveQa(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      await upsertQaPair({
        data: {
          id: editingQaId ?? undefined,
          question: qaQuestion.trim(),
          answer: qaAnswer.trim(),
          category: qaCategory.trim() || "GENERAL",
          enabled: qaEnabled,
        },
      });
      resetQaForm();
      setComposerOpen(false);
      await refresh();
      toast.success(editingQaId ? "Q&A updated." : "Q&A saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save Q&A.");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleQa(item: KnowledgeQaRow) {
    try {
      await upsertQaPair({
        data: {
          id: item.id,
          question: item.question,
          answer: item.answer,
          category: item.category,
          enabled: !item.enabled,
        },
      });
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update Q&A.");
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

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Knowledge Base
          </h1>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {data.canManage ? null : "Read only"}
          </span>
          {isFetching && (
            <Loader2
              className="size-3.5 animate-spin text-muted-foreground"
              aria-label="Refreshing knowledge"
            />
          )}
        </div>
        {data.canManage && tab !== "SUGGESTIONS" && (
          <Button
            type="button"
            className="min-h-11 gap-2 px-4 text-sm sm:min-h-9"
            onClick={openComposer}
          >
            <Plus className="size-4" />
            {tab === "SOURCES" ? "Add source" : "Add Q&A"}
          </Button>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          aria-pressed={tab === "SOURCES"}
          onClick={() => {
            setTab("SOURCES");
            setComposerOpen(false);
          }}
          className={cn(
            TAB_CLASS,
            tab === "SOURCES"
              ? "bg-accent text-foreground hover:bg-accent"
              : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground",
          )}
        >
          Sources ({data.totals.sources})
        </Button>
        <Button
          type="button"
          variant="ghost"
          aria-pressed={tab === "QA"}
          onClick={() => {
            setTab("QA");
            setComposerOpen(false);
          }}
          className={cn(
            TAB_CLASS,
            tab === "QA"
              ? "bg-accent text-foreground hover:bg-accent"
              : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground",
          )}
        >
          Q&A ({data.totals.qaPairs})
        </Button>
        {data.canManage && (
          <Button
            type="button"
            variant="ghost"
            aria-pressed={tab === "SUGGESTIONS"}
            className={cn(TAB_CLASS, tab === "SUGGESTIONS" && "bg-accent")}
            onClick={() => {
              setTab("SUGGESTIONS");
              setComposerOpen(false);
            }}
          >
            Suggestions
          </Button>
        )}
      </div>
      {data.canManage && tab === "SUGGESTIONS" && (
        <section className="mt-4">
          <p className="mb-2 text-sm text-muted-foreground">Last 30 days</p>
          {suggestions.isError ? (
            <Button onClick={() => void suggestions.refetch()}>Retry loading suggestions</Button>
          ) : suggestions.data ? (
            <KnowledgeGaps gaps={suggestions.data.knowledgeGaps} />
          ) : (
            <output>Loading suggestions…</output>
          )}
        </section>
      )}
      {isError && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <span>Could not refresh knowledge.</span>
          <Button
            type="button"
            variant="ghost"
            onClick={() => void refetch()}
            className="min-h-11 px-3 text-xs text-destructive hover:bg-destructive/10 sm:min-h-9"
          >
            Retry
          </Button>
        </div>
      )}

      {data.canManage && (
        <Dialog
          open={composerOpen}
          onOpenChange={(open) => {
            if (!busy) setComposerOpen(open);
          }}
        >
          <DialogContent
            showCloseButton={false}
            className="max-h-[90dvh] overflow-y-auto sm:max-w-xl"
          >
            <DialogTitle>
              {tab === "QA" ? (editingQaId ? "Edit Q&A" : "Add Q&A") : "Add source"}
            </DialogTitle>
            {tab === "SOURCES" && (
              <div className="mt-4 rounded-2xl bg-surface-subtle p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => {
                        resetQaForm();
                        setTab("QA");
                      }}
                    >
                      Q&A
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
                          onClick={() => setSourceMode(mode.value)}
                          className={cn(
                            "min-h-11 rounded-lg px-3 text-xs font-medium sm:min-h-9",
                            active
                              ? "bg-background text-foreground hover:bg-background"
                              : "text-muted-foreground hover:bg-background/70 hover:text-foreground",
                          )}
                        >
                          {mode.label}
                        </Button>
                      );
                    })}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Close"
                    disabled={busy}
                    onClick={() => {
                      if (!busy) setComposerOpen(false);
                    }}
                    className="size-11 text-muted-foreground hover:bg-background hover:text-foreground sm:size-9"
                  >
                    <X className="size-4" />
                  </Button>
                </div>

                {sourceMode === "FILE" ? (
                  <div
                    className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-muted p-4"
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
                      className="sr-only"
                      tabIndex={-1}
                    />
                    <Button
                      type="button"
                      disabled={busy}
                      className="min-h-11 gap-2 px-4 text-sm sm:min-h-10"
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
                      Drop PDF, DOCX, TXT or Markdown files here. Up to 5 MB each.
                    </span>
                    {uploadProgress && (
                      <>
                        <output className="max-w-full break-all">{uploadProgress}</output>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            cancelBatch.current = true;
                            setUploadProgress("Finishing current file…");
                          }}
                        >
                          Stop after current file
                        </Button>
                      </>
                    )}
                  </div>
                ) : (
                  <form
                    onSubmit={(event) => void handleAddSourceSubmit(event)}
                    className="mt-4 space-y-3"
                  >
                    <div>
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
                      <div>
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
                      <div>
                        <Label htmlFor="knowledge-url" className={LABEL_CLASS}>
                          {sourceMode === "SITEMAP" ? "Sitemap URL" : "Page URL"}
                        </Label>
                        <Input
                          id="knowledge-url"
                          type="text"
                          inputMode="url"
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
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          if (!busy) setComposerOpen(false);
                        }}
                        className="min-h-11 px-4 text-sm sm:min-h-10"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        disabled={busy}
                        className="min-h-11 gap-2 px-5 text-sm sm:min-h-10"
                      >
                        {busy && <Loader2 className="size-4 animate-spin" />}
                        Index
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {tab === "QA" && (
              <form
                onSubmit={(event) => void handleSaveQa(event)}
                className="mt-4 space-y-3 rounded-2xl bg-surface-subtle p-4 sm:p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-foreground">
                    {editingQaId ? "Edit Q&A" : "New Q&A"}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Close"
                    disabled={busy}
                    onClick={() => {
                      resetQaForm();
                      setComposerOpen(false);
                    }}
                    className="size-11 text-muted-foreground hover:bg-background hover:text-foreground sm:size-9"
                  >
                    <X className="size-4" />
                  </Button>
                </div>
                <div>
                  <Label htmlFor="knowledge-qa-question" className={LABEL_CLASS}>
                    Question
                  </Label>
                  <Input
                    id="knowledge-qa-question"
                    type="text"
                    required
                    placeholder="Do you offer emergency service?"
                    value={qaQuestion}
                    onChange={(event) => setQaQuestion(event.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <Label htmlFor="knowledge-qa-answer" className={LABEL_CLASS}>
                    Answer
                  </Label>
                  <Textarea
                    id="knowledge-qa-answer"
                    required
                    rows={4}
                    placeholder="Yes, 24/7 for urgent repairs."
                    value={qaAnswer}
                    onChange={(event) => setQaAnswer(event.target.value)}
                    className={TEXTAREA_CLASS}
                  />
                </div>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="min-w-44 flex-1 sm:max-w-56">
                    <Label htmlFor="knowledge-qa-category" className={LABEL_CLASS}>
                      Category
                    </Label>
                    <Input
                      id="knowledge-qa-category"
                      type="text"
                      placeholder="General"
                      value={qaCategory}
                      onChange={(event) => setQaCategory(event.target.value)}
                      className={INPUT_CLASS}
                    />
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
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      resetQaForm();
                      setComposerOpen(false);
                    }}
                    className="min-h-11 px-4 text-sm sm:min-h-10"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={busy}
                    className="min-h-11 gap-2 px-5 text-sm sm:min-h-10"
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
      {tab === "SOURCES" && (
        <div className="mt-4 space-y-1">
          {!!data.documents.length && (
            <div className="flex flex-wrap gap-2 py-2">
              <Input
                type="search"
                className="min-h-11 min-w-0 flex-1 basis-48 bg-muted"
                aria-label="Search sources"
                placeholder="Search sources"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(0);
                }}
              />
              <select
                aria-label="Sort sources"
                className="min-h-11 rounded-lg bg-muted px-3 text-sm"
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value);
                  setPage(0);
                }}
              >
                <option value="latest">Last updated</option>
                <option value="title">Name</option>
                <option value="status">Status</option>
              </select>
            </div>
          )}
          {!!data.documents.length && !matching.length && (
            <p className="py-5 text-sm">No matching sources.</p>
          )}
          {data.documents.length === 0 ? (
            <EmptyState
              mode="pane"
              icon={BookOpen}
              title="No sources indexed."
              titleAs="h2"
              className="rounded-2xl bg-surface-subtle"
            >
              <Button
                disabled={!data.canManage}
                type="button"
                onClick={() => {
                  setSourceMode("URL");
                  setComposerOpen(true);
                }}
                className="min-h-11 gap-2 px-4 text-sm sm:min-h-9"
              >
                <Plus className="size-4" />
                Add source
              </Button>
            </EmptyState>
          ) : (
            matching.slice(currentPage * 20, (currentPage + 1) * 20).map((doc) => {
              const isUrl = doc.sourceType === "URL" || doc.sourceType === "SITEMAP";
              const staleProcessing =
                doc.status === "PROCESSING" && isProcessingClaimStale(doc.updatedAt);
              const canResync =
                doc.status !== "DISABLED" &&
                doc.sourceType !== "TEXT" &&
                (isUrl ||
                  doc.status === "FAILED" ||
                  (doc.status === "PROCESSING" && staleProcessing));
              const syncing = syncingId === doc.id;
              return (
                <div
                  key={doc.id}
                  className="flex flex-col gap-2 rounded-2xl px-3 py-3 transition-[background-color] duration-150 ease-out hover:bg-surface-subtle sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3 sm:items-center">
                    {isUrl ? (
                      <Globe className="mt-0.5 size-4 shrink-0 text-muted-foreground sm:mt-0" />
                    ) : (
                      <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground sm:mt-0" />
                    )}
                    <div className="min-w-0">
                      <button
                        type="button"
                        className="block min-h-11 max-w-full truncate text-left text-sm font-medium hover:underline"
                        onClick={() => setSelected(doc.id)}
                      >
                        {doc.title}
                      </button>
                      {doc.sourceUrl && (
                        <p className="truncate text-xs text-muted-foreground">{doc.sourceUrl}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground">
                        <span>{doc.sourceType}</span>

                        <span>
                          {doc.lastSyncedAt ? "Synced" : "Updated"}{" "}
                          {formatShortDate(doc.lastSyncedAt ?? doc.updatedAt)}
                        </span>
                        {doc.status === "READY" ? (
                          <span>Ready</span>
                        ) : (
                          <span
                            className={cn(
                              "font-medium",
                              doc.status === "FAILED" ? "text-destructive" : "text-foreground",
                            )}
                          >
                            {doc.status.charAt(0) +
                              doc.status.slice(1).toLowerCase().replace(/_/g, " ")}
                          </span>
                        )}
                      </div>
                      {doc.errorMessage && (
                        <p className="mt-1 line-clamp-2 text-xs text-destructive">
                          {doc.errorMessage}
                        </p>
                      )}
                    </div>
                  </div>

                  <div
                    className={
                      data.canManage
                        ? "flex shrink-0 items-center gap-1 self-end sm:self-auto"
                        : "hidden"
                    }
                  >
                    {canResync && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Sync ${doc.title}`}
                        disabled={
                          syncingId !== null || (doc.status === "PROCESSING" && !staleProcessing)
                        }
                        onClick={() => void handleResync(doc.id)}
                        className="size-11 text-muted-foreground hover:bg-background hover:text-foreground sm:size-9"
                      >
                        <RefreshCw className={cn("size-4", syncing && "animate-spin")} />
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`${doc.status === "DISABLED" ? "Enable" : "Disable"} ${doc.title}`}
                      disabled={
                        syncingId !== null || (doc.status === "PROCESSING" && !staleProcessing)
                      }
                      onClick={() => void handleToggleSource(doc)}
                      className="size-11 text-muted-foreground hover:bg-background hover:text-foreground sm:size-9"
                    >
                      {doc.status === "DISABLED" ? (
                        <Play className="size-4" />
                      ) : (
                        <Pause className="size-4" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${doc.title}`}
                      onClick={() =>
                        setPendingConfirm({
                          kind: "source",
                          id: doc.id,
                          title: "Remove this source?",
                          description: "The agent will stop using this source for answers.",
                        })
                      }
                      className="size-11 text-muted-foreground hover:bg-background hover:text-destructive sm:size-9"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
          {pageCount > 1 && (
            <div className="flex items-center justify-end gap-3">
              <Button
                variant="ghost"
                disabled={!currentPage}
                onClick={() => setPage(currentPage - 1)}
              >
                Previous
              </Button>
              {currentPage + 1} / {pageCount}
              <Button
                variant="ghost"
                disabled={currentPage + 1 === pageCount}
                onClick={() => setPage(currentPage + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}

      {tab === "QA" && (
        <div className="mt-4 space-y-2">
          {data.qaPairs.length === 0 ? (
            <EmptyState
              mode="pane"
              icon={BookOpen}
              title="No Q&A pairs yet."
              titleAs="h2"
              className="rounded-2xl bg-surface-subtle"
            >
              <Button
                disabled={!data.canManage}
                type="button"
                onClick={() => {
                  resetQaForm();
                  setComposerOpen(true);
                }}
                className="min-h-11 gap-2 px-4 text-sm sm:min-h-9"
              >
                <Plus className="size-4" />
                Add Q&A
              </Button>
            </EmptyState>
          ) : (
            data.qaPairs.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 rounded-2xl bg-surface-subtle px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "text-sm font-semibold",
                        item.enabled ? "text-foreground" : "text-muted-foreground",
                      )}
                    >
                      {item.question}
                    </span>
                    <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {item.category}
                    </span>
                  </div>
                  <p className="mt-1 text-sm break-words whitespace-pre-wrap text-muted-foreground">
                    {item.answer}
                  </p>
                </div>

                <div
                  className={
                    data.canManage
                      ? "flex shrink-0 items-center gap-1 self-end sm:self-auto"
                      : "hidden"
                  }
                >
                  <div className="flex min-h-11 items-center gap-2 pr-1 sm:min-h-9">
                    <Switch
                      aria-label={`${item.enabled ? "Disable" : "Enable"} Q&A: ${item.question}`}
                      checked={item.enabled}
                      onCheckedChange={() => void handleToggleQa(item)}
                    />
                    <span className="w-6 text-xs font-medium text-muted-foreground">
                      {item.enabled ? "On" : "Off"}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit Q&A: ${item.question}`}
                    onClick={() => startEditQa(item)}
                    className="size-11 text-muted-foreground hover:bg-background hover:text-foreground sm:size-9"
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete Q&A: ${item.question}`}
                    onClick={() =>
                      setPendingConfirm({
                        kind: "qa",
                        id: item.id,
                        title: "Delete this Q&A pair?",
                        description:
                          "This question and answer will be removed from the knowledge base.",
                      })
                    }
                    className="size-11 text-muted-foreground hover:bg-background hover:text-destructive sm:size-9"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
      <ConfirmDialog
        open={pendingConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setPendingConfirm(null);
        }}
        title={pendingConfirm?.title ?? ""}
        description={pendingConfirm?.description ?? ""}
        confirmLabel={pendingConfirm?.kind === "source" ? "Remove" : "Delete"}
        destructive
        pending={confirmPending}
        onConfirm={() => {
          if (!pendingConfirm) return;
          setConfirmPending(true);
          const action =
            pendingConfirm.kind === "source"
              ? handleDeleteSource(pendingConfirm.id)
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
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogTitle className="break-words pr-8">{doc.title}</DialogTitle>
        <p className="break-all">
          {doc.sourceUrl ?? doc.sourceType} · {doc.status} · Updated{" "}
          {formatShortDate(doc.updatedAt)}
        </p>
        {doc.errorMessage && <p role="alert">{doc.errorMessage}</p>}
        {canManage && (
          <form
            className="flex flex-wrap gap-2"
            onSubmit={async (event) => {
              event.preventDefault();
              if (saving || !title.trim()) return;
              setSaving(true);
              try {
                await renameSource({ data: { documentId: doc.id, title } });
                await refresh();
                toast.success("Source renamed.");
              } catch {
                toast.error("Could not rename this source.");
              } finally {
                setSaving(false);
              }
            }}
          >
            <Input
              aria-label="Source name"
              className="min-h-11 flex-1 bg-muted"
              maxLength={140}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <Button disabled={saving || !title.trim() || title.trim() === doc.title} type="submit">
              Rename
            </Button>
          </form>
        )}
        {query.isError ? (
          <Button onClick={() => void query.refetch()}>Retry loading content</Button>
        ) : query.isPending ? (
          <output>Loading content…</output>
        ) : query.data.chunks.length ? (
          query.data.chunks.map((chunk) => (
            <p key={chunk.id} className="whitespace-pre-wrap break-words">
              {chunk.content}
            </p>
          ))
        ) : (
          <p>No indexed content.</p>
        )}
        <div className="flex justify-between">
          <Button variant="ghost" disabled={!offset} onClick={() => setOffset(offset - 5)}>
            Previous
          </Button>
          <Button
            variant="ghost"
            disabled={!query.data?.more}
            onClick={() => setOffset(offset + 5)}
          >
            Next
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
