import { and, eq, inArray, lte, ne, notExists, sql } from "drizzle-orm";

import { BRAND } from "@/lib/brand";
import type { Db } from "@/lib/db/client";
import {
  conversation,
  emailDeliveryLog,
  user as userTable,
  widget as widgetTable,
  workspace as workspaceTable,
  workspaceMember,
} from "@/lib/db/schema";
import { buildAppUrl, createUnsubscribeUrl } from "@/lib/email/layout";
import { sendPlatformEmail } from "@/lib/email/sender";
import {
  renderBillingEmail,
  renderContactConfirmationEmail,
  renderContactInternalAlertEmail,
  renderEscalationAlertEmail,
  renderFirstConversationEmail,
  renderInviteAcceptedEmail,
  renderLeadCapturedEmail,
  renderOnboardingCompleteEmail,
  renderOnboardingEmail1,
  renderOnboardingEmail2,
  renderOnboardingEmail3,
  renderPasswordChangedEmail,
  renderWelcomeEmail,
  renderWidgetInactive3dEmail,
  renderWidgetInactive7dEmail,
  renderWorkspaceInviteEmail,
  type BillingEmailKind,
} from "@/lib/email/templates";
import { logError } from "@/lib/logging/logger";

const DAY_MS = 24 * 60 * 60 * 1000;

async function listWorkspaceOwnerRecipients(db: Db, workspaceId: string) {
  return db
    .select({
      userId: userTable.id,
      email: userTable.email,
      name: userTable.name,
      marketingEmailsOptOut: userTable.marketingEmailsOptOut,
    })
    .from(workspaceMember)
    .innerJoin(userTable, eq(workspaceMember.userId, userTable.id))
    .where(
      and(
        eq(workspaceMember.workspaceId, workspaceId),
        eq(workspaceMember.role, "OWNER"),
        eq(userTable.emailVerified, true),
      ),
    );
}

async function getWorkspaceName(db: Db, workspaceId: string): Promise<string> {
  const [ws] = await db
    .select({ name: workspaceTable.name })
    .from(workspaceTable)
    .where(eq(workspaceTable.id, workspaceId))
    .limit(1);
  return ws?.name || BRAND.name;
}

export async function sendWelcomeEmailIfNeeded(
  db: Db,
  user: { id: string; name: string; email: string },
) {
  const { subject, html, text } = renderWelcomeEmail({ name: user.name });
  await sendPlatformEmail({
    db,
    dedupeKey: `welcome:${user.id}`,
    emailType: "welcome",
    to: user.email,
    subject,
    html,
    text,
    userId: user.id,
    category: "transactional",
  });
}

export async function sendWorkspaceInviteEmail(
  db: Db,
  input: {
    inviteId: string;
    workspaceId: string;
    workspaceName: string;
    inviterName: string;
    email: string;
    role: string;
    inviteUrl: string;
    expiresAt: string;
  },
): Promise<boolean> {
  const { subject, html, text } = renderWorkspaceInviteEmail({
    inviterName: input.inviterName,
    workspaceName: input.workspaceName,
    role: input.role,
    inviteUrl: input.inviteUrl,
    expiresAt: input.expiresAt,
  });
  const result = await sendPlatformEmail({
    db,
    dedupeKey: `workspace_invite:${input.inviteId}:${input.expiresAt}`,
    emailType: "workspace_invite",
    to: input.email,
    subject,
    html,
    text,
    workspaceId: input.workspaceId,
    category: "transactional",
    devMeta: { inviteUrl: input.inviteUrl },
  });
  return result.ok && result.status !== "FAILED";
}

export async function sendInviteAcceptedEmails(
  db: Db,
  input: {
    inviteId: string;
    workspaceId: string;
    workspaceName: string;
    memberName: string;
    memberEmail: string;
  },
) {
  const owners = await listWorkspaceOwnerRecipients(db, input.workspaceId);
  const { subject, html, text } = renderInviteAcceptedEmail({
    memberName: input.memberName,
    memberEmail: input.memberEmail,
    workspaceName: input.workspaceName,
  });
  for (const owner of owners) {
    if (owner.email.toLowerCase() === input.memberEmail.toLowerCase()) continue;
    await sendPlatformEmail({
      db,
      dedupeKey: `workspace_invite_accepted:${input.inviteId}:${owner.userId}`,
      emailType: "workspace_invite_accepted",
      to: owner.email,
      subject,
      html,
      text,
      userId: owner.userId,
      workspaceId: input.workspaceId,
      category: "transactional",
    });
  }
}

export async function sendPasswordChangedEmail(
  db: Db,
  user: { id: string; name: string; email: string },
) {
  const { subject, html, text } = renderPasswordChangedEmail({ name: user.name });
  await sendPlatformEmail({
    db,
    emailType: "password_changed",
    to: user.email,
    subject,
    html,
    text,
    userId: user.id,
    category: "transactional",
  });
}

export async function sendOnboardingCompleteEmails(
  db: Db,
  workspaceId: string,
  progress: { pagesCrawled: number; chunksIndexed: number; qaPairsCreated: number },
  workflowRunId: string,
) {
  const [workspaceName, owners] = await Promise.all([
    getWorkspaceName(db, workspaceId),
    listWorkspaceOwnerRecipients(db, workspaceId),
  ]);
  const { subject, html, text } = renderOnboardingCompleteEmail({
    workspaceName,
    pagesCrawled: progress.pagesCrawled,
    chunksIndexed: progress.chunksIndexed,
    qaPairsCreated: progress.qaPairsCreated,
  });
  for (const owner of owners) {
    await sendPlatformEmail({
      db,
      dedupeKey: `onboarding_complete:${workflowRunId}:${owner.userId}`,
      emailType: "onboarding_complete",
      to: owner.email,
      subject,
      html,
      text,
      userId: owner.userId,
      workspaceId,
      category: "transactional",
    });
  }
}

export async function sendFirstConversationEmails(
  db: Db,
  workspaceId: string,
  conversationId: string,
) {
  const [countRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(conversation)
    .where(and(eq(conversation.workspaceId, workspaceId), eq(conversation.isDemo, false)));
  if (Number(countRow?.count ?? 0) !== 1) return;

  const [workspaceName, owners] = await Promise.all([
    getWorkspaceName(db, workspaceId),
    listWorkspaceOwnerRecipients(db, workspaceId),
  ]);
  const conversationUrl = buildAppUrl(`/inbox?conversation=${encodeURIComponent(conversationId)}`);
  const { subject, html, text } = renderFirstConversationEmail({ workspaceName, conversationUrl });

  for (const owner of owners) {
    await sendPlatformEmail({
      db,
      dedupeKey: `first_conversation:${workspaceId}:${owner.userId}`,
      emailType: "first_conversation",
      to: owner.email,
      subject,
      html,
      text,
      userId: owner.userId,
      workspaceId,
      category: "transactional",
    });
  }
}

export async function sendEscalationAlertEmails(
  db: Db,
  workspaceId: string,
  conversationId: string,
  messagePreview: string,
) {
  const [workspaceName, owners] = await Promise.all([
    getWorkspaceName(db, workspaceId),
    listWorkspaceOwnerRecipients(db, workspaceId),
  ]);
  const { subject, html, text } = renderEscalationAlertEmail({ workspaceName, messagePreview });
  for (const owner of owners) {
    await sendPlatformEmail({
      db,
      dedupeKey: `escalation:${conversationId}:${owner.userId}`,
      emailType: "conversation_escalated",
      to: owner.email,
      subject,
      html,
      text,
      userId: owner.userId,
      workspaceId,
      category: "transactional",
    });
  }
}

export async function sendLeadCapturedEmails(
  db: Db,
  workspaceId: string,
  lead: {
    id: string;
    name: string;
    email?: string | null;
    phone?: string | null;
    urgency?: string | null;
  },
) {
  const [workspaceName, owners] = await Promise.all([
    getWorkspaceName(db, workspaceId),
    listWorkspaceOwnerRecipients(db, workspaceId),
  ]);
  const { subject, html, text } = renderLeadCapturedEmail({
    workspaceName,
    leadName: lead.name,
    leadEmail: lead.email,
    leadPhone: lead.phone,
    urgency: lead.urgency,
  });
  for (const owner of owners) {
    await sendPlatformEmail({
      db,
      dedupeKey: `lead_captured:${lead.id}:${owner.userId}`,
      emailType: "lead_captured",
      to: owner.email,
      subject,
      html,
      text,
      userId: owner.userId,
      workspaceId,
      category: "transactional",
    });
  }
}

export async function sendBillingLifecycleEmail(
  db: Db,
  input: {
    kind: BillingEmailKind;
    dedupeKey: string;
    workspaceId: string;
    planLabel: string;
    intervalLabel?: string | null;
    periodEnd?: string | null;
  },
) {
  const [workspaceName, owners] = await Promise.all([
    getWorkspaceName(db, input.workspaceId),
    listWorkspaceOwnerRecipients(db, input.workspaceId),
  ]);
  const { subject, html, text } = renderBillingEmail(input.kind, {
    workspaceName,
    planLabel: input.planLabel,
    intervalLabel: input.intervalLabel,
    periodEnd: input.periodEnd,
  });
  for (const owner of owners) {
    await sendPlatformEmail({
      db,
      dedupeKey: `${input.dedupeKey}:${owner.userId}`,
      emailType: `billing.${input.kind}`,
      to: owner.email,
      subject,
      html,
      text,
      userId: owner.userId,
      workspaceId: input.workspaceId,
      category: "transactional",
    });
  }
}

export async function sendContactInquiryEmails(input: {
  name: string;
  email: string;
  company: string;
  website: string | null;
  topic: string;
  message: string;
}): Promise<boolean> {
  const confirm = renderContactConfirmationEmail({ name: input.name, topic: input.topic });
  const alert = renderContactInternalAlertEmail(input);

  const [confirmResult, alertResult] = await Promise.all([
    sendPlatformEmail({
      emailType: "contact_confirmation",
      to: input.email,
      subject: confirm.subject,
      html: confirm.html,
      text: confirm.text,
      category: "transactional",
    }),
    sendPlatformEmail({
      emailType: "contact_internal_alert",
      to: BRAND.adminEmail,
      subject: alert.subject,
      html: alert.html,
      text: alert.text,
      replyTo: input.email,
      category: "transactional",
    }),
  ]);
  return confirmResult.ok || alertResult.ok;
}

export async function processScheduledLifecycleEmails(
  db: Db,
  now = new Date(),
): Promise<{ onboardingSent: number; widgetNudgesSent: number }> {
  let onboardingSent = 0;
  let widgetNudgesSent = 0;
  const nowMs = now.getTime();

  // 1) 3 Onboarding drip emails (Day 1 / Day 3 / Day 6 after verified signup).
  try {
    const day1Cutoff = new Date(nowMs - DAY_MS);
    const verifiedUsers = await db
      .select({
        id: userTable.id,
        name: userTable.name,
        email: userTable.email,
        createdAt: userTable.createdAt,
      })
      .from(userTable)
      .where(
        and(
          eq(userTable.emailVerified, true),
          eq(userTable.marketingEmailsOptOut, false),
          lte(userTable.createdAt, day1Cutoff),
        ),
      )
      .limit(100);

    if (verifiedUsers.length > 0) {
      const userIds = verifiedUsers.map((entry) => entry.id);
      const [sentLogs, memberWorkspaces] = await Promise.all([
        db
          .select({ dedupeKey: emailDeliveryLog.dedupeKey })
          .from(emailDeliveryLog)
          .where(
            and(
              inArray(emailDeliveryLog.userId, userIds),
              inArray(emailDeliveryLog.emailType, ["onboarding_1", "onboarding_2", "onboarding_3"]),
              eq(emailDeliveryLog.status, "SENT"),
            ),
          ),
        db
          .select({
            userId: workspaceMember.userId,
            websiteUrl: workspaceTable.websiteUrl,
          })
          .from(workspaceMember)
          .innerJoin(workspaceTable, eq(workspaceMember.workspaceId, workspaceTable.id))
          .where(and(inArray(workspaceMember.userId, userIds), ne(workspaceTable.websiteUrl, ""))),
      ]);

      const sentKeys = new Set(sentLogs.map((row) => row.dedupeKey));
      const usersWithSite = new Set(memberWorkspaces.map((row) => row.userId));

      for (const recipient of verifiedUsers) {
        const ageMs = nowMs - new Date(recipient.createdAt).getTime();
        const unsubscribeUrl = await createUnsubscribeUrl(recipient.id);

        if (ageMs >= DAY_MS && !sentKeys.has(`onboarding_1:${recipient.id}`)) {
          const email = renderOnboardingEmail1({
            name: recipient.name,
            hasWorkspaceSite: usersWithSite.has(recipient.id),
            unsubscribeUrl,
          });
          const res = await sendPlatformEmail({
            db,
            dedupeKey: `onboarding_1:${recipient.id}`,
            emailType: "onboarding_1",
            to: recipient.email,
            subject: email.subject,
            html: email.html,
            text: email.text,
            userId: recipient.id,
            category: "lifecycle",
          });
          if (res.status === "SENT") onboardingSent += 1;
        } else if (ageMs >= 3 * DAY_MS && !sentKeys.has(`onboarding_2:${recipient.id}`)) {
          const email = renderOnboardingEmail2({
            name: recipient.name,
            unsubscribeUrl,
          });
          const res = await sendPlatformEmail({
            db,
            dedupeKey: `onboarding_2:${recipient.id}`,
            emailType: "onboarding_2",
            to: recipient.email,
            subject: email.subject,
            html: email.html,
            text: email.text,
            userId: recipient.id,
            category: "lifecycle",
          });
          if (res.status === "SENT") onboardingSent += 1;
        } else if (ageMs >= 6 * DAY_MS && !sentKeys.has(`onboarding_3:${recipient.id}`)) {
          const email = renderOnboardingEmail3({
            name: recipient.name,
            unsubscribeUrl,
          });
          const res = await sendPlatformEmail({
            db,
            dedupeKey: `onboarding_3:${recipient.id}`,
            emailType: "onboarding_3",
            to: recipient.email,
            subject: email.subject,
            html: email.html,
            text: email.text,
            userId: recipient.id,
            category: "lifecycle",
          });
          if (res.status === "SENT") onboardingSent += 1;
        }
      }
    }
  } catch (error) {
    logError("email.scheduled.onboarding_failed", {
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }

  // 2) Inactive widget nudges: 3 days & 7 days after widget creation with zero non-demo conversations.
  try {
    const threeDaysAgoIso = new Date(nowMs - 3 * DAY_MS).toISOString();
    const inactiveWidgets = await db
      .select({
        widgetId: widgetTable.id,
        workspaceId: widgetTable.workspaceId,
        workspaceName: workspaceTable.name,
        widgetCreatedAt: widgetTable.createdAt,
        ownerId: userTable.id,
        ownerName: userTable.name,
        ownerEmail: userTable.email,
      })
      .from(widgetTable)
      .innerJoin(workspaceTable, eq(widgetTable.workspaceId, workspaceTable.id))
      .innerJoin(
        workspaceMember,
        and(eq(workspaceMember.workspaceId, workspaceTable.id), eq(workspaceMember.role, "OWNER")),
      )
      .innerJoin(
        userTable,
        and(
          eq(userTable.id, workspaceMember.userId),
          eq(userTable.emailVerified, true),
          eq(userTable.marketingEmailsOptOut, false),
        ),
      )
      .where(
        and(
          lte(widgetTable.createdAt, threeDaysAgoIso),
          notExists(
            db
              .select({ id: conversation.id })
              .from(conversation)
              .where(
                and(
                  eq(conversation.workspaceId, widgetTable.workspaceId),
                  eq(conversation.isDemo, false),
                ),
              ),
          ),
        ),
      )
      .limit(100);

    if (inactiveWidgets.length > 0) {
      const widgetIds = [...new Set(inactiveWidgets.map((row) => row.widgetId))];
      const sentLogs = await db
        .select({ dedupeKey: emailDeliveryLog.dedupeKey })
        .from(emailDeliveryLog)
        .where(
          and(
            inArray(emailDeliveryLog.widgetId, widgetIds),
            inArray(emailDeliveryLog.emailType, ["widget_inactive_3d", "widget_inactive_7d"]),
            eq(emailDeliveryLog.status, "SENT"),
          ),
        );
      const sentKeys = new Set(sentLogs.map((row) => row.dedupeKey));

      for (const row of inactiveWidgets) {
        const ageMs = nowMs - new Date(row.widgetCreatedAt).getTime();
        const unsubscribeUrl = await createUnsubscribeUrl(row.ownerId);
        const key3d = `widget_inactive_3d:${row.widgetId}:${row.ownerId}`;
        const key7d = `widget_inactive_7d:${row.widgetId}:${row.ownerId}`;

        if (ageMs >= 3 * DAY_MS && !sentKeys.has(key3d)) {
          const email = renderWidgetInactive3dEmail({
            name: row.ownerName,
            workspaceName: row.workspaceName,
            unsubscribeUrl,
          });
          const res = await sendPlatformEmail({
            db,
            dedupeKey: key3d,
            emailType: "widget_inactive_3d",
            to: row.ownerEmail,
            subject: email.subject,
            html: email.html,
            text: email.text,
            userId: row.ownerId,
            workspaceId: row.workspaceId,
            widgetId: row.widgetId,
            category: "lifecycle",
          });
          if (res.status === "SENT") widgetNudgesSent += 1;
        } else if (ageMs >= 7 * DAY_MS && !sentKeys.has(key7d)) {
          const email = renderWidgetInactive7dEmail({
            name: row.ownerName,
            workspaceName: row.workspaceName,
            unsubscribeUrl,
          });
          const res = await sendPlatformEmail({
            db,
            dedupeKey: key7d,
            emailType: "widget_inactive_7d",
            to: row.ownerEmail,
            subject: email.subject,
            html: email.html,
            text: email.text,
            userId: row.ownerId,
            workspaceId: row.workspaceId,
            widgetId: row.widgetId,
            category: "lifecycle",
          });
          if (res.status === "SENT") widgetNudgesSent += 1;
        }
      }
    }
  } catch (error) {
    logError("email.scheduled.widget_nudges_failed", {
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }

  return { onboardingSent, widgetNudgesSent };
}
