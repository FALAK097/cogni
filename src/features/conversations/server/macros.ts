import { randomUUID } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";

import { getDb, isUniqueConstraintError, type Db } from "@/lib/db/client";
import { inboxMacro } from "@/lib/db/schema";
import { serializeMacroActions, type MacroActions } from "@/features/inbox/macro-types";

export interface InboxMacroInput {
  name: string;
  content: string;
  actions?: MacroActions;
}

export class InboxMacroNameConflictError extends Error {
  constructor() {
    super("A saved reply with that name already exists in this workspace.");
    this.name = "InboxMacroNameConflictError";
  }
}

export async function listInboxMacros(workspaceId: string, db: Db = getDb()) {
  return db.query.inboxMacro.findMany({
    where: eq(inboxMacro.workspaceId, workspaceId),
    columns: {
      id: true,
      name: true,
      content: true,
      actions: true,
      createdByMembershipId: true,
    },
    orderBy: [asc(inboxMacro.name)],
  });
}

export async function createInboxMacro(
  workspaceId: string,
  membershipId: string,
  input: InboxMacroInput,
  db: Db = getDb(),
) {
  try {
    const [macro] = await db
      .insert(inboxMacro)
      .values({
        id: randomUUID(),
        name: input.name.trim(),
        content: input.content.trim(),
        actions: serializeMacroActions(input.actions),
        workspaceId,
        createdByMembershipId: membershipId,
        updatedAt: new Date().toISOString(),
      })
      .returning({
        id: inboxMacro.id,
        name: inboxMacro.name,
        content: inboxMacro.content,
        actions: inboxMacro.actions,
        createdByMembershipId: inboxMacro.createdByMembershipId,
      });

    return macro;
  } catch (error) {
    if (isUniqueConstraintError(error)) throw new InboxMacroNameConflictError();
    throw error;
  }
}

export async function updateInboxMacro(
  workspaceId: string,
  macroId: string,
  membershipId: string,
  canManageWorkspace: boolean,
  input: InboxMacroInput,
  db: Db = getDb(),
) {
  try {
    const [macro] = await db
      .update(inboxMacro)
      .set({
        name: input.name.trim(),
        content: input.content.trim(),
        actions: serializeMacroActions(input.actions),
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(inboxMacro.id, macroId),
          eq(inboxMacro.workspaceId, workspaceId),
          ...(canManageWorkspace ? [] : [eq(inboxMacro.createdByMembershipId, membershipId)]),
        ),
      )
      .returning({
        id: inboxMacro.id,
        name: inboxMacro.name,
        content: inboxMacro.content,
        actions: inboxMacro.actions,
        createdByMembershipId: inboxMacro.createdByMembershipId,
      });

    return macro ?? null;
  } catch (error) {
    if (isUniqueConstraintError(error)) throw new InboxMacroNameConflictError();
    throw error;
  }
}

export async function deleteInboxMacro(
  workspaceId: string,
  macroId: string,
  membershipId: string,
  canManageWorkspace: boolean,
  db: Db = getDb(),
) {
  const deleted = await db
    .delete(inboxMacro)
    .where(
      and(
        eq(inboxMacro.id, macroId),
        eq(inboxMacro.workspaceId, workspaceId),
        ...(canManageWorkspace ? [] : [eq(inboxMacro.createdByMembershipId, membershipId)]),
      ),
    )
    .returning({ id: inboxMacro.id });

  return deleted.length > 0;
}
