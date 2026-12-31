import { useRef, useState } from "react";
import { toast } from "sonner";

import { FileUp, Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  addTextSource,
  addUrlSource,
  uploadFileSource,
  upsertQaPair,
  type KnowledgeQaRow,
} from "@/features/knowledge/server-fn";

import { readFileAsBase64, type SourceMode } from "./knowledge-utils";

const INPUT_CLASS =
  "h-11 min-h-11 w-full rounded-xl border-0 bg-muted px-3 text-base text-foreground shadow-none sm:h-10 sm:min-h-10 sm:text-sm";
const TEXTAREA_CLASS =
  "min-h-24 w-full rounded-xl border-0 bg-muted px-3 py-2 text-base text-foreground shadow-none sm:text-sm";
const LABEL_CLASS = "text-xs font-medium text-muted-foreground";

type UploadErrorItem = { id: string; text: string };

function resolveUploadMimeType(fileName: string): string | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".docx")) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  if (lower.endsWith(".txt") || lower.endsWith(".md")) return "text/plain";
  return null;
}

async function uploadSingleFile(file: File): Promise<string | undefined> {
  if (!file.size || file.size > 5 * 1024 * 1024) {
    throw new Error("Choose a nonempty file up to 5 MB.");
  }
  const mimeType = resolveUploadMimeType(file.name);
  if (!mimeType) throw new Error("Unsupported file type.");
  const base64 = await readFileAsBase64(file);
  const result = await uploadFileSource({
    data: { fileName: file.name, mimeType, base64 },
  });
  return result.warning ?? undefined;
}

export function SourceFileUploadPanel({
  busy,
  onBusyChange,
  onErrorChange,
  onClose,
  refresh,
}: {
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onErrorChange: (error: string | null) => void;
  onClose: () => void;
  refresh: () => Promise<void>;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cancelBatch = useRef(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [uploadErrors, setUploadErrors] = useState<UploadErrorItem[]>([]);

  async function handleFileUpload(list: FileList | null) {
    if (!list?.length || busy) return;
    const files = Array.from(list);
    cancelBatch.current = false;
    onBusyChange(true);
    onErrorChange(null);
    setUploadErrors([]);
    let indexed = 0;
    const errors: UploadErrorItem[] = [];

    async function uploadNext(index: number): Promise<void> {
      if (index >= files.length || cancelBatch.current) return;
      const file = files[index];
      if (!file) return;
      setUploadProgress(`Indexing ${index + 1} of ${files.length} · ${file.name}`);
      try {
        const warning = await uploadSingleFile(file);
        indexed += 1;
        if (warning) toast.warning(`${file.name}: ${warning}`);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Upload failed.";
        const text = `${file.name}: ${message}`;
        errors.push({ id: `${file.name}-${file.lastModified}-${index}`, text });
        toast.error(text);
      }
      return uploadNext(index + 1);
    }

    try {
      await uploadNext(0);
      if (errors.length) setUploadErrors(errors);
      await refresh();
      if (indexed) {
        toast.success(
          `Indexed ${indexed} of ${files.length} ${files.length === 1 ? "file" : "files"}.`,
        );
      }
      if (indexed === files.length) onClose();
    } finally {
      onBusyChange(false);
      setUploadProgress("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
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
          <output aria-live="polite" className="min-w-0 text-xs break-all text-foreground">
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
          {uploadErrors.map((entry) => (
            <li key={entry.id} className="break-words">
              {entry.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function validateSourceInput(
  sourceMode: Exclude<SourceMode, "FILE">,
  title: string,
  url: string,
  content: string,
): string | null {
  if (sourceMode === "URL" || sourceMode === "SITEMAP") {
    if (!url) return sourceMode === "SITEMAP" ? "Enter a sitemap URL." : "Enter a page URL.";
    return null;
  }
  if (!title) return "Enter a title.";
  if (title.length < 2) return "Title must be at least 2 characters.";
  if (content.length < 10) return "Add at least 10 characters of content.";
  return null;
}

export function SourceUrlTextForm({
  sourceMode,
  busy,
  error,
  onBusyChange,
  onErrorChange,
  onCancel,
  onSuccess,
  refresh,
}: {
  sourceMode: Exclude<SourceMode, "FILE">;
  busy: boolean;
  error: string | null;
  onBusyChange: (busy: boolean) => void;
  onErrorChange: (error: string | null) => void;
  onCancel: () => void;
  onSuccess: () => void;
  refresh: () => Promise<void>;
}) {
  const [urlInput, setUrlInput] = useState("");
  const [titleInput, setTitleInput] = useState("");
  const [textContent, setTextContent] = useState("");

  async function handleAction() {
    if (busy) return;
    onErrorChange(null);
    const trimmedTitle = titleInput.trim();
    const trimmedUrl = urlInput.trim();
    const trimmedText = textContent.trim();
    const validationError = validateSourceInput(sourceMode, trimmedTitle, trimmedUrl, trimmedText);
    if (validationError) {
      onErrorChange(validationError);
      toast.error(validationError);
      return;
    }

    onBusyChange(true);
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
      } else {
        await addTextSource({
          data: { title: trimmedTitle, content: trimmedText },
        });
        toast.success("Note indexed.");
      }
      await refresh();
      onSuccess();
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Could not add source.";
      onErrorChange(message);
      await refresh();
      toast.error(message);
    } finally {
      onBusyChange(false);
    }
  }

  return (
    <form action={handleAction} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="knowledge-title" className={LABEL_CLASS}>
          {sourceMode === "TEXT" ? "Title" : "Title (optional)"}
        </Label>
        <Input
          id="knowledge-title"
          type="text"
          placeholder={sourceMode === "TEXT" ? "Warranty policy" : "Label for this source"}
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
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-destructive-muted px-3 py-2 text-xs break-words text-destructive-foreground"
        >
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={onCancel}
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
  );
}

function validateQaInput(
  question: string,
  answer: string,
  rawCategory: string,
  qaPairs: KnowledgeQaRow[],
  editingId?: string,
): string | null {
  if (!question || question.length < 3) return "Question must be at least 3 characters.";
  if (!answer || answer.length < 3) return "Answer must be at least 3 characters.";
  if (rawCategory && rawCategory.length < 2) return "Category must be at least 2 characters.";
  const duplicate = qaPairs.some(
    (item) =>
      item.id !== editingId && item.question.trim().toLowerCase() === question.toLowerCase(),
  );
  return duplicate ? "This question already exists." : null;
}

export function QaComposerForm({
  editingQa,
  qaPairs,
  qaCategories,
  busy,
  error,
  onBusyChange,
  onErrorChange,
  onCancel,
  onSuccess,
  refresh,
}: {
  editingQa: KnowledgeQaRow | null;
  qaPairs: KnowledgeQaRow[];
  qaCategories: string[];
  busy: boolean;
  error: string | null;
  onBusyChange: (busy: boolean) => void;
  onErrorChange: (error: string | null) => void;
  onCancel: () => void;
  onSuccess: () => void;
  refresh: () => Promise<void>;
}) {
  const [qaQuestion, setQaQuestion] = useState(editingQa?.question ?? "");
  const [qaAnswer, setQaAnswer] = useState(editingQa?.answer ?? "");
  const [qaCategory, setQaCategory] = useState(editingQa?.category ?? "GENERAL");
  const [qaEnabled, setQaEnabled] = useState(editingQa?.enabled ?? true);

  async function handleAction() {
    if (busy) return;
    onErrorChange(null);
    const question = qaQuestion.trim();
    const answer = qaAnswer.trim();
    const rawCategory = qaCategory.trim();
    const validationError = validateQaInput(question, answer, rawCategory, qaPairs, editingQa?.id);
    if (validationError) {
      onErrorChange(validationError);
      toast.error(validationError);
      return;
    }

    const category = rawCategory ? rawCategory.toUpperCase() : "GENERAL";
    onBusyChange(true);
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
      onSuccess();
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Could not save Q&A.";
      onErrorChange(message);
      toast.error(message);
    } finally {
      onBusyChange(false);
    }
  }

  return (
    <form action={handleAction} className="space-y-4">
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
          <Label htmlFor="knowledge-qa-enabled" className="text-sm font-medium text-foreground">
            Enabled
          </Label>
          <Switch id="knowledge-qa-enabled" checked={qaEnabled} onCheckedChange={setQaEnabled} />
        </div>
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-destructive-muted px-3 py-2 text-xs break-words text-destructive-foreground"
        >
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={onCancel}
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
  );
}
