"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Loader2, Search, X } from "@/components/icons";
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
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { listLeads, mergeLeads, type LeadRow } from "@/features/leads/server-fn";
import { cn } from "@/lib/utils";

export function MergeLeadsDialog({
  open,
  onOpenChange,
  currentLead,
  onMerged,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentLead: Pick<LeadRow, "id" | "name" | "email" | "phone">;
  onMerged: () => void;
}) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mergeIntoSelected, setMergeIntoSelected] = useState(false);

  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["leads", "list", "merge", search.trim()],
    queryFn: () => listLeads({ data: { search: search.trim() || undefined } }),
    enabled: open,
    placeholderData: (previous) => previous,
  });

  const candidates = (data?.rows ?? []).filter((row) => row.id !== currentLead.id);
  const selected = candidates.find((row) => row.id === selectedId) ?? null;
  const source = mergeIntoSelected ? currentLead : selected;
  const target = mergeIntoSelected ? selected : currentLead;

  const mutation = useMutation({
    mutationFn: () => {
      if (!selected || !source || !target) throw new Error("Select a contact first.");
      return mergeLeads({
        data: {
          sourceContactId: source.id,
          targetContactId: target.id,
        },
      });
    },
    onSuccess: async () => {
      toast.success("Contacts merged.");
      await queryClient.invalidateQueries({ queryKey: ["leads"] });
      handleOpenChange(false);
      onMerged();
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not merge contacts.");
    },
  });

  function handleOpenChange(next: boolean) {
    if (!next) {
      setSearch("");
      setSelectedId(null);
      setMergeIntoSelected(false);
    }
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="gap-4 rounded-xl bg-popover p-6 sm:max-w-md"
      >
        <DialogHeader className="flex-row items-center justify-between gap-3 space-y-0">
          <div className="min-w-0">
            <DialogTitle className="font-display text-base font-semibold text-foreground">
              Merge contact
            </DialogTitle>
            <DialogDescription className="truncate text-xs text-muted-foreground">
              {currentLead.name}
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
                  onClick={() => handleOpenChange(false)}
                  className="size-11 shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring sm:size-9"
                >
                  <X className="size-4" aria-hidden="true" />
                </Button>
              }
            />
            <TooltipContent side="bottom">Close</TooltipContent>
          </Tooltip>
        </DialogHeader>

        <div className="space-y-3">
          <label
            htmlFor="merge-leads-search-input"
            className="flex min-h-11 cursor-text items-center gap-2 rounded-xl bg-muted px-3 transition-[box-shadow] duration-150 ease-out focus-within:ring-2 focus-within:ring-ring sm:min-h-10"
          >
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <Input
              id="merge-leads-search-input"
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setSelectedId(null);
              }}
              placeholder="Search contacts"
              aria-label="Search contacts to merge"
              className="h-auto min-h-11 min-w-0 flex-1 border-0 bg-transparent p-0 text-base shadow-none focus-visible:ring-0 sm:min-h-10 sm:text-sm"
            />
          </label>

          <div className="max-h-56 space-y-1 overflow-y-auto">
            {isError && candidates.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <p className="text-sm font-medium text-foreground">Could not load contacts.</p>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => void refetch()}
                  className="mt-2 min-h-11 px-4 text-xs font-medium focus-visible:ring-ring sm:min-h-9"
                >
                  Try again
                </Button>
              </div>
            ) : isFetching && candidates.length === 0 ? (
              <div className="flex items-center justify-center py-6 text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span className="sr-only">Searching contacts</span>
              </div>
            ) : candidates.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                {search.trim() ? "No matching contacts." : "No other contacts."}
              </p>
            ) : (
              candidates.map((lead) => {
                const active = selectedId === lead.id;
                return (
                  <Button
                    key={lead.id}
                    type="button"
                    variant="ghost"
                    aria-pressed={active}
                    onClick={() => setSelectedId(lead.id)}
                    className={cn(
                      "flex h-auto min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left font-normal whitespace-normal transition-[background-color,transform] duration-150 ease-out focus-visible:ring-ring active:scale-[0.99]",
                      active ? "bg-accent text-foreground hover:bg-accent" : "hover:bg-muted",
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-foreground">
                        {lead.name}
                      </span>
                      {(lead.email || lead.phone) && (
                        <span className="block truncate text-xs text-muted-foreground">
                          {lead.email || lead.phone}
                        </span>
                      )}
                    </span>
                    {active && (
                      <span className="shrink-0 text-xs font-medium text-muted-foreground">
                        Selected
                      </span>
                    )}
                  </Button>
                );
              })
            )}
          </div>

          <div className="flex min-h-11 items-center justify-between gap-3">
            <Label htmlFor="merge-into-selected" className="text-sm font-medium text-foreground">
              Merge this contact into another
            </Label>
            <Switch
              id="merge-into-selected"
              checked={mergeIntoSelected}
              disabled={!selected}
              onCheckedChange={setMergeIntoSelected}
            />
          </div>

          <div className="rounded-lg bg-muted px-3 py-3 text-xs">
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Source</span>
              <span className="truncate font-medium text-foreground">{source?.name ?? "-"}</span>
            </div>
            <div className="mt-1 flex justify-between gap-3">
              <span className="text-muted-foreground">Target</span>
              <span className="truncate font-medium text-foreground">{target?.name ?? "-"}</span>
            </div>
          </div>

          <DialogFooter className="pt-1">
            <Button
              type="button"
              variant="secondary"
              disabled={mutation.isPending}
              onClick={() => handleOpenChange(false)}
              className="min-h-11 px-4 text-sm focus-visible:ring-ring sm:min-h-10"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!selected || mutation.isPending}
              aria-busy={mutation.isPending}
              onClick={() => mutation.mutate()}
              className="min-h-11 gap-2 px-6 text-sm focus-visible:ring-ring sm:min-h-10"
            >
              {mutation.isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              Merge
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
