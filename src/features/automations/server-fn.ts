import { createServerFn } from "@tanstack/react-start";
import { asc, and, eq } from "drizzle-orm";
import { z } from "zod";

import {
  automationRuleInputSchema,
  parseAutomationActions,
  parseAutomationConditions,
  parseAutomationTrigger,
  serializeAutomationActions,
  serializeAutomationConditions,
  type AutomationAction,
  type AutomationCondition,
  type AutomationTrigger,
} from "@/features/automations/types";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { canManageWorkspace } from "@/lib/auth/permissions";
import { automationRule, user, workspaceMember } from "@/lib/db/schema";

export type AutomationRuleRow = {
  id: string;
  name: string;
  trigger: AutomationTrigger;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  active: boolean;
  lastRunAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AutomationMemberOption = {
  id: string;
  name: string;
};

export type AutomationRulesResult = {
  rules: AutomationRuleRow[];
  canManage: boolean;
  members: AutomationMemberOption[];
};

function toAutomationRuleRow(row: typeof automationRule.$inferSelect): AutomationRuleRow {
  return {
    id: row.id,
    name: row.name,
    trigger: parseAutomationTrigger(row.trigger),
    conditions: parseAutomationConditions(row.conditions),
    actions: parseAutomationActions(row.actions),
    active: row.active,
    lastRunAt: row.lastRunAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

const MANAGE_AUTOMATIONS_ERROR = "Only workspace owners can manage automations.";

function requireAutomationOwner(role: string) {
  if (!canManageWorkspace(role)) throw new Error(MANAGE_AUTOMATIONS_ERROR);
}

export const listAutomationRules = createServerFn({ method: "GET" }).handler(
  async (): Promise<AutomationRulesResult> => {
    const ctx = await requireDashboardContext();
    const { db, workspace } = ctx;

    const [ruleRows, memberRows] = await Promise.all([
      db
        .select()
        .from(automationRule)
        .where(eq(automationRule.workspaceId, workspace.id))
        .orderBy(asc(automationRule.createdAt), asc(automationRule.id)),
      db
        .select({
          id: workspaceMember.id,
          name: user.name,
        })
        .from(workspaceMember)
        .innerJoin(user, eq(workspaceMember.userId, user.id))
        .where(eq(workspaceMember.workspaceId, workspace.id))
        .orderBy(asc(workspaceMember.createdAt)),
    ]);

    return {
      rules: ruleRows.map(toAutomationRuleRow),
      canManage: canManageWorkspace(ctx.membership.role),
      members: memberRows,
    };
  },
);

export const saveAutomationRule = createServerFn({ method: "POST" })
  .validator(automationRuleInputSchema)
  .handler(async ({ data }): Promise<AutomationRuleRow> => {
    const ctx = await requireDashboardContext();
    requireAutomationOwner(ctx.membership.role);
    const { db, workspace } = ctx;
    const nowIso = new Date().toISOString();
    const conditions = serializeAutomationConditions(data.conditions);
    const actions = serializeAutomationActions(data.actions);

    if (data.id) {
      const [existing] = await db
        .select({ id: automationRule.id })
        .from(automationRule)
        .where(and(eq(automationRule.id, data.id), eq(automationRule.workspaceId, workspace.id)))
        .limit(1);
      if (!existing) throw new Error("Automation rule not found.");

      const [updated] = await db
        .update(automationRule)
        .set({
          name: data.name,
          trigger: data.trigger,
          conditions,
          actions,
          active: data.active,
          updatedAt: nowIso,
        })
        .where(and(eq(automationRule.id, data.id), eq(automationRule.workspaceId, workspace.id)))
        .returning();
      if (!updated) throw new Error("Automation rule not found.");
      return toAutomationRuleRow(updated);
    }

    const [created] = await db
      .insert(automationRule)
      .values({
        id: crypto.randomUUID(),
        workspaceId: workspace.id,
        name: data.name,
        trigger: data.trigger,
        conditions,
        actions,
        active: data.active,
        createdAt: nowIso,
        updatedAt: nowIso,
      })
      .returning();
    if (!created) throw new Error("Could not create automation rule.");
    return toAutomationRuleRow(created);
  });

export const deleteAutomationRule = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().trim().min(1).max(80) }))
  .handler(async ({ data }) => {
    const ctx = await requireDashboardContext();
    requireAutomationOwner(ctx.membership.role);
    const { db, workspace } = ctx;

    const deleted = await db
      .delete(automationRule)
      .where(and(eq(automationRule.id, data.id), eq(automationRule.workspaceId, workspace.id)))
      .returning({ id: automationRule.id });
    if (deleted.length === 0) throw new Error("Automation rule not found.");

    return { ok: true };
  });
