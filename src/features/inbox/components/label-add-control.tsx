import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Plus } from "@/components/icons";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import { inboxKeys } from "../query";
import { listWorkspaceLabels, updateConversationLabel } from "../server-fn";

export function LabelAddControl({
  conversationId,
  existingLabels,
}: {
  conversationId: string;
  existingLabels: string[];
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const labelsQuery = useQuery({
    queryKey: inboxKeys.labels(),
    queryFn: () => listWorkspaceLabels(),
    staleTime: 30_000,
  });

  const addMutation = useMutation({
    mutationFn: (label: string) =>
      updateConversationLabel({ data: { conversationId, label, action: "add" } }),
    onSuccess: async () => {
      setValue("");
      setOpen(false);
      toast.success("Label added.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: inboxKeys.detail(conversationId) }),
        queryClient.invalidateQueries({ queryKey: inboxKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: inboxKeys.labels() }),
      ]);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not add label.");
    },
  });

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    }
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const existing = new Set(existingLabels);
  const suggestions = (labelsQuery.data ?? []).filter((label) => !existing.has(label)).slice(0, 8);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const label = value.trim();
    if (!label || addMutation.isPending) return;
    addMutation.mutate(label);
  }

  function addSuggestion(label: string) {
    if (addMutation.isPending) return;
    addMutation.mutate(label);
  }

  return (
    <div ref={containerRef} className="relative">
      <Tooltip>
        <TooltipTrigger
          render={
            <button
              ref={triggerRef}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={open}
              aria-label="Add label"
              onClick={() => setOpen((previous) => !previous)}
              className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-full px-2 text-[11px] font-medium text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-muted/60 hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:active:scale-100 md:min-h-7"
            >
              <Plus className="size-3" aria-hidden="true" />
              Label
            </button>
          }
        />
        <TooltipContent side="top">Add label</TooltipContent>
      </Tooltip>

      {open && (
        <dialog
          open
          data-inbox-overlay="true"
          aria-label="Add label"
          className="absolute top-full right-auto left-0 z-40 m-0 mt-1.5 w-64 max-w-[calc(100vw-2rem)] rounded-xl border-0 bg-muted p-2 shadow-none"
        >
          <form onSubmit={submit} className="flex items-center gap-1.5">
            <Input
              ref={inputRef}
              type="text"
              value={value}
              maxLength={32}
              onChange={(event) => setValue(event.target.value)}
              placeholder="Add label"
              aria-label="New label"
              className="h-11 min-h-11 min-w-0 flex-1 rounded-xl border-0 bg-background px-3 text-base text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring md:h-9 md:min-h-9 md:text-sm"
            />
            <button
              type="submit"
              disabled={!value.trim() || addMutation.isPending}
              className="min-h-11 shrink-0 cursor-pointer rounded-full bg-primary px-3 text-xs font-medium text-primary-foreground transition-[background-color,transform,opacity] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:active:scale-100 md:min-h-9"
            >
              Add
            </button>
          </form>

          {suggestions.length > 0 && (
            <div className="chat-scrollbar mt-1.5 max-h-44 overflow-y-auto">
              {suggestions.map((label) => (
                <button
                  key={label}
                  type="button"
                  disabled={addMutation.isPending}
                  onClick={() => addSuggestion(label)}
                  className="flex min-h-11 w-full cursor-pointer items-center rounded-lg px-2.5 text-left text-xs font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-background active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:active:scale-100 md:min-h-8"
                >
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>
          )}
        </dialog>
      )}
    </div>
  );
}
