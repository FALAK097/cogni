import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq, ne, or, sql } from "drizzle-orm";
import { z } from "zod";

import { escapeCsvCell } from "@/features/analytics/spreadsheet-export";
import { parseContactTags } from "@/features/contacts/server/contact-tags";
import { LEAD_STATUSES, LEAD_URGENCIES } from "@/features/leads/constants";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { isUniqueConstraintError, runDbWriteOperation } from "@/lib/db/client";
import { escapeLikePattern } from "@/lib/db/utils";
import {
  agentRun,
  contact,
  contactNote,
  conversation,
  ticket,
  user,
  visitorSession,
} from "@/lib/db/schema";

export type LeadRow = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  zipCode: string | null;
  urgency: string;
  leadStatus: string;
  serviceType: string | null;
  customFields: Record<string, string>;
  tags: string[];
  source: string;
  avatarUrl: string | null;
  capturedAt: string | null;
  lastSeenAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type LeadListResult = {
  rows: LeadRow[];
  counts: Record<string, number>;
  total: number;
  statuses: string[];
};

export type LeadConversationSummary = {
  id: string;
  subject: string;
  status: string;
  priority: string;
  lastMessageAt: string;
  preview: string;
  messageCount: number;
};

export type LeadNoteItem = {
  id: string;
  body: string;
  createdAt: string;
  authorUserId: string;
  authorName: string;
};

export type LeadTicketSummary = {
  id: string;
  title: string;
  status: string;
  priority: string;
  createdAt: string;
  updatedAt: string;
};

export type LeadDetail = {
  contact: LeadRow;
  conversations: LeadConversationSummary[];
  notes: LeadNoteItem[];
  tickets: LeadTicketSummary[];
};

function parseCustomFields(raw: string): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(raw || "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string") result[key] = value;
      else if (typeof value === "number" || typeof value === "boolean") result[key] = String(value);
    }
    return result;
  } catch {
    return {};
  }
}

type RawMessage = {
  body?: unknown;
  visibility?: unknown;
};

function parseConversationPreview(messagesJson: string): {
  preview: string;
  messageCount: number;
} {
  try {
    const parsed: unknown = JSON.parse(messagesJson || "[]");
    if (!Array.isArray(parsed)) return { preview: "", messageCount: 0 };
    const messages = parsed.filter(
      (entry): entry is RawMessage => typeof entry === "object" && entry !== null,
    );
    let preview = "";
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index];
      if (!message) continue;
      if (message.visibility === "INTERNAL") continue;
      if (typeof message.body === "string" && message.body.trim()) {
        preview = message.body.replace(/\s+/g, " ").trim();
        break;
      }
    }
    if (preview.length > 160) preview = `${preview.slice(0, 157)}…`;
    return { preview, messageCount: messages.length };
  } catch {
    return { preview: "", messageCount: 0 };
  }
}

function mapLeadRow(row: typeof contact.$inferSelect): LeadRow {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    address: row.address,
    zipCode: row.zipCode,
    urgency: row.urgency,
    leadStatus: row.leadStatus,
    serviceType: row.serviceType,
    customFields: parseCustomFields(row.customFields),
    tags: parseContactTags(row.tags),
    source: row.source,
    avatarUrl: row.avatarUrl,
    capturedAt: row.capturedAt,
    lastSeenAt: row.lastSeenAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

const leadFilterSchema = z.object({
  search: z.string().trim().max(200).optional(),
  status: z.string().trim().min(1).max(40).optional(),
  urgency: z.enum(LEAD_URGENCIES).optional(),
});

function buildLeadWhere(
  workspaceId: string,
  filters: { search?: string; status?: string; urgency?: string },
) {
  const conditions = [
    eq(contact.workspaceId, workspaceId),
    ne(contact.source, "DEMO"),
    ne(contact.name, "Demo Visitor"),
  ];
  const search = filters.search?.trim();
  if (search) {
    const pattern = `%${escapeLikePattern(search)}%`;
    conditions.push(
      or(
        sql`${contact.name} like ${pattern} escape '\\'`,
        sql`${contact.email} like ${pattern} escape '\\'`,
        sql`${contact.phone} like ${pattern} escape '\\'`,
        sql`${contact.serviceType} like ${pattern} escape '\\'`,
        sql`${contact.address} like ${pattern} escape '\\'`,
      )!,
    );
  }
  if (filters.urgency) conditions.push(eq(contact.urgency, filters.urgency));
  if (filters.status) conditions.push(eq(contact.leadStatus, filters.status));
  return and(...conditions)!;
}

function normalizeNullableText(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

const CONTACT_TAG_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,49}$/u;

function normalizeLeadTags(tags: string[]): string[] {
  const normalized: string[] = [];
  for (const rawTag of tags) {
    const tag = rawTag.trim().toLowerCase();
    if (!tag) continue;
    if (!CONTACT_TAG_PATTERN.test(tag)) {
      throw new Error(
        "Tags must be 1–50 letters, numbers, spaces, periods, underscores or hyphens.",
      );
    }
    if (!normalized.includes(tag)) normalized.push(tag);
  }
  if (normalized.length > 50) throw new Error("Up to 50 tags are allowed.");
  return normalized;
}

function cleanCustomFields(record: Record<string, string>): Record<string, string> {
  const cleaned: Record<string, string> = {};
  for (const [rawKey, rawValue] of Object.entries(record)) {
    const key = rawKey.trim();
    if (!key) continue;
    if (key.length > 60) {
      throw new Error("Custom field names must be 60 characters or fewer.");
    }
    cleaned[key] = rawValue.trim();
  }
  if (Object.keys(cleaned).length > 50) {
    throw new Error("Up to 50 custom fields are allowed.");
  }
  return cleaned;
}

export const listLeads = createServerFn({ method: "GET" })
  .validator(leadFilterSchema)
  .handler(async ({ data }): Promise<LeadListResult> => {
    const ctx = await requireDashboardContext();
    const { db, workspace } = ctx;

    const baseWhere = buildLeadWhere(workspace.id, {
      search: data.search,
      urgency: data.urgency,
    });

    const countRows = await db
      .select({ status: contact.leadStatus, count: sql<number>`count(*)` })
      .from(contact)
      .where(baseWhere)
      .groupBy(contact.leadStatus);

    const counts: Record<string, number> = {};
    for (const status of LEAD_STATUSES) counts[status] = 0;
    for (const row of countRows) {
      counts[row.status] = Number(row.count);
    }

    const statuses: string[] = [...LEAD_STATUSES];
    for (const row of countRows) {
      if (!statuses.includes(row.status)) statuses.push(row.status);
    }

    const rowsWhere = data.status
      ? and(baseWhere, eq(contact.leadStatus, data.status))!
      : baseWhere;

    const rows = await db
      .select()
      .from(contact)
      .where(rowsWhere)
      .orderBy(desc(contact.updatedAt))
      .limit(200);

    const total = Object.values(counts).reduce((sum, value) => sum + value, 0);

    return {
      rows: rows.map(mapLeadRow),
      counts,
      total,
      statuses,
    };
  });

export const getLeadDetail = createServerFn({ method: "GET" })
  .validator(z.object({ contactId: z.string().min(1).max(80) }))
  .handler(async ({ data }): Promise<LeadDetail> => {
    const ctx = await requireDashboardContext();
    const { db, workspace } = ctx;

    const [row] = await db
      .select()
      .from(contact)
      .where(and(eq(contact.id, data.contactId), eq(contact.workspaceId, workspace.id)))
      .limit(1);

    if (!row) throw new Error("Contact not found.");

    const [conversations, notes, tickets] = await Promise.all([
      db
        .select({
          id: conversation.id,
          subject: conversation.subject,
          status: conversation.status,
          priority: conversation.priority,
          lastMessageAt: conversation.lastMessageAt,
          messages: conversation.messages,
        })
        .from(conversation)
        .where(and(eq(conversation.workspaceId, workspace.id), eq(conversation.contactId, row.id)))
        .orderBy(desc(conversation.lastMessageAt))
        .limit(20),
      db
        .select({
          id: contactNote.id,
          body: contactNote.body,
          createdAt: contactNote.createdAt,
          authorUserId: contactNote.authorUserId,
          authorName: user.name,
        })
        .from(contactNote)
        .innerJoin(user, eq(contactNote.authorUserId, user.id))
        .where(eq(contactNote.contactId, row.id))
        .orderBy(desc(contactNote.createdAt))
        .limit(20),
      db
        .select({
          id: ticket.id,
          title: ticket.title,
          status: ticket.status,
          priority: ticket.priority,
          createdAt: ticket.createdAt,
          updatedAt: ticket.updatedAt,
        })
        .from(ticket)
        .where(and(eq(ticket.workspaceId, workspace.id), eq(ticket.contactId, row.id)))
        .orderBy(desc(ticket.updatedAt))
        .limit(20),
    ]);

    return {
      contact: mapLeadRow(row),
      conversations: conversations.map((entry) => {
        const { messages, ...summary } = entry;
        return { ...summary, ...parseConversationPreview(messages) };
      }),
      notes,
      tickets,
    };
  });

const updateLeadInputSchema = z.object({
  contactId: z.string().min(1).max(80),
  name: z.string().trim().min(1, "Name is required.").max(160).optional(),
  email: z
    .string()
    .trim()
    .max(254)
    .refine(
      (value) => value === "" || z.email().safeParse(value).success,
      "Enter a valid email address.",
    )
    .nullable()
    .optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  zipCode: z.string().trim().max(20).nullable().optional(),
  serviceType: z.string().trim().max(120).nullable().optional(),
  urgency: z.enum(LEAD_URGENCIES).optional(),
  leadStatus: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[A-Z][A-Z0-9_]*$/, "Choose a valid lead status.")
    .optional(),
  customFields: z
    .record(z.string(), z.string().max(500))
    .refine((value) => Object.keys(value).length <= 50, "Up to 50 custom fields are allowed.")
    .optional(),
  tags: z.array(z.string().max(50)).max(50).optional(),
});

export const updateLead = createServerFn({ method: "POST" })
  .validator(updateLeadInputSchema)
  .handler(async ({ data }): Promise<LeadRow> => {
    const ctx = await requireDashboardContext();
    const { db, workspace } = ctx;

    const updates: Partial<typeof contact.$inferInsert> = {};
    if (data.name !== undefined) updates.name = data.name;
    if (data.email !== undefined) updates.email = normalizeNullableText(data.email);
    if (data.phone !== undefined) updates.phone = normalizeNullableText(data.phone);
    if (data.address !== undefined) updates.address = normalizeNullableText(data.address);
    if (data.zipCode !== undefined) updates.zipCode = normalizeNullableText(data.zipCode);
    if (data.serviceType !== undefined) {
      updates.serviceType = normalizeNullableText(data.serviceType);
    }
    if (data.urgency !== undefined) updates.urgency = data.urgency;
    if (data.leadStatus !== undefined) updates.leadStatus = data.leadStatus;
    if (data.customFields !== undefined) {
      updates.customFields = JSON.stringify(cleanCustomFields(data.customFields));
    }
    if (data.tags !== undefined) updates.tags = JSON.stringify(normalizeLeadTags(data.tags));

    if (Object.keys(updates).length === 0) throw new Error("No changes to save.");
    updates.updatedAt = new Date().toISOString();

    let updated: typeof contact.$inferSelect | undefined;
    try {
      [updated] = await db
        .update(contact)
        .set(updates)
        .where(and(eq(contact.id, data.contactId), eq(contact.workspaceId, workspace.id)))
        .returning();
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new Error("A contact with this email already exists.");
      }
      throw error;
    }

    if (!updated) throw new Error("Contact not found.");
    return mapLeadRow(updated);
  });

export const addLeadNote = createServerFn({ method: "POST" })
  .validator(
    z.object({
      contactId: z.string().min(1).max(80),
      body: z.string().trim().min(1, "Write a note first.").max(4000),
    }),
  )
  .handler(async ({ data }): Promise<LeadNoteItem> => {
    const ctx = await requireDashboardContext();
    const { db, workspace } = ctx;

    const [lead] = await db
      .select({ id: contact.id })
      .from(contact)
      .where(and(eq(contact.id, data.contactId), eq(contact.workspaceId, workspace.id)))
      .limit(1);
    if (!lead) throw new Error("Contact not found.");

    const nowIso = new Date().toISOString();
    const note = {
      id: crypto.randomUUID(),
      contactId: lead.id,
      authorUserId: ctx.session.user.id,
      body: data.body,
      createdAt: nowIso,
    };
    await db.insert(contactNote).values(note);

    return {
      id: note.id,
      body: note.body,
      createdAt: note.createdAt,
      authorUserId: note.authorUserId,
      authorName: ctx.session.user.name,
    };
  });

export type ImportLeadsResult = {
  inserted: number;
  updated: number;
  skipped: number;
};

export type MergeLeadsResult = {
  ok: true;
  targetId: string;
};

const importLeadsInputSchema = z.object({
  rows: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(160),
        email: z.string().trim().max(254).nullable().optional(),
        phone: z.string().trim().max(40).nullable().optional(),
        address: z.string().trim().max(300).nullable().optional(),
        zipCode: z.string().trim().max(20).nullable().optional(),
        serviceType: z.string().trim().max(120).nullable().optional(),
        urgency: z.enum(LEAD_URGENCIES).optional(),
        leadStatus: z
          .string()
          .trim()
          .min(1)
          .max(40)
          .regex(/^[A-Z][A-Z0-9_]*$/, "Choose a valid lead status.")
          .optional(),
        source: z.string().trim().min(1).max(40).optional(),
        tags: z.array(z.string().max(50)).max(50).optional(),
        customFields: z.record(z.string(), z.string().max(500)).optional(),
      }),
    )
    .min(1, "Add at least one row to import.")
    .max(1000, "Import up to 1000 rows at a time."),
});

type ImportPreparedRow = {
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  zipCode: string | null;
  serviceType: string | null;
  urgency: (typeof LEAD_URGENCIES)[number] | undefined;
  leadStatus: string | undefined;
  source: string;
  tags: string[];
  customFields: Record<string, string>;
};

function normalizeImportEmail(value: string | null | undefined): string | null {
  const email = value?.trim().toLowerCase();
  if (!email) return null;
  return z.email().safeParse(email).success ? email : null;
}

function sanitizeImportTags(tags: string[] | undefined): string[] {
  const result: string[] = [];
  for (const rawTag of tags ?? []) {
    const tag = rawTag.trim().toLowerCase();
    if (!tag || !CONTACT_TAG_PATTERN.test(tag)) continue;
    if (!result.includes(tag)) result.push(tag);
    if (result.length >= 50) break;
  }
  return result;
}

function sanitizeImportCustomFields(
  record: Record<string, string> | undefined,
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [rawKey, rawValue] of Object.entries(record ?? {})) {
    const key = rawKey.trim();
    if (!key || key.length > 60) continue;
    if (Object.keys(result).length >= 50) break;
    result[key] = rawValue.trim().slice(0, 500);
  }
  return result;
}

export const importLeads = createServerFn({ method: "POST" })
  .validator(importLeadsInputSchema)
  .handler(async ({ data }): Promise<ImportLeadsResult> => {
    const ctx = await requireDashboardContext();
    const { db, workspace } = ctx;
    const nowIso = new Date().toISOString();

    const prepared: ImportPreparedRow[] = data.rows.map((row) => ({
      name: row.name,
      email: normalizeImportEmail(row.email),
      phone: normalizeNullableText(row.phone),
      address: normalizeNullableText(row.address),
      zipCode: normalizeNullableText(row.zipCode),
      serviceType: normalizeNullableText(row.serviceType),
      urgency: row.urgency,
      leadStatus: row.leadStatus,
      source: row.source?.trim() || "IMPORT",
      tags: sanitizeImportTags(row.tags),
      customFields: sanitizeImportCustomFields(row.customFields),
    }));

    return runDbWriteOperation(db, async (tx) => {
      const byEmail = new Map<string, typeof contact.$inferSelect>();
      const byPhone = new Map<string, typeof contact.$inferSelect>();
      const byId = new Map<string, typeof contact.$inferSelect>();

      function remember(row: typeof contact.$inferSelect) {
        byId.set(row.id, row);
        if (row.email) byEmail.set(row.email.trim().toLowerCase(), row);
        if (row.phone) byPhone.set(row.phone.trim(), row);
      }

      async function updateExistingContact(
        existing: typeof contact.$inferSelect,
        row: ImportPreparedRow,
      ): Promise<typeof contact.$inferSelect | null> {
        const existingTags = parseContactTags(existing.tags);
        const mergedTags = [...existingTags];
        for (const tag of row.tags) {
          if (!mergedTags.includes(tag)) mergedTags.push(tag);
        }
        const existingFields = parseCustomFields(existing.customFields);
        const mergedFields = { ...existingFields, ...row.customFields };

        const buildUpdates = (includeEmail: boolean): Partial<typeof contact.$inferInsert> => {
          const updates: Partial<typeof contact.$inferInsert> = { updatedAt: nowIso };
          if (row.name && row.name !== existing.name) updates.name = row.name;
          if (
            includeEmail &&
            row.email &&
            row.email !== existing.email &&
            (!byEmail.get(row.email) || byEmail.get(row.email)?.id === existing.id)
          ) {
            updates.email = row.email;
          }
          if (row.phone && row.phone !== existing.phone) updates.phone = row.phone;
          if (row.address && row.address !== existing.address) updates.address = row.address;
          if (row.zipCode && row.zipCode !== existing.zipCode) updates.zipCode = row.zipCode;
          if (row.serviceType && row.serviceType !== existing.serviceType) {
            updates.serviceType = row.serviceType;
          }
          if (row.urgency && row.urgency !== existing.urgency) updates.urgency = row.urgency;
          if (row.leadStatus && row.leadStatus !== existing.leadStatus) {
            updates.leadStatus = row.leadStatus;
          }
          if (row.tags.length > 0 && mergedTags.length !== existingTags.length) {
            updates.tags = JSON.stringify(mergedTags);
          }
          if (
            Object.keys(row.customFields).length > 0 &&
            JSON.stringify(mergedFields) !== JSON.stringify(existingFields)
          ) {
            updates.customFields = JSON.stringify(mergedFields);
          }
          return updates;
        };

        let updatedRow: typeof contact.$inferSelect | undefined;
        try {
          [updatedRow] = await tx
            .update(contact)
            .set(buildUpdates(true))
            .where(and(eq(contact.id, existing.id), eq(contact.workspaceId, workspace.id)))
            .returning();
        } catch (error) {
          if (!isUniqueConstraintError(error)) throw error;
          try {
            [updatedRow] = await tx
              .update(contact)
              .set(buildUpdates(false))
              .where(and(eq(contact.id, existing.id), eq(contact.workspaceId, workspace.id)))
              .returning();
          } catch (retryError) {
            if (isUniqueConstraintError(retryError)) return null;
            throw retryError;
          }
        }
        if (!updatedRow) return null;

        if (existing.email) {
          const oldKey = existing.email.trim().toLowerCase();
          if (byEmail.get(oldKey)?.id === existing.id) byEmail.delete(oldKey);
        }
        if (existing.phone) {
          const oldKey = existing.phone.trim();
          if (byPhone.get(oldKey)?.id === existing.id) byPhone.delete(oldKey);
        }
        remember(updatedRow);
        return updatedRow;
      }

      let inserted = 0;
      let updated = 0;
      let skipped = 0;
      const CHUNK_SIZE = 25;

      for (let offset = 0; offset < prepared.length; offset += CHUNK_SIZE) {
        const chunk = prepared.slice(offset, offset + CHUNK_SIZE);
        const emails = [...new Set(chunk.map((row) => row.email).filter((v): v is string => !!v))];
        const phones = [...new Set(chunk.map((row) => row.phone).filter((v): v is string => !!v))];
        const matchConditions = [
          ...emails.map((email) => sql`lower(${contact.email}) = ${email}`),
          ...phones.map((phone) => eq(contact.phone, phone)),
        ];
        if (matchConditions.length > 0) {
          const existingRows = await tx
            .select()
            .from(contact)
            .where(and(eq(contact.workspaceId, workspace.id), or(...matchConditions))!);
          for (const existingRow of existingRows) {
            if (!byId.has(existingRow.id)) remember(existingRow);
          }
        }

        for (const row of chunk) {
          let existing: typeof contact.$inferSelect | undefined;
          if (row.email) existing = byEmail.get(row.email);
          if (!existing && row.phone) existing = byPhone.get(row.phone);

          if (existing) {
            const updatedRow = await updateExistingContact(existing, row);
            if (updatedRow) updated += 1;
            else skipped += 1;
            continue;
          }

          const values = {
            id: crypto.randomUUID(),
            workspaceId: workspace.id,
            name: row.name,
            email: row.email,
            phone: row.phone,
            address: row.address,
            zipCode: row.zipCode,
            serviceType: row.serviceType,
            urgency: row.urgency ?? "NORMAL",
            leadStatus: row.leadStatus ?? "NEW",
            customFields: JSON.stringify(row.customFields),
            source: row.source,
            tags: JSON.stringify(row.tags),
            createdAt: nowIso,
            updatedAt: nowIso,
            lastSeenAt: nowIso,
          };
          try {
            const [insertedRow] = await tx.insert(contact).values(values).returning();
            if (insertedRow) {
              remember(insertedRow);
              inserted += 1;
            } else {
              skipped += 1;
            }
          } catch (error) {
            if (!isUniqueConstraintError(error)) throw error;
            const [conflict] = row.email
              ? await tx
                  .select()
                  .from(contact)
                  .where(
                    and(
                      eq(contact.workspaceId, workspace.id),
                      sql`lower(${contact.email}) = ${row.email}`,
                    ),
                  )
                  .limit(1)
              : [];
            if (!conflict) {
              skipped += 1;
              continue;
            }
            const recovered = await updateExistingContact(conflict, row);
            if (recovered) updated += 1;
            else skipped += 1;
          }
        }
      }

      return { inserted, updated, skipped };
    });
  });

export const mergeLeads = createServerFn({ method: "POST" })
  .validator(
    z.object({
      targetContactId: z.string().min(1).max(80),
      sourceContactId: z.string().min(1).max(80),
    }),
  )
  .handler(async ({ data }): Promise<MergeLeadsResult> => {
    const ctx = await requireDashboardContext();
    const { db, workspace } = ctx;
    if (data.targetContactId === data.sourceContactId) {
      throw new Error("Choose two different contacts to merge.");
    }

    const [targetRows, sourceRows] = await Promise.all([
      db
        .select()
        .from(contact)
        .where(and(eq(contact.id, data.targetContactId), eq(contact.workspaceId, workspace.id)))
        .limit(1),
      db
        .select()
        .from(contact)
        .where(and(eq(contact.id, data.sourceContactId), eq(contact.workspaceId, workspace.id)))
        .limit(1),
    ]);
    const target = targetRows[0];
    const source = sourceRows[0];
    if (!target) throw new Error("Target contact not found.");
    if (!source) throw new Error("Source contact not found.");

    const nowIso = new Date().toISOString();
    const targetTags = parseContactTags(target.tags);
    const mergedTags = [...targetTags];
    for (const tag of parseContactTags(source.tags)) {
      if (!mergedTags.includes(tag)) mergedTags.push(tag);
    }
    const targetFields = parseCustomFields(target.customFields);
    const sourceFields = parseCustomFields(source.customFields);
    const mergedFields: Record<string, string> = { ...targetFields };
    for (const [key, value] of Object.entries(sourceFields)) {
      if (!(key in targetFields)) mergedFields[key] = value;
    }
    const fallbackText = (targetValue: string | null, sourceValue: string | null) =>
      normalizeNullableText(targetValue) ?? normalizeNullableText(sourceValue);

    await runDbWriteOperation(db, async (tx) => {
      await tx
        .update(conversation)
        .set({ contactId: target.id, updatedAt: nowIso })
        .where(
          and(eq(conversation.workspaceId, workspace.id), eq(conversation.contactId, source.id)),
        );
      await tx
        .update(ticket)
        .set({ contactId: target.id, updatedAt: nowIso })
        .where(and(eq(ticket.workspaceId, workspace.id), eq(ticket.contactId, source.id)));
      await tx
        .update(visitorSession)
        .set({ contactId: target.id })
        .where(eq(visitorSession.contactId, source.id));
      await tx
        .update(contactNote)
        .set({ contactId: target.id })
        .where(eq(contactNote.contactId, source.id));
      await tx
        .update(agentRun)
        .set({ contactId: target.id })
        .where(and(eq(agentRun.workspaceId, workspace.id), eq(agentRun.contactId, source.id)));
      await tx
        .delete(contact)
        .where(and(eq(contact.id, source.id), eq(contact.workspaceId, workspace.id)));

      try {
        await tx
          .update(contact)
          .set({
            name: target.name.trim() || source.name.trim(),
            email: fallbackText(target.email, source.email),
            phone: fallbackText(target.phone, source.phone),
            address: fallbackText(target.address, source.address),
            zipCode: fallbackText(target.zipCode, source.zipCode),
            serviceType: fallbackText(target.serviceType, source.serviceType),
            tags: JSON.stringify(mergedTags),
            customFields: JSON.stringify(mergedFields),
            updatedAt: nowIso,
          })
          .where(and(eq(contact.id, target.id), eq(contact.workspaceId, workspace.id)));
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new Error("Could not merge contacts because of a duplicate email.");
        }
        throw error;
      }
    });

    return { ok: true, targetId: target.id };
  });

export const deleteLead = createServerFn({ method: "POST" })
  .validator(z.object({ contactId: z.string().min(1).max(80) }))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const ctx = await requireDashboardContext();
    const { db, workspace } = ctx;

    const [lead] = await db
      .select({ id: contact.id })
      .from(contact)
      .where(and(eq(contact.id, data.contactId), eq(contact.workspaceId, workspace.id)))
      .limit(1);
    if (!lead) throw new Error("Contact not found.");

    await runDbWriteOperation(db, async (tx) => {
      await tx
        .update(agentRun)
        .set({ contactId: null })
        .where(and(eq(agentRun.workspaceId, workspace.id), eq(agentRun.contactId, lead.id)));
      await tx
        .update(visitorSession)
        .set({ contactId: null })
        .where(eq(visitorSession.contactId, lead.id));
      await tx
        .delete(ticket)
        .where(and(eq(ticket.workspaceId, workspace.id), eq(ticket.contactId, lead.id)));
      await tx
        .delete(conversation)
        .where(
          and(eq(conversation.workspaceId, workspace.id), eq(conversation.contactId, lead.id)),
        );
      await tx.delete(contactNote).where(eq(contactNote.contactId, lead.id));
      await tx
        .delete(contact)
        .where(and(eq(contact.id, lead.id), eq(contact.workspaceId, workspace.id)));
    });

    return { ok: true };
  });

const CSV_HEADERS = [
  "Name",
  "Email",
  "Phone",
  "Address",
  "Zip",
  "Service",
  "Urgency",
  "Status",
  "Source",
  "Captured",
  "Created",
] as const;

export const exportLeads = createServerFn({ method: "POST" })
  .validator(leadFilterSchema)
  .handler(async ({ data }): Promise<string> => {
    const ctx = await requireDashboardContext();
    const { db, workspace } = ctx;

    const where = buildLeadWhere(workspace.id, {
      search: data.search,
      status: data.status,
      urgency: data.urgency,
    });

    const rows = await db.select().from(contact).where(where).orderBy(desc(contact.updatedAt));

    const lines = [CSV_HEADERS.join(",")];
    for (const row of rows) {
      const lead = mapLeadRow(row);
      const cells = [
        lead.name,
        lead.email ?? "",
        lead.phone ?? "",
        lead.address ?? "",
        lead.zipCode ?? "",
        lead.serviceType ?? "",
        lead.urgency,
        lead.leadStatus,
        lead.source,
        lead.capturedAt ?? "",
        lead.createdAt,
      ];
      lines.push(cells.map((cell) => escapeCsvCell(cell)).join(","));
    }
    return lines.join("\r\n");
  });
