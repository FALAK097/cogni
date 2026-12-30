import { and, eq, gte, inArray, isNotNull, lte, ne, notExists, or, sql } from "drizzle-orm";

import {
  effectiveWorkspacePlan,
  formatPlanLabel,
  isSelfHostedMode,
  type WorkspacePlan,
} from "@/lib/billing/plans";
import { BRAND } from "@/lib/brand";
import type { Db } from "@/lib/db/client";
import {
  conversation,
  emailDeliveryLog,
  user as userTable,
  widget as widgetTable,
  workflowRun,
  workspace as workspaceTable,
  workspaceMember,
  workspaceSubscription,
} from "@/lib/db/schema";
import { buildAppUrl, createUnsubscribeUrl } from "@/lib/email/layout";
import { sendPlatformEmail } from "@/lib/email/sender";
import {
  renderBillingEmail,
  renderEscalationAlertEmail,
  renderFirstConversationEmail,
  renderInviteAcceptedEmail,
  renderLeadCapturedEmail,
  renderOnboardingBounceEmail,
  renderOnboardingCompleteEmail,
  renderOnboardingEmail1,
  renderOnboardingEmail2,
  renderOnboardingEmail3,
  renderPasswordChangedEmail,
  renderPaymentBounceEmail,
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
    workspaceId,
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
  let sent = 0;
  for (const owner of owners) {
    const result = await sendPlatformEmail({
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
    if (result.status === "SENT") sent += 1;
  }
  return sent;
}

export async function sendOnboardingBounceEmail(
  db: Db,
  input: {
    workspaceId: string;
    workspaceName: string;
    hasOnboardingRun: boolean;
    planActive: boolean;
    recipient: { userId: string; email: string; name: string };
  },
) {
  const unsubscribeUrl = await createUnsubscribeUrl(input.recipient.userId);
  const email = renderOnboardingBounceEmail({
    name: input.recipient.name,
    workspaceName: input.workspaceName,
    workspaceId: input.workspaceId,
    hasOnboardingRun: input.hasOnboardingRun,
    planActive: input.planActive,
    unsubscribeUrl,
  });
  return sendPlatformEmail({
    db,
    dedupeKey: `onboarding_bounced:${input.workspaceId}:${input.recipient.userId}`,
    emailType: "onboarding_bounced",
    to: input.recipient.email,
    subject: email.subject,
    html: email.html,
    text: email.text,
    userId: input.recipient.userId,
    workspaceId: input.workspaceId,
    category: "lifecycle",
  });
}

export async function sendPaymentBounceForWorkspace(
  db: Db,
  workspaceId: string,
  options: { checkoutKey?: string | null } = {},
): Promise<number> {
  if (isSelfHostedMode()) return 0;
  const [workspaceRow] = await db
    .select({ id: workspaceTable.id, name: workspaceTable.name, status: workspaceTable.status })
    .from(workspaceTable)
    .where(eq(workspaceTable.id, workspaceId))
    .limit(1);
  if (!workspaceRow) return 0;

  const [subscription] = await db
    .select()
    .from(workspaceSubscription)
    .where(eq(workspaceSubscription.workspaceId, workspaceId))
    .limit(1);
  if (!subscription || effectiveWorkspacePlan(subscription) !== "NONE") return 0;

  const checkoutKey =
    options.checkoutKey ??
    subscription.checkoutIntentId ??
    subscription.checkoutSessionId ??
    subscription.id;
  const owners = await listWorkspaceOwnerRecipients(db, workspaceId);
  const planLabel = subscription.checkoutPlan
    ? formatPlanLabel(subscription.checkoutPlan as WorkspacePlan)
    : null;
  const intervalLabel =
    subscription.checkoutInterval === "ANNUAL"
      ? "Yearly"
      : subscription.checkoutInterval === "MONTHLY"
        ? "Monthly"
        : null;

  let sent = 0;
  for (const owner of owners) {
    const unsubscribeUrl = await createUnsubscribeUrl(owner.userId);
    const email = renderPaymentBounceEmail({
      name: owner.name,
      workspaceName: workspaceRow.name,
      workspaceId,
      workspaceStatus: workspaceRow.status,
      planLabel,
      intervalLabel,
      unsubscribeUrl,
    });
    const result = await sendPlatformEmail({
      db,
      dedupeKey: `payment_bounced:${workspaceId}:${checkoutKey}:${owner.userId}`,
      emailType: "payment_bounced",
      to: owner.email,
      subject: email.subject,
      html: email.html,
      text: email.text,
      userId: owner.userId,
      workspaceId,
      category: "lifecycle",
    });
    if (result.status === "SENT") sent += 1;
  }
  return sent;
}

export async function processScheduledLifecycleEmails(
  db: Db,
  now = new Date(),
): Promise<{
  onboardingSent: number;
  onboardingBounceSent: number;
  paymentBounceSent: number;
  widgetNudgesSent: number;
  churnRecoverySent: number;
}> {
  let onboardingSent = 0;
  let onboardingBounceSent = 0;
  let paymentBounceSent = 0;
  let widgetNudgesSent = 0;
  let churnRecoverySent = 0;
  const nowMs = now.getTime();
  const recoveryWindowStartIso = new Date(nowMs - 14 * DAY_MS).toISOString();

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

  // 3) Onboarding bounce/recovery email: workspace still in setup after 2 hours.
  try {
    const bounceCutoffIso = new Date(nowMs - 2 * 60 * 60 * 1000).toISOString();
    const bounceCandidates = await db
      .select({
        workspaceId: workspaceTable.id,
        workspaceName: workspaceTable.name,
        ownerId: userTable.id,
        ownerName: userTable.name,
        ownerEmail: userTable.email,
      })
      .from(workspaceTable)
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
          eq(workspaceTable.status, "DEMO"),
          lte(workspaceTable.updatedAt, bounceCutoffIso),
          gte(workspaceTable.updatedAt, recoveryWindowStartIso),
        ),
      )
      .limit(100);

    if (bounceCandidates.length > 0) {
      const workspaceIds = [...new Set(bounceCandidates.map((row) => row.workspaceId))];
      const ownerIds = [...new Set(bounceCandidates.map((row) => row.ownerId))];
      const [subscriptions, onboardingRuns, liveOwners, sentLogs] = await Promise.all([
        db
          .select()
          .from(workspaceSubscription)
          .where(inArray(workspaceSubscription.workspaceId, workspaceIds)),
        db
          .select({ workspaceId: workflowRun.workspaceId })
          .from(workflowRun)
          .where(
            and(
              inArray(workflowRun.workspaceId, workspaceIds),
              eq(workflowRun.name, "onboarding.crawl"),
            ),
          ),
        db
          .select({ userId: workspaceMember.userId })
          .from(workspaceMember)
          .innerJoin(workspaceTable, eq(workspaceMember.workspaceId, workspaceTable.id))
          .where(and(inArray(workspaceMember.userId, ownerIds), eq(workspaceTable.status, "LIVE"))),
        db
          .select({ dedupeKey: emailDeliveryLog.dedupeKey })
          .from(emailDeliveryLog)
          .where(
            and(
              inArray(emailDeliveryLog.userId, ownerIds),
              eq(emailDeliveryLog.emailType, "onboarding_bounced"),
              eq(emailDeliveryLog.status, "SENT"),
            ),
          ),
      ]);

      const subscriptionByWorkspace = new Map(
        subscriptions.map((subscription) => [subscription.workspaceId, subscription]),
      );
      const runWorkspaces = new Set(onboardingRuns.map((row) => row.workspaceId));
      const liveOwnerSet = new Set(liveOwners.map((row) => row.userId));
      const sentKeys = new Set(sentLogs.map((row) => row.dedupeKey));

      for (const candidate of bounceCandidates) {
        if (liveOwnerSet.has(candidate.ownerId)) continue;
        const subscription = subscriptionByWorkspace.get(candidate.workspaceId);
        const planActive =
          isSelfHostedMode() ||
          (subscription ? effectiveWorkspacePlan(subscription) !== "NONE" : false);
        if (
          subscription &&
          !planActive &&
          (subscription.checkoutIntentId ||
            subscription.checkoutSessionId ||
            subscription.checkoutUrl)
        ) {
          continue;
        }
        const dedupeKey = `onboarding_bounced:${candidate.workspaceId}:${candidate.ownerId}`;
        if (sentKeys.has(dedupeKey)) continue;
        const result = await sendOnboardingBounceEmail(db, {
          workspaceId: candidate.workspaceId,
          workspaceName: candidate.workspaceName,
          hasOnboardingRun: runWorkspaces.has(candidate.workspaceId),
          planActive,
          recipient: {
            userId: candidate.ownerId,
            email: candidate.ownerEmail,
            name: candidate.ownerName,
          },
        });
        if (result.status === "SENT") onboardingBounceSent += 1;
      }
    }
  } catch (error) {
    logError("email.scheduled.onboarding_bounce_failed", {
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }

  // 4) Payment bounce email: checkout started but not completed after 1 hour.
  try {
    const paymentCutoffIso = new Date(nowMs - 60 * 60 * 1000).toISOString();
    const pendingCheckouts = await db
      .select({ workspaceId: workspaceSubscription.workspaceId })
      .from(workspaceSubscription)
      .where(
        and(
          or(
            isNotNull(workspaceSubscription.checkoutIntentId),
            isNotNull(workspaceSubscription.checkoutSessionId),
            isNotNull(workspaceSubscription.checkoutUrl),
          )!,
          lte(workspaceSubscription.updatedAt, paymentCutoffIso),
          gte(workspaceSubscription.updatedAt, recoveryWindowStartIso),
        ),
      )
      .limit(100);

    for (const row of pendingCheckouts) {
      paymentBounceSent += await sendPaymentBounceForWorkspace(db, row.workspaceId);
    }
  } catch (error) {
    logError("email.scheduled.payment_bounce_failed", {
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }

  // 5) Churn recovery fallback: ended subscriptions without a billing email after the last event.
  try {
    const churnCutoffIso = new Date(nowMs - 5 * 60 * 1000).toISOString();
    const churnRows = await db
      .select({ subscription: workspaceSubscription })
      .from(workspaceSubscription)
      .where(
        and(
          inArray(workspaceSubscription.status, ["CANCELLED", "EXPIRED", "FAILED"]),
          lte(workspaceSubscription.updatedAt, churnCutoffIso),
          gte(workspaceSubscription.updatedAt, recoveryWindowStartIso),
        ),
      )
      .limit(100);
    const endedRows = churnRows.filter(
      (row) => !isSelfHostedMode() && effectiveWorkspacePlan(row.subscription) === "NONE",
    );
    if (endedRows.length > 0) {
      const workspaceIds = endedRows.map((row) => row.subscription.workspaceId);
      const existingLogs = await db
        .select({
          workspaceId: emailDeliveryLog.workspaceId,
          createdAt: emailDeliveryLog.createdAt,
        })
        .from(emailDeliveryLog)
        .where(
          and(
            inArray(emailDeliveryLog.workspaceId, workspaceIds),
            inArray(emailDeliveryLog.emailType, [
              "billing.subscription-cancelled",
              "billing.refund-processed",
            ]),
            eq(emailDeliveryLog.status, "SENT"),
          ),
        );
      const logsByWorkspace = new Map<string, string[]>();
      for (const log of existingLogs) {
        if (!log.workspaceId) continue;
        const list = logsByWorkspace.get(log.workspaceId) ?? [];
        list.push(log.createdAt);
        logsByWorkspace.set(log.workspaceId, list);
      }

      for (const row of endedRows) {
        const subscription = row.subscription;
        const lastEventIso = subscription.lastEventAt ?? subscription.updatedAt;
        const logs = logsByWorkspace.get(subscription.workspaceId) ?? [];
        if (logs.some((createdAt) => createdAt >= lastEventIso)) continue;
        if (!subscription.lastEventAt && !subscription.dodoSubscriptionId) continue;
        const planLabel =
          subscription.plan && subscription.plan !== "NONE"
            ? formatPlanLabel(subscription.plan as WorkspacePlan)
            : "Cogni";
        const intervalLabel =
          subscription.interval === "ANNUAL"
            ? "Yearly"
            : subscription.interval === "MONTHLY"
              ? "Monthly"
              : null;
        churnRecoverySent += await sendBillingLifecycleEmail(db, {
          kind: "subscription-cancelled",
          dedupeKey: `churn_recovery:${subscription.workspaceId}:${lastEventIso}`,
          workspaceId: subscription.workspaceId,
          planLabel,
          intervalLabel,
          periodEnd: subscription.currentPeriodEnd,
        });
      }
    }
  } catch (error) {
    logError("email.scheduled.churn_recovery_failed", {
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }

  return {
    onboardingSent,
    onboardingBounceSent,
    paymentBounceSent,
    widgetNudgesSent,
    churnRecoverySent,
  };
}
