"use client";

import { useState, type ChangeEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Loader2, Upload, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  LEAD_STATUSES,
  LEAD_URGENCIES,
  isLeadStatus,
  isLeadUrgency,
} from "@/features/leads/constants";
import { importLeads } from "@/features/leads/server-fn";

const LABEL_CLASS = "mb-1.5 block text-xs font-medium text-muted-foreground";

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
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [skipped, setSkipped] = useState(0);
  const [parsing, setParsing] = useState(false);

  function reset() {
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
      toast.error(error instanceof Error ? error.message : "Could not import leads.");
    },
  });

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setParsing(true);
    try {
      const text = await file.text();
      const parsed = buildImportRows(text);
      setFileName(file.name);
      setRows(parsed.rows);
      setSkipped(parsed.skipped);
      if (parsed.rows.length === 0) toast.error("No valid rows found in CSV.");
    } catch {
      toast.error("Could not read CSV file.");
    } finally {
      setParsing(false);
      event.target.value = "";
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="rounded-2xl bg-popover p-5 shadow-none ring-0 sm:max-w-md"
      >
        <div className="flex items-center justify-between gap-3">
          <DialogTitle className="font-display text-base font-semibold text-foreground">
            Import leads
          </DialogTitle>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close"
            onClick={() => handleOpenChange(false)}
            className="size-10 shrink-0 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <span className={LABEL_CLASS}>CSV file</span>
            <input
              id="leads-import-file"
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              disabled={mutation.isPending || parsing}
              onChange={(event) => void handleFileChange(event)}
            />
            <label
              htmlFor="leads-import-file"
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-muted px-4 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent focus-within:ring-2 focus-within:ring-ring active:scale-[0.97] sm:min-h-10"
            >
              {parsing ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="size-4" aria-hidden="true" />
              )}
              Choose CSV
            </label>
            {fileName && (
              <div className="mt-2 truncate text-xs text-muted-foreground">{fileName}</div>
            )}
          </div>

          {fileName && (
            <div className="rounded-xl bg-muted px-3 py-2.5 text-sm text-foreground">
              <span className="font-medium tabular-nums">{rows.length}</span>{" "}
              {rows.length === 1 ? "row" : "rows"} ready
              {skipped > 0 && <span className="text-muted-foreground"> · {skipped} skipped</span>}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={mutation.isPending}
              onClick={() => handleOpenChange(false)}
              className="min-h-11 rounded-xl bg-muted px-4 text-sm text-foreground hover:bg-accent sm:min-h-10"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={rows.length === 0 || mutation.isPending || parsing}
              onClick={() => mutation.mutate()}
              className="min-h-11 gap-2 rounded-xl px-5 sm:min-h-10"
            >
              {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
              Import
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
