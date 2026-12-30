import { createServerFn } from "@tanstack/react-start";
import { and, asc, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";

import { upsertWorkspaceInvite } from "@/features/workspaces/server/members";
import {
  removeWorkspaceMember,
  updateWorkspaceMemberRole,
} from "@/features/workspaces/server/owner-management";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { emitDomainEvent } from "@/lib/events/domain-events";
import { canManageWorkspace } from "@/lib/auth/permissions";
import { TRADE_VERTICALS, type TradeVertical } from "@/lib/brand";
import { buildAppUrl } from "@/lib/email/layout";
import { sendWorkspaceInviteEmail } from "@/lib/email/lifecycle";
import {
  domainEvent,
  integrationAction,
  user,
  workspace as workspaceTable,
  workspaceInvite,
  workspaceMember,
} from "@/lib/db/schema";

export type WorkspaceProfile = {
  id: string;
  name: string;
  slug: string;
  websiteUrl: string | null;
  phone: string | null;
  tradeVertical: TradeVertical;
  timezone: string;
  serviceAreas: string[];
  businessHours: string | null;
  awayMessageEnabled: boolean;
  awayMessage: string;
  businessDays: number[];
  businessHoursStart: string;
  businessHoursEnd: string;
  updatedAt: string;
};

export type WorkspaceMemberRow = {
  id: string;
  userId: string;
  name: string;
  email: string;
  image: string | null;
  role: string;
  createdAt: string;
};

export type WorkspaceInviteRow = {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
  invitePath: string;
};

export type WorkspaceSettingsData = {
  workspace: WorkspaceProfile;
  members: WorkspaceMemberRow[];
  invites: WorkspaceInviteRow[];
  currentUser: {
    name: string;
    email: string;
    image: string | null;
  };
  canManage: boolean;
  membershipId: string;
  currentUserId: string;
};

export type AuditEventRow = {
  id: string;
  kind: "event" | "integration_action";
  type: string;
  entityId: string | null;
  payload: string;
  createdAt: string;
  provider: string | null;
  actionType: string | null;
  status: string | null;
  errorMessage: string | null;
  result: string | null;
};

export type AuditEventsResult = {
  events: AuditEventRow[];
  total: number;
  hasMore: boolean;
  types: string[];
};

function parseServiceAreas(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((value): value is string => typeof value === "string")
      .map((value) => value.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

const DEFAULT_BUSINESS_DAYS = [1, 2, 3, 4, 5] as const;
const BUSINESS_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function parseBusinessDays(raw: string): number[] {
  try {
    const parsed: unknown = JSON.parse(raw || "[]");
    if (!Array.isArray(parsed)) return [...DEFAULT_BUSINESS_DAYS];
    const days: number[] = [];
    for (const value of parsed) {
      if (typeof value !== "number" || !Number.isInteger(value)) continue;
      if (value < 0 || value > 6) continue;
      if (!days.includes(value)) days.push(value);
    }
    return days.length > 0 ? days : [...DEFAULT_BUSINESS_DAYS];
  } catch {
    return [...DEFAULT_BUSINESS_DAYS];
  }
}

function normalizeTradeVertical(raw: string): TradeVertical {
  return (TRADE_VERTICALS as readonly string[]).includes(raw)
    ? (raw as TradeVertical)
    : "GENERAL_SERVICE";
}

function isValidTimezone(value: string): boolean {
  if (!value.trim()) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function normalizeNullable(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

async function requireOwner() {
  const ctx = await requireDashboardContext();
  if (!canManageWorkspace(ctx.membership.role)) {
    throw new Error("Only workspace owners can change settings.");
  }
  return ctx;
}

export const getWorkspaceSettings = createServerFn({ method: "GET" }).handler(
  async (): Promise<WorkspaceSettingsData> => {
    const ctx = await requireDashboardContext();
    const { db, workspace } = ctx;
    const nowIso = new Date().toISOString();

    const [memberRows, inviteRows] = await Promise.all([
      db
        .select({
          id: workspaceMember.id,
          userId: workspaceMember.userId,
          name: user.name,
          email: user.email,
          image: user.image,
          role: workspaceMember.role,
          createdAt: workspaceMember.createdAt,
        })
        .from(workspaceMember)
        .innerJoin(user, eq(workspaceMember.userId, user.id))
        .where(eq(workspaceMember.workspaceId, workspace.id))
        .orderBy(asc(workspaceMember.createdAt)),
      canManageWorkspace(ctx.membership.role)
        ? db
            .select({
              id: workspaceInvite.id,
              email: workspaceInvite.email,
              role: workspaceInvite.role,
              expiresAt: workspaceInvite.expiresAt,
              token: workspaceInvite.token,
            })
            .from(workspaceInvite)
            .where(
              and(
                eq(workspaceInvite.workspaceId, workspace.id),
                isNull(workspaceInvite.acceptedAt),
                gt(workspaceInvite.expiresAt, nowIso),
              ),
            )
            .orderBy(desc(workspaceInvite.createdAt))
        : [],
    ]);

    return {
      workspace: {
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        websiteUrl: workspace.websiteUrl,
        phone: workspace.phone,
        tradeVertical: normalizeTradeVertical(workspace.tradeVertical),
        timezone: workspace.timezone,
        serviceAreas: parseServiceAreas(workspace.serviceAreas),
        businessHours: workspace.businessHours,
        awayMessageEnabled: workspace.awayMessageEnabled,
        awayMessage: workspace.awayMessage,
        businessDays: parseBusinessDays(workspace.businessDays),
        businessHoursStart: BUSINESS_TIME_PATTERN.test(workspace.businessHoursStart)
          ? workspace.businessHoursStart
          : "09:00",
        businessHoursEnd: BUSINESS_TIME_PATTERN.test(workspace.businessHoursEnd)
          ? workspace.businessHoursEnd
          : "17:00",
        updatedAt: workspace.updatedAt,
      },
      members: memberRows.map((member) => ({
        ...member,
        image: member.image ?? null,
      })),
      invites: inviteRows.map((invite) => ({
        id: invite.id,
        email: invite.email,
        role: invite.role,
        expiresAt: invite.expiresAt,
        invitePath: `/invite/${invite.token}`,
      })),
      currentUser: {
        name: ctx.session.user.name,
        email: ctx.session.user.email,
        image: ctx.session.user.image ?? null,
      },
      canManage: canManageWorkspace(ctx.membership.role),
      membershipId: ctx.membership.id,
      currentUserId: ctx.session.user.id,
    };
  },
);

const profileInputSchema = z
  .object({
    name: z.string().trim().min(1, "Workspace name is required.").max(120),
    websiteUrl: z
      .string()
      .trim()
      .max(500)
      .refine((value) => {
        if (value === "") return true;
        try {
          const url = new URL(value);
          return url.protocol === "http:" || url.protocol === "https:";
        } catch {
          return false;
        }
      }, "Enter a valid http(s) URL.")
      .nullable()
      .optional(),
    phone: z.string().trim().max(40).nullable().optional(),
    tradeVertical: z.enum(TRADE_VERTICALS),
    timezone: z
      .string()
      .trim()
      .min(1, "Timezone is required.")
      .max(80)
      .refine(isValidTimezone, "Enter a valid IANA timezone."),
    serviceAreas: z.array(z.string().trim().min(1).max(80)).max(50),
    businessHours: z.string().trim().max(2000).nullable().optional(),
    awayMessageEnabled: z.boolean().optional(),
    awayMessage: z.string().trim().max(500).optional(),
    businessDays: z
      .array(z.number().int().min(0).max(6))
      .min(1, "Choose at least one business day.")
      .refine((days) => new Set(days).size === days.length, "Business days must be unique.")
      .optional(),
    businessHoursStart: z
      .string()
      .trim()
      .regex(BUSINESS_TIME_PATTERN, "Enter a valid start time (HH:MM).")
      .optional(),
    businessHoursEnd: z
      .string()
      .trim()
      .regex(BUSINESS_TIME_PATTERN, "Enter a valid end time (HH:MM).")
      .optional(),
  })
  .superRefine((value, ctx) => {
    if (value.awayMessageEnabled && !value.awayMessage?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["awayMessage"],
        message: "Write an after-hours auto-reply message.",
      });
    }
  });

export const updateWorkspaceProfile = createServerFn({ method: "POST" })
  .validator(profileInputSchema)
  .handler(async ({ data }) => {
    const ctx = await requireOwner();
    const { db, workspace } = ctx;

    const websiteUrl = normalizeNullable(data.websiteUrl);
    const phone = normalizeNullable(data.phone);
    const businessHours = normalizeNullable(data.businessHours);
    const awayMessageEnabled = data.awayMessageEnabled ?? workspace.awayMessageEnabled;
    const awayMessage =
      data.awayMessage !== undefined ? data.awayMessage.trim() : workspace.awayMessage.trim();
    if (awayMessageEnabled && !awayMessage) {
      throw new Error("Write an after-hours auto-reply message.");
    }
    const businessDays = data.businessDays ?? parseBusinessDays(workspace.businessDays);
    if (businessDays.length === 0) throw new Error("Choose at least one business day.");
    if (new Set(businessDays).size !== businessDays.length) {
      throw new Error("Business days must be unique.");
    }
    const businessHoursStart = data.businessHoursStart ?? workspace.businessHoursStart;
    const businessHoursEnd = data.businessHoursEnd ?? workspace.businessHoursEnd;
    if (
      !BUSINESS_TIME_PATTERN.test(businessHoursStart) ||
      !BUSINESS_TIME_PATTERN.test(businessHoursEnd)
    ) {
      throw new Error("Enter valid business hours (HH:MM).");
    }

    const seen = new Set<string>();
    const serviceAreas: string[] = [];
    for (const rawArea of data.serviceAreas) {
      const area = rawArea.trim();
      if (!area) continue;
      const key = area.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      serviceAreas.push(area);
    }
    if (serviceAreas.length > 50) throw new Error("Up to 50 service areas are allowed.");

    const nowIso = new Date().toISOString();
    await db
      .update(workspaceTable)
      .set({
        name: data.name,
        websiteUrl,
        phone,
        tradeVertical: data.tradeVertical,
        timezone: data.timezone,
        serviceAreas: JSON.stringify(serviceAreas),
        businessHours,
        awayMessageEnabled,
        awayMessage,
        businessDays: JSON.stringify(businessDays),
        businessHoursStart,
        businessHoursEnd,
        updatedAt: nowIso,
      })
      .where(eq(workspaceTable.id, workspace.id));

    await emitDomainEvent({
      db,
      workspaceId: workspace.id,
      type: "workspace.profile_updated",
      entityId: workspace.id,
      payload: {},
    });

    return {
      id: workspace.id,
      name: data.name,
      websiteUrl,
      phone,
      tradeVertical: data.tradeVertical,
      timezone: data.timezone,
      serviceAreas,
      businessHours,
      awayMessageEnabled,
      awayMessage,
      businessDays,
      businessHoursStart,
      businessHoursEnd,
      updatedAt: nowIso,
    };
  });

const inviteInputSchema = z.object({
  email: z.string().trim().max(254).pipe(z.email()),
  role: z.enum(["MEMBER", "OWNER"]).default("MEMBER"),
});

export const inviteMember = createServerFn({ method: "POST" })
  .validator(inviteInputSchema)
  .handler(async ({ data }) => {
    const ctx = await requireOwner();
    const { db, workspace } = ctx;
    const email = data.email.trim().toLowerCase();

    const [existingMember] = await db
      .select({ id: workspaceMember.id })
      .from(workspaceMember)
      .innerJoin(user, eq(workspaceMember.userId, user.id))
      .where(
        and(eq(workspaceMember.workspaceId, workspace.id), sql`lower(${user.email}) = ${email}`),
      )
      .limit(1);
    if (existingMember) throw new Error("This email is already a workspace member.");

    const invite = await upsertWorkspaceInvite(db, {
      workspaceId: workspace.id,
      email,
      role: data.role,
    });
    if (!invite) throw new Error("Could not create invite.");

    const invitePath = `/invite/${invite.token}`;
    const emailSent = await sendWorkspaceInviteEmail(db, {
      inviteId: invite.id,
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      inviterName: ctx.session.user.name,
      email,
      role: invite.role,
      inviteUrl: buildAppUrl(invitePath),
      expiresAt: invite.expiresAt,
    }).catch(() => false);

    return {
      invite: {
        id: invite.id,
        email: invite.email,
        role: invite.role,
        expiresAt: invite.expiresAt,
        invitePath,
      },
      emailSent,
    };
  });

export const revokeInvite = createServerFn({ method: "POST" })
  .validator(z.object({ inviteId: z.string().min(1).max(80) }))
  .handler(async ({ data }) => {
    const ctx = await requireOwner();
    const { db, workspace } = ctx;

    const deleted = await db
      .delete(workspaceInvite)
      .where(
        and(eq(workspaceInvite.id, data.inviteId), eq(workspaceInvite.workspaceId, workspace.id)),
      )
      .returning({ id: workspaceInvite.id });
    if (deleted.length === 0) throw new Error("Invite not found.");

    return { ok: true };
  });

export const changeMemberRole = createServerFn({ method: "POST" })
  .validator(
    z.object({
      memberId: z.string().min(1).max(80),
      role: z.enum(["MEMBER", "OWNER"]),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requireOwner();
    const { db, workspace } = ctx;

    const [target] = await db
      .select({ id: workspaceMember.id, role: workspaceMember.role })
      .from(workspaceMember)
      .where(
        and(eq(workspaceMember.id, data.memberId), eq(workspaceMember.workspaceId, workspace.id)),
      )
      .limit(1);
    if (!target) throw new Error("Member not found.");

    if (target.id === ctx.membership.id && data.role !== "OWNER") {
      throw new Error("You cannot change your own owner role.");
    }

    if (target.role === "OWNER" && data.role !== "OWNER") {
      const owners = await db
        .select({ id: workspaceMember.id })
        .from(workspaceMember)
        .where(
          and(eq(workspaceMember.workspaceId, workspace.id), eq(workspaceMember.role, "OWNER")),
        );
      if (owners.length <= 1) throw new Error("A workspace needs at least one owner.");
    }

    const updated = await updateWorkspaceMemberRole(
      db,
      workspace.id,
      ctx.membership.id,
      target.id,
      data.role,
    );
    if (!updated) throw new Error("Could not update member role.");

    return { ok: true };
  });

export const listAuditEvents = createServerFn({ method: "GET" })
  .validator(
    z.object({
      search: z.string().trim().max(200).optional(),
      type: z.string().trim().max(160).optional(),
      limit: z.number().int().min(1).max(100).optional(),
      offset: z.number().int().min(0).optional(),
    }),
  )
  .handler(async ({ data }): Promise<AuditEventsResult> => {
    const ctx = await requireDashboardContext();
    const { db, workspace } = ctx;
    const limit = data.limit ?? 25;
    const offset = data.offset ?? 0;
    const typeFilter = data.type;
    const needle = data.search?.trim().toLowerCase() ?? "";
    const actionAuditType = "integration_action";
    const wantsEvents = !typeFilter || typeFilter !== actionAuditType;
    const wantsActions = !typeFilter || typeFilter === actionAuditType;
    const fetchSize = offset + limit;

    const eventConditions = [eq(domainEvent.workspaceId, workspace.id)];
    if (typeFilter) eventConditions.push(eq(domainEvent.type, typeFilter));
    if (needle) {
      eventConditions.push(
        or(
          sql`instr(lower(${domainEvent.type}), ${needle}) > 0`,
          sql`instr(lower(coalesce(${domainEvent.entityId}, '')), ${needle}) > 0`,
          sql`instr(lower(${domainEvent.payload}), ${needle}) > 0`,
        )!,
      );
    }

    const actionConditions = [eq(integrationAction.workspaceId, workspace.id)];
    if (needle) {
      actionConditions.push(
        or(
          sql`instr(lower(${integrationAction.provider}), ${needle}) > 0`,
          sql`instr(lower(${integrationAction.actionType}), ${needle}) > 0`,
          sql`instr(lower(${integrationAction.status}), ${needle}) > 0`,
          sql`instr(lower(coalesce(${integrationAction.errorMessage}, '')), ${needle}) > 0`,
          sql`instr(lower(${integrationAction.payload}), ${needle}) > 0`,
          sql`instr(lower(coalesce(${integrationAction.result}, '')), ${needle}) > 0`,
        )!,
      );
    }

    const eventWhere = wantsEvents ? and(...eventConditions) : sql`0 = 1`;
    const actionWhere = wantsActions ? and(...actionConditions) : sql`0 = 1`;

    const [eventRows, actionRows, eventCountRows, actionCountRows, eventTypeRows, actionExists] =
      await Promise.all([
        db
          .select({
            id: domainEvent.id,
            type: domainEvent.type,
            entityId: domainEvent.entityId,
            payload: domainEvent.payload,
            createdAt: domainEvent.createdAt,
          })
          .from(domainEvent)
          .where(eventWhere)
          .orderBy(desc(domainEvent.createdAt), desc(domainEvent.id))
          .limit(fetchSize),
        db
          .select({
            id: integrationAction.id,
            provider: integrationAction.provider,
            actionType: integrationAction.actionType,
            status: integrationAction.status,
            payload: integrationAction.payload,
            result: integrationAction.result,
            errorMessage: integrationAction.errorMessage,
            createdAt: integrationAction.createdAt,
          })
          .from(integrationAction)
          .where(actionWhere)
          .orderBy(desc(integrationAction.createdAt), desc(integrationAction.id))
          .limit(fetchSize),
        db
          .select({ count: sql<number>`count(*)` })
          .from(domainEvent)
          .where(eventWhere),
        db
          .select({ count: sql<number>`count(*)` })
          .from(integrationAction)
          .where(actionWhere),
        db
          .selectDistinct({ type: domainEvent.type })
          .from(domainEvent)
          .where(eq(domainEvent.workspaceId, workspace.id))
          .orderBy(asc(domainEvent.type)),
        db
          .select({ id: integrationAction.id })
          .from(integrationAction)
          .where(eq(integrationAction.workspaceId, workspace.id))
          .limit(1),
      ]);

    const combined: AuditEventRow[] = [
      ...eventRows.map((row) => ({
        id: row.id,
        kind: "event" as const,
        type: row.type,
        entityId: row.entityId ?? null,
        payload: row.payload ?? "{}",
        createdAt: row.createdAt,
        provider: null,
        actionType: null,
        status: null,
        errorMessage: null,
        result: null,
      })),
      ...actionRows.map((row) => ({
        id: row.id,
        kind: "integration_action" as const,
        type: actionAuditType,
        entityId: `${row.provider}:${row.actionType}`,
        payload: row.payload ?? "{}",
        createdAt: row.createdAt,
        provider: row.provider,
        actionType: row.actionType,
        status: row.status,
        errorMessage: row.errorMessage ?? null,
        result: row.result ?? null,
      })),
    ];

    combined.sort((a, b) => {
      if (a.createdAt !== b.createdAt) return b.createdAt.localeCompare(a.createdAt);
      return b.id.localeCompare(a.id);
    });

    const page = combined.slice(offset, offset + limit);
    const total = Number(eventCountRows[0]?.count ?? 0) + Number(actionCountRows[0]?.count ?? 0);
    const types = [
      ...eventTypeRows.map((row) => row.type),
      ...(actionExists.length > 0 ? [actionAuditType] : []),
    ].sort();

    return {
      events: page,
      total,
      hasMore: offset + page.length < total,
      types,
    };
  });

export const removeMember = createServerFn({ method: "POST" })
  .validator(z.object({ memberId: z.string().min(1).max(80) }))
  .handler(async ({ data }) => {
    const ctx = await requireOwner();
    const { db, workspace } = ctx;

    if (data.memberId === ctx.membership.id) throw new Error("You cannot remove yourself.");

    const [target] = await db
      .select({ id: workspaceMember.id, role: workspaceMember.role })
      .from(workspaceMember)
      .where(
        and(eq(workspaceMember.id, data.memberId), eq(workspaceMember.workspaceId, workspace.id)),
      )
      .limit(1);
    if (!target) throw new Error("Member not found.");

    if (target.role === "OWNER") {
      const owners = await db
        .select({ id: workspaceMember.id })
        .from(workspaceMember)
        .where(
          and(eq(workspaceMember.workspaceId, workspace.id), eq(workspaceMember.role, "OWNER")),
        );
      if (owners.length <= 1) throw new Error("A workspace needs at least one owner.");
    }

    const removed = await removeWorkspaceMember(db, workspace.id, ctx.membership.id, target.id);
    if (!removed) throw new Error("Could not remove member.");

    return { ok: true };
  });
