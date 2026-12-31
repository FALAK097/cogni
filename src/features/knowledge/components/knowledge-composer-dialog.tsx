import { useRef, useState } from "react";
import { toast } from "sonner";

import { FileUp, Loader2, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  addTextSource,
  addUrlSource,
  uploadFileSource,
  upsertQaPair,
  type KnowledgeQaRow,
} from "@/features/knowledge/server-fn";
import { cn } from "@/lib/utils";

import { readFileAsBase64, SOURCE_MODES, type SourceMode } from "./knowledge-utils";

const INPUT_CLASS =
  "h-11 min-h-11 w-full rounded-xl border-0 bg-muted px-3 text-base text-foreground shadow-none sm:h-10 sm:min-h-10 sm:text-sm";
const TEXTAREA_CLASS =
  "min-h-24 w-full rounded-xl border-0 bg-muted px-3 py-2 text-base text-foreground shadow-none sm:text-sm";
const LABEL_CLASS = "text-xs font-medium text-muted-foreground";
const MODE_TAB_CLASS =
  "min-h-11 rounded-full px-3 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] sm:min-h-9";

export function KnowledgeComposerDialog({
  open,
  mode,
  initialSourceMode,
  editingQa,
  qaPairs,
  qaCategories,
  onOpenChange,
  onSwitchMode,
  refresh,
}: {
  open: boolean;
  mode: "SOURCE" | "QA";
  initialSourceMode: SourceMode;
  editingQa: KnowledgeQaRow | null;
  qaPairs: KnowledgeQaRow[];
  qaCategories: string[];
  onOpenChange: (open: boolean) => void;
  onSwitchMode: (mode: "SOURCE" | "QA") => void;
  refresh: () => Promise<void>;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cancelBatch = useRef(false);

  const [sourceMode, setSourceMode] = useState<SourceMode>(initialSourceMode);
  const [urlInput, setUrlInput] = useState("");
  const [titleInput, setTitleInput] = useState("");
  const [textContent, setTextContent] = useState("");
  const [uploadProgress, setUploadProgress] = useState("");
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [qaQuestion, setQaQuestion] = useState(editingQa?.question ?? "");
  const [qaAnswer, setQaAnswer] = useState(editingQa?.answer ?? "");
  const [qaCategory, setQaCategory] = useState(editingQa?.category ?? "GENERAL");
  const [qaEnabled, setQaEnabled] = useState(editingQa?.enabled ?? true);

  function closeDialog() {
    if (busy) return;
    setComposerError(null);
    setUploadErrors([]);
    setUploadProgress("");
    onOpenChange(false);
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
        toast.success(result.refreshed ? "Source refreshed." : "Source indexed.");
        if (result.warning) toast.warning(result.warning);
      } else if (sourceMode === "TEXT") {
        await addTextSource({
          data: {
            title: trimmedTitle,
            content: textContent.trim(),
          },
        });
        toast.success("Note indexed.");
      }
      await refresh();
      onOpenChange(false);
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
      if (indexed === files.length) onOpenChange(false);
    } finally {
      setBusy(false);
      setUploadProgress("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleSaveQa(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setComposerError(null);
    const question = qaQuestion.trim();
    const answer = qaAnswer.trim();
    const rawCategory = qaCategory.trim();
    if (!question || question.length < 3) {
      const message = "Question must be at least 3 characters.";
      setComposerError(message);
      toast.error(message);
      return;
    }
    if (!answer || answer.length < 3) {
      const message = "Answer must be at least 3 characters.";
      setComposerError(message);
      toast.error(message);
      return;
    }
    if (rawCategory && rawCategory.length < 2) {
      const message = "Category must be at least 2 characters.";
      setComposerError(message);
      toast.error(message);
      return;
    }
    const category = rawCategory ? rawCategory.toUpperCase() : "GENERAL";
    const duplicate = qaPairs.some(
      (item) =>
        item.id !== editingQa?.id && item.question.trim().toLowerCase() === question.toLowerCase(),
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
          id: editingQa?.id ?? undefined,
          question,
          answer,
          category,
          enabled: qaEnabled,
        },
      });
      await refresh();
      toast.success(editingQa ? "Q&A updated." : "Q&A saved.");
      onOpenChange(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save Q&A.";
      setComposerError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) closeDialog();
        else onOpenChange(true);
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-h-[90dvh] gap-6 overflow-y-auto sm:max-w-xl"
      >
        <div className="flex items-center justify-between gap-3">
          <DialogTitle>
            {mode === "QA" ? (editingQa ? "Edit Q&A" : "Add Q&A") : "Add source"}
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
                  onClick={closeDialog}
                  className="size-11 shrink-0 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground sm:size-9"
                >
                  <X className="size-4" aria-hidden="true" />
                </Button>
              }
            />
            <TooltipContent side="top">Close</TooltipContent>
          </Tooltip>
        </div>

        {mode === "SOURCE" && (
          <div className="flex flex-col gap-4">
            <div className="inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-full bg-muted p-1">
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setComposerError(null);
                  setUploadErrors([]);
                  onSwitchMode("QA");
                }}
                className={cn(
                  MODE_TAB_CLASS,
                  "text-muted-foreground hover:bg-transparent hover:text-foreground",
                )}
              >
                Q&amp;A
              </Button>
              {SOURCE_MODES.map((entry) => {
                const active = sourceMode === entry.value;
                return (
                  <Button
                    key={entry.value}
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    aria-pressed={active}
                    onClick={() => {
                      setSourceMode(entry.value);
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
                    {entry.label}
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
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <FileUp className="size-4" aria-hidden="true" />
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
              <form onSubmit={(event) => void handleAddSourceSubmit(event)} className="space-y-4">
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
                    onClick={closeDialog}
                    className="min-h-11 rounded-full px-4 text-sm sm:min-h-10"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={busy}
                    className="min-h-11 gap-2 rounded-full px-6 text-sm sm:min-h-10"
                  >
                    {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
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

        {mode === "QA" && (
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
                onClick={closeDialog}
                className="min-h-11 rounded-full px-4 text-sm sm:min-h-10"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={busy}
                className="min-h-11 gap-2 rounded-full px-6 text-sm sm:min-h-10"
              >
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                Save
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
