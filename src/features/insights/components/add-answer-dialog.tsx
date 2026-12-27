import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createAnswerFromGap } from "@/features/insights/server-fn";
import { hashKnowledgeGapQuestionClient, INSIGHTS_QUERY_KEY } from "@/features/insights/utils";

const FIELD_CLASS =
  "min-h-11 w-full rounded-xl border-0 bg-muted px-3.5 py-2.5 text-base text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring sm:text-sm";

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

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="gap-4 bg-popover shadow-none ring-0 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add answer</DialogTitle>
        </DialogHeader>
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-3">
          <div className="space-y-1.5">
            <Label
              htmlFor="gap-answer-question"
              className="text-xs font-medium text-muted-foreground"
            >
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
          <div className="space-y-1.5">
            <Label htmlFor="gap-answer-body" className="text-xs font-medium text-muted-foreground">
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
          <div className="space-y-1.5">
            <Label
              htmlFor="gap-answer-category"
              className="text-xs font-medium text-muted-foreground"
            >
              Category
            </Label>
            <Input
              id="gap-answer-category"
              type="text"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className={FIELD_CLASS}
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={mutation.isPending}
              className="min-h-11 rounded-xl bg-muted px-4 text-sm font-medium text-foreground hover:bg-accent sm:min-h-9"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                mutation.isPending || answer.trim().length < 3 || question.trim().length < 3
              }
              className="min-h-11 gap-1.5 rounded-xl px-4 text-sm font-medium sm:min-h-9"
            >
              {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
              Save
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
