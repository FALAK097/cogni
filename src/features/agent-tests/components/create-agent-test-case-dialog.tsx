"use client";

import { useId, useState, type FormEvent } from "react";
import { AlertCircle, FileText, Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useKnowledgeBaseSources, useSaveAgentTestCase, type AgentTestCase } from "@/hooks/query";
import {
  type AgentTestExpectedOutcome,
  buildAgentTestCaseFromQuestion,
} from "@/features/agent-tests/input";
import { useToast } from "@/components/ui/use-toast";

export type CreateAgentTestCaseDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultPrompt?: string;
  defaultTitle?: string;
  defaultExpectedOutcome?: AgentTestExpectedOutcome;
  defaultExpectedSourceIds?: string[];
  contextLabel?: string;
  onCreated?: (testCase: AgentTestCase) => void;
};

export function CreateAgentTestCaseDialog({
  open,
  onOpenChange,
  defaultPrompt = "",
  defaultTitle = "",
  defaultExpectedOutcome = "grounded_answer",
  defaultExpectedSourceIds = [],
  contextLabel,
  onCreated,
}: CreateAgentTestCaseDialogProps) {
  const { toast } = useToast();
  const saveCase = useSaveAgentTestCase();

  const titleId = useId();
  const promptId = useId();
  const outcomeId = useId();

  const initialDraft = buildAgentTestCaseFromQuestion(defaultPrompt, {
    title: defaultTitle,
    expectedOutcome: defaultExpectedOutcome,
    expectedSourceIds: defaultExpectedSourceIds,
  });

  const [title, setTitle] = useState(initialDraft.title);
  const [prompt, setPrompt] = useState(initialDraft.prompt);
  const [expectedOutcome, setExpectedOutcome] = useState<AgentTestExpectedOutcome>(
    initialDraft.expectedOutcome,
  );
  const [expectedSourceIds, setExpectedSourceIds] = useState<string[]>(
    initialDraft.expectedSourceIds,
  );
  const [error, setError] = useState<string | null>(null);

  const sourcesQuery = useKnowledgeBaseSources(null, {
    enabled: open && expectedOutcome === "grounded_answer",
  });

  const readySources = (sourcesQuery.data?.sources ?? []).filter(
    (source) => source.status === "ready",
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt) {
      setError("Please enter a question or prompt for this test case.");
      return;
    }

    const payload = buildAgentTestCaseFromQuestion(trimmedPrompt, {
      title: title.trim(),
      expectedOutcome,
      expectedSourceIds: expectedOutcome === "grounded_answer" ? expectedSourceIds : [],
    });

    try {
      const saved = await saveCase.mutateAsync(payload);
      toast.success("Test case saved to Agent suite", {
        description: "You can run this test against your draft agent in Agent > Test.",
      });
      onCreated?.(saved);
      onOpenChange(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to create agent test case.");
    }
  }

  const isOutcomeGrounded = expectedOutcome === "grounded_answer";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Create agent test case</DialogTitle>
          {contextLabel ? (
            <DialogDescription>Source inquiry: {contextLabel}</DialogDescription>
          ) : null}
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {error ? (
            <div
              role="alert"
              className="flex items-center gap-2 border-l-2 border-destructive pl-3 py-1 text-xs text-destructive"
            >
              <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor={titleId}>Test title</Label>
            <Input
              id={titleId}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Return policy timeline"
              maxLength={80}
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between">
              <Label htmlFor={promptId}>Question / prompt</Label>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {prompt.length}/1000
              </span>
            </div>
            <Textarea
              id={promptId}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="What question should the agent be tested with?"
              className="min-h-24 leading-relaxed"
              maxLength={1_000}
              required
            />
            <p className="text-xs text-muted-foreground">
              Remove names, email addresses, account numbers, and other private visitor details
              before saving.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={outcomeId}>Expected behavior</Label>
            <Select
              value={expectedOutcome}
              onValueChange={(val) => {
                if (val === "grounded_answer" || val === "no_evidence" || val === "human_handoff") {
                  setExpectedOutcome(val);
                }
              }}
            >
              <SelectTrigger id={outcomeId}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="grounded_answer">Grounded answer</SelectItem>
                <SelectItem value="no_evidence">No evidence fallback</SelectItem>
                <SelectItem value="human_handoff">Human handoff</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isOutcomeGrounded ? (
            <div className="space-y-2 border-t border-border pt-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-medium">Required sources (optional)</Label>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {expectedSourceIds.length}/4
                </span>
              </div>

              {sourcesQuery.isLoading ? (
                <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
                  <Loader2 className="size-3.5 motion-safe:animate-spin" aria-hidden="true" />
                  Loading sources…
                </div>
              ) : readySources.length === 0 ? (
                <p className="py-1 text-xs text-muted-foreground">No indexed sources yet.</p>
              ) : (
                <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-input p-2">
                  {readySources.map((source) => {
                    const isChecked = expectedSourceIds.includes(source.id);
                    const isDisabled = !isChecked && expectedSourceIds.length >= 4;
                    return (
                      <label
                        key={source.id}
                        className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-muted/50"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={isDisabled}
                          onChange={(e) => {
                            if (e.target.checked) {
                              if (expectedSourceIds.length < 4) {
                                setExpectedSourceIds((prev) => [...prev, source.id]);
                              }
                            } else {
                              setExpectedSourceIds((prev) => prev.filter((id) => id !== source.id));
                            }
                          }}
                          className="size-3.5 rounded border-border text-primary accent-primary"
                        />
                        <FileText
                          className="size-3.5 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span className="truncate text-foreground">{source.displayName}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saveCase.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saveCase.isPending || !prompt.trim()}>
              {saveCase.isPending ? (
                <Loader2 className="mr-2 size-3.5 motion-safe:animate-spin" aria-hidden="true" />
              ) : null}
              Save test case
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
