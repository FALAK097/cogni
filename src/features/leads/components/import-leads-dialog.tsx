"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Loader2, Upload, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  LEAD_STATUSES,
  LEAD_URGENCIES,
  isLeadStatus,
  isLeadUrgency,
} from "@/features/leads/constants";
import { importLeads } from "@/features/leads/server-fn";

type ImportRow = {
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  zipCode?: string;
  serviceType?: string;
  urgency?: (typeof LEAD_URGENCIES)[number];
  leadStatus?: (typeof LEAD_STATUSES)[number];
  tags?: string[];
};

type ImportField =
  | "name"
  | "email"
  | "phone"
  | "address"
  | "zipCode"
  | "serviceType"
  | "urgency"
  | "leadStatus"
  | "tags";

const HEADER_ALIASES: Record<string, ImportField> = {
  name: "name",
  email: "email",
  phone: "phone",
  address: "address",
  zip: "zipCode",
  zipcode: "zipCode",
  postalcode: "zipCode",
  service: "serviceType",
  servicetype: "serviceType",
  urgency: "urgency",
  status: "leadStatus",
  leadstatus: "leadStatus",
  tags: "tags",
  tag: "tags",
};

function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

function parseCsvText(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
      continue;
    }
    if (char === ",") {
      row.push(field);
      field = "";
      continue;
    }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field);
      field = "";
      if (row.some((cell) => cell.trim() !== "")) rows.push(row);
      row = [];
      continue;
    }
    field += char;
  }

  row.push(field);
  if (row.some((cell) => cell.trim() !== "")) rows.push(row);
  return rows;
}

function buildImportRows(csvText: string): { rows: ImportRow[]; skipped: number } {
  const table = parseCsvText(csvText);
  if (table.length < 2) return { rows: [], skipped: 0 };

  const header = table[0] ?? [];
  const indexes: Partial<Record<ImportField, number>> = {};
  header.forEach((cell, index) => {
    const key = HEADER_ALIASES[normalizeHeader(cell)];
    if (key && indexes[key] === undefined) indexes[key] = index;
  });
  if (indexes.name === undefined) return { rows: [], skipped: 0 };

  const rows: ImportRow[] = [];
  let skipped = 0;

  for (const record of table.slice(1)) {
    const cell = (field: ImportField): string => {
      const index = indexes[field];
      if (index === undefined) return "";
      return (record[index] ?? "").trim();
    };
    const name = cell("name").slice(0, 160);
    if (!name) {
      skipped += 1;
      continue;
    }
    if (rows.length >= 1000) {
      skipped += 1;
      continue;
    }
    const email = cell("email").slice(0, 254);
    const phone = cell("phone").slice(0, 40);
    const address = cell("address").slice(0, 300);
    const zipCode = cell("zipCode").slice(0, 20);
    const serviceType = cell("serviceType").slice(0, 120);
    const urgencyRaw = cell("urgency")
      .toUpperCase()
      .replace(/[\s-]+/g, "_");
    const statusRaw = cell("leadStatus")
      .toUpperCase()
      .replace(/[\s-]+/g, "_");
    const tags = cell("tags")
      .split(";")
      .map((tag) => tag.trim().toLowerCase())
      .filter((tag) => tag.length > 0 && tag.length <= 50)
      .filter((tag, index, all) => all.indexOf(tag) === index)
      .slice(0, 50);

    rows.push({
      name,
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
      ...(address ? { address } : {}),
      ...(zipCode ? { zipCode } : {}),
      ...(serviceType ? { serviceType } : {}),
      ...(isLeadUrgency(urgencyRaw) ? { urgency: urgencyRaw } : {}),
      ...(isLeadStatus(statusRaw) ? { leadStatus: statusRaw } : {}),
      ...(tags.length > 0 ? { tags } : {}),
    });
  }

  return { rows, skipped };
}

export function ImportLeadsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const parseTokenRef = useRef(0);
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [skipped, setSkipped] = useState(0);
  const [parsing, setParsing] = useState(false);

  function reset() {
    parseTokenRef.current += 1;
    setFileName(null);
    setRows([]);
    setSkipped(0);
    setParsing(false);
  }

  function handleOpenChange(next: boolean) {
    if (!next) reset();
    onOpenChange(next);
  }

  const mutation = useMutation({
    mutationFn: () => importLeads({ data: { rows } }),
    onSuccess: async (result) => {
      toast.success(
        `Imported: ${result.inserted} added, ${result.updated} updated, ${result.skipped} skipped.`,
      );
      await queryClient.invalidateQueries({ queryKey: ["leads"] });
      handleOpenChange(false);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not import contacts.");
    },
  });

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    const token = ++parseTokenRef.current;
    setParsing(true);
    setFileName(null);
    setRows([]);
    setSkipped(0);
    try {
      const text = await file.text();
      if (parseTokenRef.current !== token) return;
      const parsed = buildImportRows(text);
      setFileName(file.name);
      setRows(parsed.rows);
      setSkipped(parsed.skipped);
      if (parsed.rows.length === 0) toast.error("No valid rows found in CSV.");
    } catch {
      if (parseTokenRef.current === token) toast.error("Could not read CSV file.");
    } finally {
      if (parseTokenRef.current === token) setParsing(false);
      input.value = "";
    }
  }

  const busy = mutation.isPending || parsing;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="gap-4 rounded-xl bg-popover p-5 sm:max-w-md"
      >
        <DialogHeader className="flex-row items-center justify-between gap-3 space-y-0">
          <div className="min-w-0">
            <DialogTitle className="font-display text-base font-semibold text-foreground">
              Import contacts
            </DialogTitle>
            <DialogDescription className="sr-only">
              Upload a CSV file to add or update contacts.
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
          <div>
            <Label
              htmlFor="contacts-import-file"
              className="mb-1.5 text-xs font-medium text-muted-foreground"
            >
              CSV file
            </Label>
            <input
              ref={fileInputRef}
              id="contacts-import-file"
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              tabIndex={-1}
              disabled={busy}
              onChange={(event) => void handleFileChange(event)}
            />
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-11 gap-2 px-4 text-sm focus-visible:ring-ring sm:min-h-10"
            >
              {parsing ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="size-4" aria-hidden="true" />
              )}
              {fileName ? "Choose another CSV" : "Choose CSV"}
            </Button>
          </div>

          {fileName && (
            <div className="rounded-lg bg-muted px-3 py-2.5 text-sm text-foreground">
              <div className="truncate text-xs text-muted-foreground">{fileName}</div>
              <div className="mt-0.5 tabular-nums">
                {rows.length === 0 ? (
                  <span className="font-medium text-destructive">No valid rows</span>
                ) : (
                  <>
                    <span className="font-medium">{rows.length}</span>{" "}
                    {rows.length === 1 ? "row" : "rows"} ready
                  </>
                )}
                {skipped > 0 && <span className="text-muted-foreground"> · {skipped} skipped</span>}
              </div>
            </div>
          )}

          <DialogFooter className="pt-1">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => handleOpenChange(false)}
              className="min-h-11 px-4 text-sm focus-visible:ring-ring sm:min-h-10"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={rows.length === 0 || busy}
              aria-busy={mutation.isPending}
              onClick={() => mutation.mutate()}
              className="min-h-11 gap-2 px-5 text-sm focus-visible:ring-ring sm:min-h-10"
            >
              {mutation.isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              Import
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
