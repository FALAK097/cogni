import { useState } from "react";

import { X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { KnowledgeQaRow } from "@/features/knowledge/server-fn";
import { cn } from "@/lib/utils";

import {
  QaComposerForm,
  SourceFileUploadPanel,
  SourceUrlTextForm,
} from "./knowledge-composer-forms";
import { SOURCE_MODES, type SourceMode } from "./knowledge-utils";

const MODE_TAB_CLASS =
  "min-h-11 rounded-full px-3 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] sm:min-h-9";

function dialogTitle(mode: "SOURCE" | "QA", editingQa: KnowledgeQaRow | null): string {
  if (mode === "SOURCE") return "Add source";
  return editingQa ? "Edit Q&A" : "Add Q&A";
}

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
  const [sourceMode, setSourceMode] = useState<SourceMode>(initialSourceMode);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function closeDialog() {
    if (busy) return;
    setComposerError(null);
    onOpenChange(false);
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
          <DialogTitle>{dialogTitle(mode, editingQa)}</DialogTitle>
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

        {mode === "SOURCE" ? (
          <div className="flex flex-col gap-4">
            <div className="inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-full bg-muted p-1">
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setComposerError(null);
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
              <>
                <SourceFileUploadPanel
                  busy={busy}
                  onBusyChange={setBusy}
                  onErrorChange={setComposerError}
                  onClose={() => onOpenChange(false)}
                  refresh={refresh}
                />
                {composerError && (
                  <p
                    role="alert"
                    className="rounded-xl bg-destructive-muted px-3 py-2 text-xs break-words text-destructive-foreground"
                  >
                    {composerError}
                  </p>
                )}
              </>
            ) : (
              <SourceUrlTextForm
                sourceMode={sourceMode}
                busy={busy}
                error={composerError}
                onBusyChange={setBusy}
                onErrorChange={setComposerError}
                onCancel={closeDialog}
                onSuccess={() => onOpenChange(false)}
                refresh={refresh}
              />
            )}
          </div>
        ) : (
          <QaComposerForm
            editingQa={editingQa}
            qaPairs={qaPairs}
            qaCategories={qaCategories}
            busy={busy}
            error={composerError}
            onBusyChange={setBusy}
            onErrorChange={setComposerError}
            onCancel={closeDialog}
            onSuccess={() => onOpenChange(false)}
            refresh={refresh}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
