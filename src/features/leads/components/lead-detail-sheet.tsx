"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { CogniMascot } from "@/components/brand/cogni-mascot";
import { ChevronRight, Loader2, Plus, Trash2, X } from "@/components/icons";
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { MergeLeadsDialog } from "@/features/leads/components/merge-leads-dialog";
import {
  LEAD_STATUSES,
  LEAD_URGENCIES,
  formatDateTime,
  formatLeadSource,
  formatLeadStatus,
  formatLeadUrgency,
  formatRelativeTime,
  humanizeToken,
  isLeadUrgency,
  isUrgentLevel,
  type LeadUrgency,
} from "@/features/leads/constants";
import {
  addLeadNote,
  deleteLead,
  getLeadDetail,
  updateLead,
  type LeadDetail,
} from "@/features/leads/server-fn";
import { cn } from "@/lib/utils";

const INPUT_CLASS =
  "h-11 min-h-11 w-full rounded-xl bg-muted px-3 text-base text-foreground shadow-none focus-visible:ring-2 focus-visible:ring-ring sm:h-10 sm:min-h-10 sm:text-sm";
const SELECT_TRIGGER_CLASS =
  "h-11 w-full min-w-0 rounded-xl border-0 bg-muted px-3 text-base shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-11 sm:h-10 sm:text-sm";
const TEXTAREA_CLASS =
  "min-h-16 w-full rounded-xl bg-muted px-3 py-2.5 text-base shadow-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm";
const LABEL_CLASS = "mb-1.5 block text-xs font-medium text-muted-foreground";
const TAG_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,49}$/u;

type CustomFieldDraft = {
  id: string;
  key: string;
  value: string;
};

export function LeadDetailSheet({
  contactId,
  onClose,
}: {
  contactId: string | null;
  onClose: () => void;
}) {
  return (
    <Sheet
      open={contactId !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        side="right"
        showCloseButton={false}
        className="flex flex-col gap-0 border-0 bg-surface-subtle p-0 shadow-none data-[side=right]:w-full data-[side=right]:border-l-0 data-[side=right]:sm:w-[480px] data-[side=right]:sm:max-w-[480px]"
      >
        {contactId ? <LeadDetailBody contactId={contactId} onClose={onClose} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function LeadDetailBody({ contactId, onClose }: { contactId: string; onClose: () => void }) {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["leads", "detail", contactId],
    queryFn: () => getLeadDetail({ data: { contactId } }),
  });

  if (isPending) {
    return (
      <div className="flex flex-1 items-center justify-center p-6 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden="true" />
        <span className="sr-only">Loading contact</span>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-sm font-medium text-foreground">Could not load contact.</p>
        <Button
          type="button"
          variant="secondary"
          className="min-h-11 px-4 text-sm sm:min-h-9"
          onClick={() => void refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }

  return (
    <LeadEditor
      key={`${data.contact.id}:${data.contact.updatedAt}`}
      detail={data}
      onClose={onClose}
    />
  );
}

function LeadEditor({ detail, onClose }: { detail: LeadDetail; onClose: () => void }) {
  const queryClient = useQueryClient();
  const contact = detail.contact;

  const [name, setName] = useState(contact.name);
  const [email, setEmail] = useState(contact.email ?? "");
  const [phone, setPhone] = useState(contact.phone ?? "");
  const [address, setAddress] = useState(contact.address ?? "");
  const [zipCode, setZipCode] = useState(contact.zipCode ?? "");
  const [serviceType, setServiceType] = useState(contact.serviceType ?? "");
  const [urgency, setUrgency] = useState<LeadUrgency>(() =>
    isLeadUrgency(contact.urgency) ? contact.urgency : "NORMAL",
  );
  const [leadStatus, setLeadStatus] = useState(contact.leadStatus || "NEW");
  const [customFields, setCustomFields] = useState<CustomFieldDraft[]>(() =>
    Object.entries(contact.customFields).map(([key, value]) => ({
      id: crypto.randomUUID(),
      key,
      value,
    })),
  );
  const [tags, setTags] = useState<string[]>(contact.tags);
  const [tagInput, setTagInput] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [mergeOpen, setMergeOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const statusOptions = (LEAD_STATUSES as readonly string[]).includes(leadStatus)
    ? [...LEAD_STATUSES]
    : [...LEAD_STATUSES, leadStatus];
  const statusOptionItems = statusOptions.map((value) => ({
    value,
    label: formatLeadStatus(value),
  }));
  const urgencyOptions = LEAD_URGENCIES.map((value) => ({
    value,
    label: formatLeadUrgency(value),
  }));

  const refreshList = () => queryClient.invalidateQueries({ queryKey: ["leads", "list"] });
  const refreshDetail = () =>
    queryClient.invalidateQueries({ queryKey: ["leads", "detail", contact.id] });

  const saveMutation = useMutation({
    mutationFn: () =>
      updateLead({
        data: {
          contactId: contact.id,
          name: name.trim(),
          email: email.trim() ? email.trim() : null,
          phone: phone.trim() ? phone.trim() : null,
          address: address.trim() ? address.trim() : null,
          zipCode: zipCode.trim() ? zipCode.trim() : null,
          serviceType: serviceType.trim() ? serviceType.trim() : null,
          urgency,
          leadStatus,
          customFields: Object.fromEntries(
            customFields
              .filter((field) => field.key.trim())
              .map((field) => [field.key.trim(), field.value]),
          ),
          tags,
        },
      }),
    onSuccess: async () => {
      toast.success("Contact saved.");
      await Promise.all([refreshList(), refreshDetail()]);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not save contact.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteLead({ data: { contactId: contact.id } }),
    onSuccess: async () => {
      setDeleteOpen(false);
      toast.success("Contact deleted.");
      await queryClient.invalidateQueries({ queryKey: ["leads"] });
      onClose();
    },
    onError: (error) => {
      setDeleteOpen(false);
      toast.error(error instanceof Error ? error.message : "Could not delete contact.");
    },
  });

  const noteMutation = useMutation({
    mutationFn: (body: string) => addLeadNote({ data: { contactId: contact.id, body } }),
    onSuccess: async () => {
      setNoteBody("");
      toast.success("Note added.");
      await refreshDetail();
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not add note.");
    },
  });

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      toast.error("Name is required.");
      return;
    }
    saveMutation.mutate();
  }

  function handleAddTag() {
    const tag = tagInput.trim().toLowerCase();
    if (!tag) return;
    if (!TAG_PATTERN.test(tag)) {
      toast.error("Tags must be 1–50 letters, numbers, spaces, periods, underscores or hyphens.");
      return;
    }
    if (tags.includes(tag)) {
      setTagInput("");
      return;
    }
    if (tags.length >= 50) {
      toast.error("Up to 50 tags are allowed.");
      return;
    }
    setTags((previous) => [...previous, tag]);
    setTagInput("");
  }

  function handleAddNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = noteBody.trim();
    if (!body) return;
    noteMutation.mutate(body);
  }

  function addCustomField() {
    if (customFields.length >= 50) {
      toast.error("Up to 50 custom fields are allowed.");
      return;
    }
    setCustomFields((previous) => [...previous, { id: crypto.randomUUID(), key: "", value: "" }]);
  }

  function updateCustomField(id: string, patch: Partial<Omit<CustomFieldDraft, "id">>) {
    setCustomFields((previous) =>
      previous.map((field) => (field.id === id ? { ...field, ...patch } : field)),
    );
  }

  function removeCustomField(id: string) {
    setCustomFields((previous) => previous.filter((field) => field.id !== id));
  }

  return (
    <>
      <SheetHeader className="flex-row items-center justify-between gap-3 space-y-0 p-5 pb-3">
        <div className="flex min-w-0 items-center gap-3">
          <ClientAvatar
            seed={contact.email || contact.id}
            imageUrl={contact.avatarUrl}
            alt={contact.name}
            size={36}
            variant="profiles"
            shape="circle"
          />
          <div className="min-w-0">
            <SheetTitle className="truncate font-display text-base font-semibold text-foreground">
              {contact.name}
            </SheetTitle>
            <SheetDescription className="truncate text-xs text-muted-foreground">
              {contact.email || formatLeadSource(contact.source)}
            </SheetDescription>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setMergeOpen(true)}
            className="min-h-11 px-3.5 text-xs font-medium focus-visible:ring-ring sm:min-h-9"
          >
            Merge
          </Button>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Close"
                  onClick={onClose}
                  className="size-11 shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring sm:size-9"
                >
                  <X className="size-4" aria-hidden="true" />
                </Button>
              }
            />
            <TooltipContent side="bottom">Close</TooltipContent>
          </Tooltip>
        </div>
      </SheetHeader>

      <div className="chat-scrollbar min-h-0 flex-1 space-y-7 overflow-y-auto px-5 pt-2 pb-8">
        <form id="lead-detail-form" onSubmit={handleSave} className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="lead-name" className={LABEL_CLASS}>
                Name
              </Label>
              <Input
                id="lead-name"
                type="text"
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Name"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <Label htmlFor="lead-email" className={LABEL_CLASS}>
                Email
              </Label>
              <Input
                id="lead-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@email.com"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <Label htmlFor="lead-phone" className={LABEL_CLASS}>
                Phone
              </Label>
              <Input
                id="lead-phone"
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="Phone"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <Label htmlFor="lead-zip" className={LABEL_CLASS}>
                ZIP
              </Label>
              <Input
                id="lead-zip"
                type="text"
                value={zipCode}
                onChange={(event) => setZipCode(event.target.value)}
                placeholder="ZIP"
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="lead-address" className={LABEL_CLASS}>
                Address
              </Label>
              <Input
                id="lead-address"
                type="text"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="Address"
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="lead-service" className={LABEL_CLASS}>
                Service type
              </Label>
              <Input
                id="lead-service"
                type="text"
                value={serviceType}
                onChange={(event) => setServiceType(event.target.value)}
                placeholder="Service type"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <Label htmlFor="lead-urgency" className={LABEL_CLASS}>
                Urgency
              </Label>
              <Select
                value={urgency}
                items={urgencyOptions}
                onValueChange={(next) => {
                  if (typeof next === "string" && isLeadUrgency(next)) setUrgency(next);
                }}
              >
                <SelectTrigger id="lead-urgency" className={SELECT_TRIGGER_CLASS}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  {urgencyOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="lead-status" className={LABEL_CLASS}>
                Status
              </Label>
              <Select
                value={leadStatus}
                items={statusOptionItems}
                onValueChange={(next) => {
                  if (typeof next === "string") setLeadStatus(next);
                }}
              >
                <SelectTrigger id="lead-status" className={SELECT_TRIGGER_CLASS}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  {statusOptionItems.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <fieldset aria-labelledby="lead-tags-label" className="m-0 min-w-0 border-0 p-0">
            <span id="lead-tags-label" className={LABEL_CLASS}>
              Tags
            </span>
            {tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex max-w-full min-h-11 items-center gap-1 rounded-full bg-accent pr-0.5 pl-2.5 text-xs font-medium text-foreground sm:min-h-9 sm:pr-1"
                  >
                    <span className="min-w-0 truncate">{tag}</span>
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Remove tag ${tag}`}
                            onClick={() =>
                              setTags((previous) => previous.filter((item) => item !== tag))
                            }
                            className="size-11 shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring sm:size-7"
                          >
                            <X className="size-3.5" aria-hidden="true" />
                          </Button>
                        }
                      />
                      <TooltipContent side="top">Remove tag</TooltipContent>
                    </Tooltip>
                  </span>
                ))}
              </div>
            )}
            <div className={cn("flex items-center gap-2", tags.length > 0 && "mt-2")}>
              <Input
                type="text"
                value={tagInput}
                onChange={(event) => setTagInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    handleAddTag();
                  }
                }}
                aria-label="Add tag"
                placeholder="Add tag"
                className={cn(INPUT_CLASS, "flex-1")}
              />
              <Button
                type="button"
                variant="secondary"
                onClick={handleAddTag}
                className="min-h-11 px-3.5 text-sm focus-visible:ring-ring sm:min-h-10"
              >
                Add
              </Button>
            </div>
          </fieldset>

          <fieldset aria-labelledby="lead-custom-fields-label" className="m-0 min-w-0 border-0 p-0">
            <span id="lead-custom-fields-label" className={LABEL_CLASS}>
              Custom fields
            </span>
            {customFields.length > 0 && (
              <div className="space-y-2">
                {customFields.map((field, index) => (
                  <div key={field.id} className="flex items-center gap-2">
                    <Input
                      type="text"
                      value={field.key}
                      onChange={(event) => updateCustomField(field.id, { key: event.target.value })}
                      aria-label={`Field ${index + 1} name`}
                      placeholder="Field"
                      className={cn(INPUT_CLASS, "min-w-0 flex-1")}
                    />
                    <Input
                      type="text"
                      value={field.value}
                      onChange={(event) =>
                        updateCustomField(field.id, { value: event.target.value })
                      }
                      aria-label={`Field ${index + 1} value`}
                      placeholder="Value"
                      className={cn(INPUT_CLASS, "min-w-0 flex-1")}
                    />
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove field ${index + 1}`}
                            onClick={() => removeCustomField(field.id)}
                            className="size-11 shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring sm:size-10"
                          >
                            <X className="size-4" aria-hidden="true" />
                          </Button>
                        }
                      />
                      <TooltipContent side="top">Remove field</TooltipContent>
                    </Tooltip>
                  </div>
                ))}
              </div>
            )}
            <Button
              type="button"
              variant="ghost"
              onClick={addCustomField}
              className={cn(
                "gap-1.5 bg-muted px-3 text-xs font-medium text-foreground hover:bg-accent focus-visible:ring-ring",
                customFields.length > 0 ? "mt-2 min-h-11 sm:min-h-9" : "min-h-11 sm:min-h-9",
              )}
            >
              <Plus className="size-3.5" aria-hidden="true" />
              Add field
            </Button>
          </fieldset>
        </form>

        <section aria-labelledby="lead-conversations-heading">
          <h3 id="lead-conversations-heading" className="text-sm font-semibold text-foreground">
            Conversations
          </h3>
          {detail.conversations.length === 0 ? (
            <div className="flex flex-col items-center py-6 text-center">
              <CogniMascot size={28} mood="idle" trackCursor={false} />
              <p className="mt-2 text-xs font-medium text-muted-foreground">No conversations</p>
            </div>
          ) : (
            <div className="mt-2 space-y-1.5">
              {detail.conversations.map((entry) => (
                <Link
                  key={entry.id}
                  to="/inbox"
                  search={{ c: entry.id }}
                  onClick={onClose}
                  className="flex min-h-11 items-center gap-3 rounded-lg bg-muted px-3 py-2.5 transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-foreground">
                        {entry.subject}
                      </span>
                      {isUrgentLevel(entry.priority) && (
                        <span className="shrink-0 rounded-md bg-tag-bg px-1.5 py-0.5 text-[10px] font-medium text-tag-fg">
                          {humanizeToken(entry.priority)}
                        </span>
                      )}
                    </div>
                    {entry.preview && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                        {entry.preview}
                      </p>
                    )}
                    <div className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                      {humanizeToken(entry.status)} · {formatRelativeTime(entry.lastMessageAt)}
                    </div>
                  </div>
                  <ChevronRight
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Link>
              ))}
            </div>
          )}
        </section>

        {detail.tickets.length > 0 && (
          <section aria-labelledby="lead-tickets-heading">
            <h3 id="lead-tickets-heading" className="text-sm font-semibold text-foreground">
              Tickets
            </h3>
            <div className="mt-2 space-y-1.5">
              {detail.tickets.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 rounded-lg bg-muted px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">
                      {entry.title}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {humanizeToken(entry.status)} · {humanizeToken(entry.priority)}
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                    {formatRelativeTime(entry.updatedAt)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="lead-notes-heading">
          <h3 id="lead-notes-heading" className="text-sm font-semibold text-foreground">
            Notes
          </h3>
          <form onSubmit={handleAddNote} className="mt-2 space-y-2">
            <Textarea
              rows={2}
              value={noteBody}
              onChange={(event) => setNoteBody(event.target.value)}
              placeholder="Add a note"
              aria-label="Note"
              className={TEXTAREA_CLASS}
            />
            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={noteMutation.isPending || !noteBody.trim()}
                className="min-h-11 gap-2 px-4 text-sm focus-visible:ring-ring sm:min-h-10"
              >
                {noteMutation.isPending && (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                )}
                Add note
              </Button>
            </div>
          </form>
          {detail.notes.length === 0 ? (
            <div className="flex flex-col items-center py-6 text-center">
              <CogniMascot size={28} mood="idle" trackCursor={false} />
              <p className="mt-2 text-xs font-medium text-muted-foreground">No notes yet</p>
            </div>
          ) : (
            <div className="mt-2 space-y-1.5">
              {detail.notes.map((note) => (
                <div key={note.id} className="rounded-lg bg-muted px-3 py-2.5">
                  <p className="text-sm break-words whitespace-pre-wrap text-foreground">
                    {note.body}
                  </p>
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    {note.authorName} · {formatDateTime(note.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-2 bg-surface-subtle px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button
          type="button"
          variant="ghost"
          disabled={deleteMutation.isPending}
          onClick={() => setDeleteOpen(true)}
          className="min-h-11 gap-2 px-3 text-sm text-muted-foreground hover:bg-muted hover:text-destructive focus-visible:ring-ring sm:min-h-10"
        >
          <Trash2 className="size-4" />
          Delete
        </Button>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            className="min-h-11 px-4 text-sm focus-visible:ring-ring sm:min-h-10"
          >
            Close
          </Button>
          <Button
            type="submit"
            form="lead-detail-form"
            disabled={saveMutation.isPending}
            aria-busy={saveMutation.isPending}
            className="min-h-11 gap-2 px-5 text-sm focus-visible:ring-ring sm:min-h-10"
          >
            {saveMutation.isPending && (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            )}
            Save
          </Button>
        </div>
      </div>

      <MergeLeadsDialog
        open={mergeOpen}
        onOpenChange={setMergeOpen}
        currentLead={contact}
        onMerged={onClose}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={contact.name ? `Delete ${contact.name}?` : "Delete this contact?"}
        description="The contact and its conversations, notes, and tickets will be removed."
        confirmLabel="Delete"
        destructive
        pending={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
      />
    </>
  );
}
