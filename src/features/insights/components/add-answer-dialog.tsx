import { useState } from "react";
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
import { createAnswerFromGap } from "@/features/insights/server-fn";
import { hashKnowledgeGapQuestionClient, INSIGHTS_QUERY_KEY } from "@/features/insights/utils";

const FIELD_CLASS = "min-h-11 w-full rounded-xl px-3.5 text-base sm:text-sm";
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

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedQuestion = question.trim();
    const trimmedAnswer = answer.trim();
    if (trimmedQuestion.length < 3 || trimmedAnswer.length < 3) return;

    try {
      const questionHash = await hashKnowledgeGapQuestionClient(gapQuestion);
      mutation.mutate({
        questionHash,
        question: trimmedQuestion,
        answer: trimmedAnswer,
        category: category.trim() || "INSIGHTS",
      });
    } catch {
      toast.error("Could not prepare the answer.");
    }
  }

  const canSave = !mutation.isPending && answer.trim().length >= 3 && question.trim().length >= 3;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="gap-4 rounded-2xl bg-popover p-5 shadow-none ring-0 sm:max-w-md"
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
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close"
            onClick={onClose}
            className="size-11 shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground sm:size-9"
          >
            <X className="size-4" />
          </Button>
        </DialogHeader>
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-3">
          <div>
            <Label htmlFor="gap-answer-question" className={LABEL_CLASS}>
              Question
            </Label>
            <Textarea
              id="gap-answer-question"
              required
              rows={2}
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
              id="gap-answer-body"
              required
              rows={4}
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
              placeholder="Insights"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className={FIELD_CLASS}
            />
          </div>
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
              {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
