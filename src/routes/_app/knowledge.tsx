import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";

import {
  FileText,
  FileUp,
  Globe,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  addTextSource,
  addUrlSource,
  deleteDocumentSource,
  deleteQaPair,
  listWorkspaceKnowledge,
  resyncDocumentSource,
  uploadFileSource,
  upsertQaPair,
  type KnowledgeQaRow,
} from "@/features/knowledge/server-fn";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/knowledge")({
  loader: async () => listWorkspaceKnowledge(),
  component: KnowledgePage,
});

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

  const [tab, setTab] = useState<"SOURCES" | "QA">("SOURCES");
  const [composerOpen, setComposerOpen] = useState(false);
  const [sourceMode, setSourceMode] = useState<"URL" | "SITEMAP" | "FILE" | "TEXT">("URL");
  const [urlInput, setUrlInput] = useState("");
  const [titleInput, setTitleInput] = useState("");
  const [textContent, setTextContent] = useState("");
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

  const { data = initialData } = useQuery({
    queryKey: ["knowledge", "list"],
    queryFn: () => listWorkspaceKnowledge(),
    initialData,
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
      toast.error(error instanceof Error ? error.message : "Could not add source.");
    } finally {
      setBusy(false);
    }
  }

  async function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File exceeds 5 MB.");
      return;
    }

    setBusy(true);
    try {
      const mimeType =
        file.type ||
        (file.name.toLowerCase().endsWith(".pdf")
          ? "application/pdf"
          : file.name.toLowerCase().endsWith(".docx")
            ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            : "text/plain");
      const base64 = await readFileAsBase64(file);
      await uploadFileSource({
        data: { fileName: file.name, mimeType, base64 },
      });
      toast.success(`${file.name} indexed.`);
      setComposerOpen(false);
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleResync(documentId: string) {
    setSyncingId(documentId);
    try {
      const res = await resyncDocumentSource({ data: { documentId } });
      await refresh();
      toast.success(res.updated > 0 ? "Source updated." : "Already up to date.");
    } catch (error) {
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
        <div className="flex items-center gap-4">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Sources
          </h1>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {data.totals.chunks} chunks
          </span>
        </div>
        <Button
          type="button"
          className="min-h-11 gap-2 rounded-xl px-4 transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] sm:min-h-9"
          onClick={() => {
            if (tab === "QA") resetQaForm();
            setComposerOpen((open) => !open);
          }}
        >
          <Plus className="size-4" />
          {tab === "SOURCES" ? "Add source" : "Add Q&A"}
        </Button>
      </div>

      {/* Flat Tonal Tab Switcher */}
      <div className="mt-5 flex items-center gap-1">
        <button
          type="button"
          onClick={() => {
            setTab("SOURCES");
            setComposerOpen(false);
          }}
          className={cn(
            "min-h-10 rounded-lg px-3.5 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] sm:min-h-8 sm:text-xs",
            tab === "SOURCES"
              ? "bg-accent text-foreground"
              : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground",
          )}
        >
          Sources ({data.totals.sources})
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("QA");
            setComposerOpen(false);
          }}
          className={cn(
            "min-h-10 rounded-lg px-3.5 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] sm:min-h-8 sm:text-xs",
            tab === "QA"
              ? "bg-accent text-foreground"
              : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground",
          )}
        >
          Q&A ({data.totals.qaPairs})
        </button>
      </div>

      {/* Inline Add Source / Q&A Composer */}
      {composerOpen && tab === "SOURCES" && (
        <div className="mt-4 rounded-2xl bg-surface-subtle p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {(["URL", "SITEMAP", "FILE", "TEXT"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSourceMode(mode)}
                  className={cn(
                    "min-h-9 rounded-lg px-3 text-xs font-medium transition-[background-color,color] duration-150 ease-out",
                    sourceMode === mode
                      ? "bg-background text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {mode === "URL"
                    ? "URL"
                    : mode === "SITEMAP"
                      ? "Sitemap"
                      : mode === "FILE"
                        ? "File"
                        : "Text"}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={() => setComposerOpen(false)}
              className="flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>

          {sourceMode === "FILE" ? (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                onChange={(event) => void handleFileUpload(event)}
                className="hidden"
              />
              <Button
                type="button"
                disabled={busy}
                className="min-h-11 gap-2 rounded-xl px-4 sm:min-h-9"
                onClick={() => fileInputRef.current?.click()}
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />}
                Choose PDF, DOCX, or TXT
              </Button>
            </div>
          ) : (
            <form
              onSubmit={(event) => void handleAddSourceSubmit(event)}
              className="mt-4 space-y-3"
            >
              <input
                type="text"
                placeholder="Title (optional for URL)"
                required={sourceMode === "TEXT"}
                value={titleInput}
                onChange={(event) => setTitleInput(event.target.value)}
                className="min-h-11 w-full rounded-xl bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:text-sm"
              />
              {sourceMode === "TEXT" ? (
                <textarea
                  required
                  rows={5}
                  placeholder="Paste policy, pricing, warranty, or service details"
                  value={textContent}
                  onChange={(event) => setTextContent(event.target.value)}
                  className="w-full rounded-xl bg-background px-3.5 py-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:text-sm"
                />
              ) : (
                <input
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
                  className="min-h-11 w-full rounded-xl bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:text-sm"
                />
              )}
              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={busy}
                  className="min-h-11 gap-2 rounded-xl px-5 sm:min-h-9"
                >
                  {busy && <Loader2 className="size-4 animate-spin" />}
                  Index
                </Button>
              </div>
            </form>
          )}
        </div>
      )}

      {composerOpen && tab === "QA" && (
        <form
          onSubmit={(event) => void handleSaveQa(event)}
          className="mt-4 space-y-3 rounded-2xl bg-surface-subtle p-4 sm:p-5"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-foreground">
              {editingQaId ? "Edit Q&A" : "New Q&A"}
            </span>
            <button
              type="button"
              aria-label="Close"
              onClick={() => {
                resetQaForm();
                setComposerOpen(false);
              }}
              className="flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>
          <input
            type="text"
            required
            placeholder="Question"
            value={qaQuestion}
            onChange={(event) => setQaQuestion(event.target.value)}
            className="min-h-11 w-full rounded-xl bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:text-sm"
          />
          <textarea
            required
            rows={4}
            placeholder="Answer"
            value={qaAnswer}
            onChange={(event) => setQaAnswer(event.target.value)}
            className="w-full rounded-xl bg-background px-3.5 py-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:text-sm"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              placeholder="Category"
              value={qaCategory}
              onChange={(event) => setQaCategory(event.target.value)}
              className="min-h-10 w-44 rounded-xl bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            />
            <Button
              type="submit"
              disabled={busy}
              className="min-h-11 gap-2 rounded-xl px-5 sm:min-h-9"
            >
              {busy && <Loader2 className="size-4 animate-spin" />}
              Save
            </Button>
          </div>
        </form>
      )}

      {/* Sources List */}
      {tab === "SOURCES" && (
        <div className="mt-4 space-y-1">
          {data.documents.length === 0 ? (
            <div className="rounded-2xl bg-surface-subtle px-5 py-10 text-center text-sm text-muted-foreground">
              No sources indexed.
            </div>
          ) : (
            data.documents.map((doc) => {
              const isUrl = doc.sourceType === "URL" || doc.sourceType === "SITEMAP";
              return (
                <div
                  key={doc.id}
                  className="flex flex-col gap-2 rounded-2xl px-3 py-3 transition-colors duration-150 ease-out hover:bg-surface-subtle sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {isUrl ? (
                      <Globe className="size-4 shrink-0 text-muted-foreground" />
                    ) : (
                      <FileText className="size-4 shrink-0 text-muted-foreground" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">
                        {doc.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2.5 text-xs text-muted-foreground">
                        <span>{doc.sourceType}</span>
                        <span className="tabular-nums">{doc.chunkCount} chunks</span>
                        <span>{formatShortDate(doc.lastSyncedAt ?? doc.updatedAt)}</span>
                        {doc.status !== "READY" && (
                          <span
                            className={cn(
                              "font-medium",
                              doc.status === "FAILED" ? "text-destructive" : "text-foreground",
                            )}
                          >
                            {doc.status}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {doc.sourceType === "URL" && (
                      <button
                        type="button"
                        aria-label={`Sync ${doc.title}`}
                        disabled={syncingId === doc.id}
                        onClick={() => void handleResync(doc.id)}
                        className="flex min-h-10 min-w-10 items-center justify-center rounded-lg text-muted-foreground transition-[background-color,color] duration-150 ease-out hover:bg-background hover:text-foreground sm:min-h-8 sm:min-w-8"
                      >
                        <RefreshCw
                          className={cn("size-4", syncingId === doc.id && "animate-spin")}
                        />
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`Delete ${doc.title}`}
                      onClick={() =>
                        setPendingConfirm({
                          kind: "source",
                          id: doc.id,
                          title: "Remove this source?",
                          description: "The agent will stop using this source for answers.",
                        })
                      }
                      className="flex min-h-10 min-w-10 items-center justify-center rounded-lg text-muted-foreground transition-[background-color,color] duration-150 ease-out hover:bg-background hover:text-destructive sm:min-h-8 sm:min-w-8"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Q&A List */}
      {tab === "QA" && (
        <div className="mt-4 space-y-2">
          {data.qaPairs.length === 0 ? (
            <div className="rounded-2xl bg-surface-subtle px-5 py-10 text-center text-sm text-muted-foreground">
              No Q&A pairs yet.
            </div>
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
                  <p className="mt-1 text-sm text-muted-foreground">{item.answer}</p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleToggleQa(item)}
                    className={cn(
                      "min-h-9 rounded-lg px-2.5 text-xs font-medium transition-[background-color,color] duration-150 ease-out",
                      item.enabled
                        ? "bg-primary/12 text-primary"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {item.enabled ? "On" : "Off"}
                  </button>
                  <button
                    type="button"
                    aria-label="Edit Q&A"
                    onClick={() => startEditQa(item)}
                    className="flex min-h-10 min-w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-background hover:text-foreground sm:min-h-8 sm:min-w-8"
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete Q&A"
                    onClick={() =>
                      setPendingConfirm({
                        kind: "qa",
                        id: item.id,
                        title: "Delete this Q&A pair?",
                        description:
                          "This question and answer will be removed from the knowledge base.",
                      })
                    }
                    className="flex min-h-10 min-w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-background hover:text-destructive sm:min-h-8 sm:min-w-8"
                  >
                    <Trash2 className="size-4" />
                  </button>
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
