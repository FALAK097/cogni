import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { notification as notificationTable } from "@/lib/db/schema";

export type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

export const listNotifications = createServerFn({ method: "GET" }).handler(async () => {
  const { db, workspace, session } = await requireDashboardContext();
  const rows = await db
    .select({
      id: notificationTable.id,
      type: notificationTable.type,
      title: notificationTable.title,
      body: notificationTable.body,
      readAt: notificationTable.readAt,
      createdAt: notificationTable.createdAt,
    })
    .from(notificationTable)
    .where(
      and(
        eq(notificationTable.workspaceId, workspace.id),
        eq(notificationTable.userId, session.user.id),
      ),
    )
    .orderBy(desc(notificationTable.createdAt))
    .limit(30);

  const items: NotificationItem[] = rows.map((row) => ({
    ...row,
    createdAt: row.createdAt ?? new Date().toISOString(),
  }));
  return {
    items,
    unreadCount: items.filter((item) => !item.readAt).length,
  };
});

export const markNotificationRead = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }) => {
    const { db, workspace, session } = await requireDashboardContext();
    const nowIso = new Date().toISOString();
    await db
      .update(notificationTable)
      .set({ readAt: nowIso })
      .where(
        and(
          eq(notificationTable.id, data.id),
          eq(notificationTable.workspaceId, workspace.id),
          eq(notificationTable.userId, session.user.id),
        ),
      );
    return { ok: true };
  });

export const markAllNotificationsRead = createServerFn({ method: "POST" }).handler(async () => {
  const { db, workspace, session } = await requireDashboardContext();
  const nowIso = new Date().toISOString();
  await db
    .update(notificationTable)
    .set({ readAt: nowIso })
    .where(
      and(
        eq(notificationTable.workspaceId, workspace.id),
        eq(notificationTable.userId, session.user.id),
        isNull(notificationTable.readAt),
      ),
    );
  return { ok: true };
});
