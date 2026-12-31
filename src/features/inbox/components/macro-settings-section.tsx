"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Loader2, Pencil, Plus, Trash2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SNOOZE_PRESET_OPTIONS, type SnoozePreset } from "@/features/conversations/snooze-schedule";
import { cn } from "@/lib/utils";

import {
  MACRO_PRIORITIES,
  hasMacroActions,
  summarizeMacroActions,
  type MacroActions,
  type MacroPriority,
} from "../macro-types";
import { inboxKeys } from "../query";
import { deleteMacro, listWorkspaceMacros, saveMacro } from "../server-fn";
import type { InboxMacro } from "../types";

type MacroFormState = {
  id: string | null;
  name: string;
  content: string;
  addLabels: string;
  removeLabels: string;
  priority: MacroPriority | "";
  snoozePreset: SnoozePreset | "";
  assignSelf: boolean;
  close: boolean;
  pauseAi: boolean;
};

const EMPTY_FORM: MacroFormState = {
  id: null,
  name: "",
  content: "",
  addLabels: "",
  removeLabels: "",
  priority: "",
  snoozePreset: "",
  assignSelf: false,
  close: false,
  pauseAi: false,
};

const FIELD_CLASS =
  "h-11 min-h-11 w-full rounded-xl border-0 bg-muted px-3 text-base text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-70 sm:text-sm";
const TEXTAREA_CLASS =
  "chat-scrollbar min-h-20 w-full resize-y rounded-xl border-0 bg-muted px-3 py-2 text-base text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring sm:text-sm";
const SELECT_TRIGGER_CLASS =
  "h-11 w-full min-w-0 rounded-xl border-0 bg-muted px-3 text-base shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-11 sm:text-sm";
const LABEL_CLASS = "mb-2 block text-xs font-medium text-muted-foreground";
const TOGGLE_CLASS =
  "min-h-11 rounded-full px-3 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-9";
const ICON_BUTTON_CLASS =
  "flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-accent hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100 sm:size-9";

const PRIORITY_OPTIONS = [
  { value: "", label: "No change" },
  ...MACRO_PRIORITIES.map((priority) => ({
    value: priority,
    label: priority.charAt(0) + priority.slice(1).toLowerCase(),
  })),
];
const SNOOZE_OPTIONS = [
  { value: "", label: "No change" },
  ...SNOOZE_PRESET_OPTIONS.map((option) => ({ value: option.value, label: option.label })),
];

function parseLabelsInput(value: string): string[] {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const part of value.split(",")) {
    const label = part.trim().toLowerCase();
    if (!label || label.length > 40 || seen.has(label)) continue;
    seen.add(label);
    labels.push(label);
    if (labels.length >= 10) break;
  }
  return labels;
}

function buildActions(form: MacroFormState): MacroActions {
  const actions: MacroActions = {};
  const addLabels = parseLabelsInput(form.addLabels);
  if (addLabels.length > 0) actions.addLabels = addLabels;
  const removeLabels = parseLabelsInput(form.removeLabels);
  if (removeLabels.length > 0) actions.removeLabels = removeLabels;
  if (form.priority) actions.priority = form.priority;
  if (form.snoozePreset) actions.snoozePreset = form.snoozePreset;
  if (form.assignSelf) actions.assignSelf = true;
  if (form.close) actions.close = true;
  if (form.pauseAi) actions.pauseAi = true;
  return actions;
}

function formFromMacro(macro: InboxMacro): MacroFormState {
  return {
    id: macro.id,
    name: macro.name,
    content: macro.content,
    addLabels: macro.actions.addLabels?.join(", ") ?? "",
    removeLabels: macro.actions.removeLabels?.join(", ") ?? "",
    priority: macro.actions.priority ?? "",
    snoozePreset: macro.actions.snoozePreset ?? "",
    assignSelf: macro.actions.assignSelf === true,
    close: macro.actions.close === true,
    pauseAi: macro.actions.pauseAi === true,
  };
}

export function MacroSettingsSection() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<MacroFormState>(EMPTY_FORM);
  const [formOpen, setFormOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (formOpen) nameInputRef.current?.focus();
  }, [formOpen]);

  const macrosQuery = useQuery({
    queryKey: inboxKeys.macros(),
    queryFn: () => listWorkspaceMacros(),
    staleTime: 15_000,
  });

  const saveMutation = useMutation({
    mutationFn: (nextForm: MacroFormState) =>
      saveMacro({
        data: {
          ...(nextForm.id ? { id: nextForm.id } : {}),
          name: nextForm.name.trim(),
          content: nextForm.content,
          actions: buildActions(nextForm),
        },
      }),
    onSuccess: async () => {
      setForm(EMPTY_FORM);
      setFormOpen(false);
      toast.success("Macro saved.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: inboxKeys.macros() }),
        queryClient.invalidateQueries({ queryKey: inboxKeys.details() }),
      ]);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not save macro.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteMacro({ data: { id } }),
    onSuccess: async (_result, id) => {
      setConfirmDeleteId(null);
      setForm((previous) => (previous.id === id ? EMPTY_FORM : previous));
      if (form.id === id) setFormOpen(false);
      toast.success("Macro deleted.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: inboxKeys.macros() }),
        queryClient.invalidateQueries({ queryKey: inboxKeys.details() }),
      ]);
    },
    onError: (error) => {
      setConfirmDeleteId(null);
      toast.error(error instanceof Error ? error.message : "Could not delete macro.");
    },
  });

  const actions = buildActions(form);
  const canSave =
    form.name.trim().length > 0 &&
    (form.content.trim().length > 0 || hasMacroActions(actions)) &&
    !saveMutation.isPending;

  function startCreate() {
    setForm(EMPTY_FORM);
    setFormOpen(true);
  }

  function startEdit(macro: InboxMacro) {
    setForm(formFromMacro(macro));
    setConfirmDeleteId(null);
    setFormOpen(true);
  }

  function cancelForm() {
    setForm(EMPTY_FORM);
    setFormOpen(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave) return;
    saveMutation.mutate(form);
  }

  function toggleBoolean(field: "assignSelf" | "close" | "pauseAi") {
    setForm((previous) => ({ ...previous, [field]: !previous[field] }));
  }

  const data = macrosQuery.data;
  const canManage = data?.canManage ?? false;
  const currentMembershipId = data?.currentMembershipId ?? "";

  return (
    <section aria-labelledby="settings-macros-heading">
      <div className="flex items-center justify-between gap-2">
        <h2
          id="settings-macros-heading"
          className="font-display text-lg font-semibold tracking-tight text-foreground"
        >
          Macros
        </h2>
        <Button
          type="button"
          disabled={formOpen}
          onClick={startCreate}
          className="min-h-11 px-4 text-xs font-medium focus-visible:ring-ring sm:min-h-9"
        >
          <Plus className="size-4" aria-hidden="true" />
          New macro
        </Button>
      </div>

      <div className="mt-3 rounded-2xl bg-surface-subtle p-4 sm:p-6">
        {formOpen && (
          <form
            onSubmit={handleSubmit}
            aria-busy={saveMutation.isPending || undefined}
            className="mb-6"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="macro-name" className={LABEL_CLASS}>
                  Name
                </Label>
                <Input
                  ref={nameInputRef}
                  id="macro-name"
                  type="text"
                  maxLength={40}
                  value={form.name}
                  onChange={(event) =>
                    setForm((previous) => ({ ...previous, name: event.target.value }))
                  }
                  placeholder="Macro name"
                  className={FIELD_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="macro-content" className={LABEL_CLASS}>
                  Reply
                </Label>
                <Textarea
                  id="macro-content"
                  rows={3}
                  maxLength={4000}
                  value={form.content}
                  onChange={(event) =>
                    setForm((previous) => ({ ...previous, content: event.target.value }))
                  }
                  placeholder="Reply text"
                  className={TEXTAREA_CLASS}
                />
              </div>

              <div>
                <Label htmlFor="macro-priority" className={LABEL_CLASS}>
                  Priority
                </Label>
                <Select
                  value={form.priority}
                  items={PRIORITY_OPTIONS}
                  onValueChange={(next) => {
                    if (typeof next === "string") {
                      setForm((previous) => ({
                        ...previous,
                        priority: next as MacroPriority | "",
                      }));
                    }
                  }}
                >
                  <SelectTrigger id="macro-priority" className={SELECT_TRIGGER_CLASS}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITY_OPTIONS.map((option) => (
                      <SelectItem
                        key={option.value}
                        value={option.value}
                        className="focus:bg-foreground/10 focus:text-foreground"
                      >
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="macro-snooze" className={LABEL_CLASS}>
                  Snooze
                </Label>
                <Select
                  value={form.snoozePreset}
                  items={SNOOZE_OPTIONS}
                  onValueChange={(next) => {
                    if (typeof next === "string") {
                      setForm((previous) => ({
                        ...previous,
                        snoozePreset: next as SnoozePreset | "",
                      }));
                    }
                  }}
                >
                  <SelectTrigger id="macro-snooze" className={SELECT_TRIGGER_CLASS}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SNOOZE_OPTIONS.map((option) => (
                      <SelectItem
                        key={option.value}
                        value={option.value}
                        className="focus:bg-foreground/10 focus:text-foreground"
                      >
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="macro-add-labels" className={LABEL_CLASS}>
                  Add labels
                </Label>
                <Input
                  id="macro-add-labels"
                  type="text"
                  value={form.addLabels}
                  onChange={(event) =>
                    setForm((previous) => ({ ...previous, addLabels: event.target.value }))
                  }
                  placeholder="billing, urgent"
                  className={FIELD_CLASS}
                />
              </div>

              <div>
                <Label htmlFor="macro-remove-labels" className={LABEL_CLASS}>
                  Remove labels
                </Label>
                <Input
                  id="macro-remove-labels"
                  type="text"
                  value={form.removeLabels}
                  onChange={(event) =>
                    setForm((previous) => ({ ...previous, removeLabels: event.target.value }))
                  }
                  placeholder="billing"
                  className={FIELD_CLASS}
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                aria-pressed={form.assignSelf}
                onClick={() => toggleBoolean("assignSelf")}
                className={cn(
                  TOGGLE_CLASS,
                  form.assignSelf
                    ? "bg-primary text-primary-foreground hover:bg-primary-hover"
                    : "bg-muted text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
                )}
              >
                Assign to me
              </Button>
              <Button
                type="button"
                variant="ghost"
                aria-pressed={form.close}
                onClick={() => toggleBoolean("close")}
                className={cn(
                  TOGGLE_CLASS,
                  form.close
                    ? "bg-primary text-primary-foreground hover:bg-primary-hover"
                    : "bg-muted text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
                )}
              >
                Close conversation
              </Button>
              <Button
                type="button"
                variant="ghost"
                aria-pressed={form.pauseAi}
                onClick={() => toggleBoolean("pauseAi")}
                className={cn(
                  TOGGLE_CLASS,
                  form.pauseAi
                    ? "bg-primary text-primary-foreground hover:bg-primary-hover"
                    : "bg-muted text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
                )}
              >
                Pause Spark
              </Button>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={cancelForm}
                className="min-h-11 px-4 text-xs font-medium focus-visible:ring-ring sm:min-h-9"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!canSave}
                aria-busy={saveMutation.isPending}
                className="min-h-11 px-4 text-xs font-medium focus-visible:ring-ring sm:min-h-9"
              >
                {saveMutation.isPending && (
                  <Loader2
                    className="size-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                )}
                Save macro
              </Button>
            </div>
          </form>
        )}

        {macrosQuery.isPending ? (
          <output className="flex items-center justify-center py-6">
            <Loader2
              className="size-4 animate-spin text-muted-foreground motion-reduce:animate-none"
              aria-hidden="true"
            />
            <span className="sr-only">Loading macros</span>
          </output>
        ) : macrosQuery.isError ? (
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <p className="text-sm font-medium text-foreground">Could not load macros.</p>
            <Button
              type="button"
              variant="ghost"
              onClick={() => void macrosQuery.refetch()}
              className="mt-2 min-h-11 px-4 text-xs font-medium focus-visible:ring-ring sm:min-h-9"
            >
              Try again
            </Button>
          </div>
        ) : (data?.macros.length ?? 0) === 0 ? (
          <p className="py-4 text-center text-sm font-medium text-muted-foreground">
            No macros yet.
          </p>
        ) : (
          <div className="-mx-2 space-y-1">
            {data?.macros.map((macro) => {
              const summary = summarizeMacroActions(macro.actions);
              const canEdit =
                canManage ||
                (macro.createdByMembershipId != null &&
                  macro.createdByMembershipId === currentMembershipId);
              return (
                <div
                  key={macro.id}
                  className="rounded-xl px-3 py-3 transition-[background-color] duration-150 ease-out hover:bg-hover-subtle"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">{macro.name}</p>
                      {macro.content && (
                        <p className="mt-1 line-clamp-2 text-xs break-words whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">
                          {macro.content}
                        </p>
                      )}
                      {summary.length > 0 && (
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {summary.join(" · ")}
                        </p>
                      )}
                    </div>

                    {canEdit && (
                      <div className="flex shrink-0 items-center gap-1">
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Edit ${macro.name}`}
                                onClick={() => startEdit(macro)}
                                className={ICON_BUTTON_CLASS}
                              >
                                <Pencil className="size-4" aria-hidden="true" />
                              </Button>
                            }
                          />
                          <TooltipContent side="top">Edit macro</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Delete ${macro.name}`}
                                onClick={() => setConfirmDeleteId(macro.id)}
                                className={cn(
                                  ICON_BUTTON_CLASS,
                                  "hover:text-destructive-foreground",
                                )}
                              >
                                <Trash2 className="size-4" aria-hidden="true" />
                              </Button>
                            }
                          />
                          <TooltipContent side="top">Delete macro</TooltipContent>
                        </Tooltip>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <ConfirmDialog
        open={confirmDeleteId !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmDeleteId(null);
        }}
        title="Delete this macro?"
        description="It will no longer appear in the inbox composer."
        confirmLabel="Delete"
        destructive
        pending={deleteMutation.isPending}
        onConfirm={() => {
          if (confirmDeleteId) deleteMutation.mutate(confirmDeleteId);
        }}
      />
    </section>
  );
}
