import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Loader2, X } from "@/components/icons";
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
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { createAnswerFromGap } from "@/features/insights/server-fn";
import { hashKnowledgeGapQuestionClient, INSIGHTS_QUERY_KEY } from "@/features/insights/utils";

const FIELD_CLASS = "min-h-11 w-full rounded-lg px-3 text-base sm:text-sm";
const LABEL_CLASS = "mb-1.5 text-xs font-medium text-muted-foreground";

type AnswerInput = {
  questionHash: string;
  question: string;
  answer: string;
  category: string;
};

export function AddAnswerDialog({
  gapQuestion,
  onClose,
}: {
  gapQuestion: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const answerRef = useRef<HTMLTextAreaElement>(null);
  const [question, setQuestion] = useState(gapQuestion);
  const [answer, setAnswer] = useState("");
  const [category, setCategory] = useState("INSIGHTS");

  const mutation = useMutation({
    mutationFn: (input: AnswerInput) => createAnswerFromGap({ data: input }),
    onSuccess: async () => {
      toast.success("Answer added.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: INSIGHTS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ["knowledge"] }),
      ]);
      onClose();
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not add answer.");
    },
  });

  const trimmedCategory = category.trim();
  const categoryValid = trimmedCategory.length === 0 || trimmedCategory.length >= 2;
  const canSave =
    !mutation.isPending &&
    answer.trim().length >= 3 &&
    question.trim().length >= 3 &&
    categoryValid;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedQuestion = question.trim();
    const trimmedAnswer = answer.trim();
    if (trimmedQuestion.length < 3 || trimmedAnswer.length < 3) return;
    if (!categoryValid) return;

    try {
      const questionHash = await hashKnowledgeGapQuestionClient(gapQuestion);
      mutation.mutate({
        questionHash,
        question: trimmedQuestion,
        answer: trimmedAnswer,
        category: trimmedCategory || "INSIGHTS",
      });
    } catch {
      toast.error("Could not prepare the answer.");
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !mutation.isPending) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        initialFocus={answerRef}
        className="max-h-[90dvh] gap-4 overflow-y-auto rounded-2xl bg-popover p-5 ring-0 sm:max-w-md"
      >
        <DialogHeader className="flex-row items-center justify-between gap-3 space-y-0">
          <div className="min-w-0">
            <DialogTitle className="font-display text-base font-semibold text-foreground">
              Add answer
            </DialogTitle>
            <DialogDescription className="sr-only">
              Save an answer to the knowledge base for this unanswered question.
            </DialogDescription>
          </div>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Close"
                  disabled={mutation.isPending}
                  onClick={onClose}
                  className="size-11 shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground sm:size-9"
                >
                  <X className="size-4" aria-hidden="true" />
                </Button>
              }
            />
            <TooltipContent side="top">Close</TooltipContent>
          </Tooltip>
        </DialogHeader>
        <form
          aria-busy={mutation.isPending || undefined}
          onSubmit={(event) => void handleSubmit(event)}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="gap-answer-question" className={LABEL_CLASS}>
              Question
            </Label>
            <Textarea
              id="gap-answer-question"
              required
              rows={2}
              maxLength={1000}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              className={FIELD_CLASS}
            />
          </div>
          <div>
            <Label htmlFor="gap-answer-body" className={LABEL_CLASS}>
              Answer
            </Label>
            <Textarea
              ref={answerRef}
              id="gap-answer-body"
              required
              rows={4}
              maxLength={4000}
              placeholder="Write the answer customers should receive"
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              className={FIELD_CLASS}
            />
          </div>
          <div>
            <Label htmlFor="gap-answer-category" className={LABEL_CLASS}>
              Category
            </Label>
            <Input
              id="gap-answer-category"
              type="text"
              maxLength={40}
              placeholder="Insights"
              aria-invalid={!categoryValid || undefined}
              aria-describedby={!categoryValid ? "gap-answer-category-error" : undefined}
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className={FIELD_CLASS}
            />
            {!categoryValid && (
              <p
                id="gap-answer-category-error"
                role="alert"
                className="mt-1 text-xs text-destructive"
              >
                Category must be at least 2 characters.
              </p>
            )}
          </div>
          {mutation.isError && (
            <p role="alert" className="text-xs text-destructive">
              {mutation.error instanceof Error ? mutation.error.message : "Could not add answer."}
            </p>
          )}
          <DialogFooter className="pt-1">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={mutation.isPending}
              className="min-h-11 px-4 text-sm font-medium sm:min-h-10"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!canSave}
              className="min-h-11 gap-1.5 px-4 text-sm font-medium sm:min-h-10"
            >
              {mutation.isPending && (
                <Loader2
                  className="size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              )}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
