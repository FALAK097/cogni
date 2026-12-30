import { buildAppUrl, escapeEmailHtml, renderBrandedEmail } from "@/lib/email/layout";

export type AuthEmailType = "email-verification" | "forget-password" | "sign-in" | "change-email";

const OTP_EXPIRY_MINUTES = 10;

const AUTH_SUBJECTS: Record<AuthEmailType, string> = {
  "email-verification": "Verify your Cogni email",
  "forget-password": "Reset your Cogni password",
  "sign-in": "Your Cogni sign-in code",
  "change-email": "Confirm your new Cogni email",
};

const AUTH_HEADLINES: Record<AuthEmailType, string> = {
  "email-verification": "Verify your email",
  "forget-password": "Reset your password",
  "sign-in": "Sign in to Cogni",
  "change-email": "Confirm your new email",
};

const AUTH_INTROS: Record<AuthEmailType, string> = {
  "email-verification": "Enter this code to finish creating your Cogni account.",
  "forget-password": "Enter this code to set a new password for your Cogni account.",
  "sign-in": "Enter this code to sign in to your Cogni account.",
  "change-email": "Enter this code to confirm your new email address.",
};

function p(text: string): string {
  return `<p style="margin:0 0 12px;">${text}</p>`;
}

export function renderAuthOtpEmail(type: AuthEmailType, otp: string) {
  const subject = AUTH_SUBJECTS[type];
  const safeOtp = escapeEmailHtml(otp);
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: `Your Cogni code is ${otp}.`,
    headline: AUTH_HEADLINES[type],
    bodyHtml: p(escapeEmailHtml(AUTH_INTROS[type])),
    bodyText: AUTH_INTROS[type],
    calloutHtml: `<div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:30px;line-height:1.2;font-weight:600;letter-spacing:8px;color:#121a36;">${safeOtp}</div>`,
    calloutText: `Code: ${otp}`,
    secondaryNote: `Expires in ${OTP_EXPIRY_MINUTES} minutes. If you didn't request this, you can ignore this email.`,
    category: "transactional",
  });
  return { subject, html, text };
}

export function renderWelcomeEmail(input: { name: string }) {
  const safeName = escapeEmailHtml(input.name.trim() || "there");
  const subject = "Welcome to Cogni";
  const onboardingUrl = buildAppUrl("/onboarding?new=1");
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: "Turn your website into Spark in under a minute.",
    headline: "Welcome to Cogni",
    bodyHtml:
      p(`Hi ${safeName},`) +
      p(
        "Your account is ready. Paste your website URL and Cogni will crawl your site, build Spark, and draft starter answers for you to review.",
      ),
    bodyText: `Hi ${input.name || "there"},\n\nYour account is ready. Paste your website URL and Cogni will crawl your site, build Spark, and draft starter answers for you to review.`,
    cta: { label: "Set up your workspace", url: onboardingUrl },
    category: "transactional",
  });
  return { subject, html, text };
}

export function renderWorkspaceInviteEmail(input: {
  inviterName: string;
  workspaceName: string;
  role: string;
  inviteUrl: string;
  expiresAt: string;
}) {
  const roleLabel = input.role === "OWNER" ? "an owner" : "a member";
  const safeWorkspace = escapeEmailHtml(input.workspaceName);
  const safeInviter = escapeEmailHtml(input.inviterName);
  const expiryDate = new Date(input.expiresAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const subject = `You're invited to ${input.workspaceName}`;
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: `${input.inviterName} invited you to ${input.workspaceName}.`,
    headline: `Join ${input.workspaceName}`,
    bodyHtml: p(
      `<strong>${safeInviter}</strong> invited you to join <strong>${safeWorkspace}</strong> as ${roleLabel} on Cogni.`,
    ),
    bodyText: `${input.inviterName} invited you to join ${input.workspaceName} as ${roleLabel} on Cogni.`,
    cta: { label: "Accept invitation", url: input.inviteUrl },
    secondaryNote: `Expires ${expiryDate}. If you weren't expecting this, ignore this email.`,
    category: "transactional",
  });
  return { subject, html, text };
}

export function renderInviteAcceptedEmail(input: {
  memberName: string;
  memberEmail: string;
  workspaceName: string;
}) {
  const subject = `${input.memberName} joined ${input.workspaceName}`;
  const settingsUrl = buildAppUrl("/settings?tab=members");
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: `${input.memberName} accepted your invitation.`,
    headline: "New teammate",
    bodyHtml: p(
      `<strong>${escapeEmailHtml(input.memberName)}</strong> (${escapeEmailHtml(
        input.memberEmail,
      )}) joined <strong>${escapeEmailHtml(input.workspaceName)}</strong>.`,
    ),
    bodyText: `${input.memberName} (${input.memberEmail}) joined ${input.workspaceName}.`,
    cta: { label: "View team", url: settingsUrl },
    category: "transactional",
  });
  return { subject, html, text };
}

export function renderPasswordChangedEmail(input: { name: string }) {
  const subject = "Your Cogni password was changed";
  const signInUrl = buildAppUrl("/sign-in");
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: "Security update for your Cogni account.",
    headline: "Password updated",
    bodyHtml: p(
      `Hi ${escapeEmailHtml(
        input.name.trim() || "there",
      )}, the password for your Cogni account was changed.`,
    ),
    bodyText: `Hi ${input.name.trim() || "there"}, the password for your Cogni account was changed.`,
    cta: { label: "Sign in to Cogni", url: signInUrl },
    secondaryNote: "If you didn't make this change, reply to this email right away.",
    category: "transactional",
  });
  return { subject, html, text };
}

export function renderOnboardingEmail1(input: {
  name: string;
  hasWorkspaceSite: boolean;
  unsubscribeUrl: string;
}) {
  const safeName = escapeEmailHtml(input.name.trim() || "there");
  const subject = input.hasWorkspaceSite
    ? "Fine-tune what Spark knows"
    : "Turn your website into Spark";
  const targetUrl = input.hasWorkspaceSite
    ? buildAppUrl("/knowledge")
    : buildAppUrl("/onboarding?new=1");
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: input.hasWorkspaceSite
      ? "Add exact Q&As for pricing, service areas, and emergency guidance."
      : "Paste your website URL and Cogni builds Spark for you.",
    headline: input.hasWorkspaceSite
      ? "Fine-tune what Spark knows"
      : "Turn your website into Spark",
    bodyHtml:
      p(`Hi ${safeName},`) +
      p(
        input.hasWorkspaceSite
          ? "Add exact Q&A pairs for pricing, service areas, and emergency guidance to keep every reply accurate."
          : "Paste your website URL and Cogni will crawl your pages, build Spark, and draft starter answers for review.",
      ),
    bodyText: `Hi ${input.name || "there"},\n\n${
      input.hasWorkspaceSite
        ? "Add exact Q&A pairs for pricing, service areas, and emergency guidance to keep every reply accurate."
        : "Paste your website URL and Cogni will crawl your pages, build Spark, and draft starter answers for review."
    }`,
    cta: {
      label: input.hasWorkspaceSite ? "Open Knowledge Base" : "Start setup",
      url: targetUrl,
    },
    unsubscribeUrl: input.unsubscribeUrl,
    category: "lifecycle",
  });
  return { subject, html, text };
}

export function renderOnboardingEmail2(input: { name: string; unsubscribeUrl: string }) {
  const safeName = escapeEmailHtml(input.name.trim() || "there");
  const subject = "Put Spark on your site";
  const agentUrl = buildAppUrl("/agent");
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: "Authorize your domain, publish Spark, and set up human handoff.",
    headline: "Put Spark on your site",
    bodyHtml:
      p(`Hi ${safeName},`) +
      p(
        "Authorize your domain and publish Spark from Spark Studio. Add escalation keywords so visitors can reach your team when they ask for a human.",
      ),
    bodyText: `Hi ${input.name || "there"},\n\nAuthorize your domain and publish Spark from Spark Studio. Add escalation keywords so visitors can reach your team when they ask for a human.`,
    cta: { label: "Open Spark Studio", url: agentUrl },
    unsubscribeUrl: input.unsubscribeUrl,
    category: "lifecycle",
  });
  return { subject, html, text };
}

export function renderOnboardingEmail3(input: { name: string; unsubscribeUrl: string }) {
  const safeName = escapeEmailHtml(input.name.trim() || "there");
  const subject = "Connect your tools and close knowledge gaps";
  const integrationsUrl = buildAppUrl("/integrations");
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: "Connect Slack, Gmail, Calendar, HubSpot, and more.",
    headline: "Connect your tools",
    bodyHtml:
      p(`Hi ${safeName},`) +
      p(
        "Connect Slack, Gmail, Google Calendar, HubSpot, and other tools from Integrations. Use Insights to turn unanswered questions into saved answers.",
      ),
    bodyText: `Hi ${input.name || "there"},\n\nConnect Slack, Gmail, Google Calendar, HubSpot, and other tools from Integrations. Use Insights to turn unanswered questions into saved answers.`,
    cta: { label: "Open Integrations", url: integrationsUrl },
    unsubscribeUrl: input.unsubscribeUrl,
    category: "lifecycle",
  });
  return { subject, html, text };
}

export function renderWidgetInactive3dEmail(input: {
  name: string;
  workspaceName: string;
  unsubscribeUrl: string;
}) {
  const subject = `Your ${input.workspaceName} widget hasn't had its first conversation`;
  const agentUrl = buildAppUrl("/agent");
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: "A quick check to get Spark live on your website.",
    headline: "Ready for your first conversation?",
    bodyHtml:
      p(`Hi ${escapeEmailHtml(input.name.trim() || "there")},`) +
      p(
        `Spark for <strong>${escapeEmailHtml(
          input.workspaceName,
        )}</strong> hasn't received a visitor message yet. Authorize your domain, publish Spark, and paste the embed snippet on your site.`,
      ),
    bodyText: `Hi ${input.name || "there"},\n\nSpark for ${input.workspaceName} hasn't received a visitor message yet. Authorize your domain, publish Spark, and paste the embed snippet on your site.`,
    cta: { label: "Open Spark Studio", url: agentUrl },
    unsubscribeUrl: input.unsubscribeUrl,
    category: "lifecycle",
  });
  return { subject, html, text };
}

export function renderWidgetInactive7dEmail(input: {
  name: string;
  workspaceName: string;
  unsubscribeUrl: string;
}) {
  const subject = `Need a hand getting ${input.workspaceName} live?`;
  const agentUrl = buildAppUrl("/agent");
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: "Reply with your website URL and we'll check your embed.",
    headline: "Still need help going live?",
    bodyHtml:
      p(`Hi ${escapeEmailHtml(input.name.trim() || "there")},`) +
      p(
        `It's been a week since you set up <strong>${escapeEmailHtml(
          input.workspaceName,
        )}</strong>. Reply to this email with your website URL and we'll check your embed snippet and domain settings.`,
      ),
    bodyText: `Hi ${input.name || "there"},\n\nIt's been a week since you set up ${input.workspaceName}. Reply with your website URL and we'll check your embed snippet and domain settings.`,
    cta: { label: "Check widget setup", url: agentUrl },
    unsubscribeUrl: input.unsubscribeUrl,
    category: "lifecycle",
  });
  return { subject, html, text };
}

export function renderOnboardingCompleteEmail(input: {
  workspaceName: string;
  workspaceId: string;
  pagesCrawled: number;
  chunksIndexed: number;
  qaPairsCreated: number;
}) {
  const subject = `Spark is ready for ${input.workspaceName}`;
  const resumeUrl = buildAppUrl(`/onboarding?resume=${encodeURIComponent(input.workspaceId)}`);
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: `Review Spark for ${input.workspaceName}.`,
    headline: "Spark is ready",
    bodyHtml: p(
      `Cogni crawled ${input.pagesCrawled} ${input.pagesCrawled === 1 ? "page" : "pages"}, indexed ${input.chunksIndexed} ${
        input.chunksIndexed === 1 ? "chunk" : "chunks"
      }, and drafted ${input.qaPairsCreated} starter ${input.qaPairsCreated === 1 ? "Q&A" : "Q&As"} for <strong>${escapeEmailHtml(
        input.workspaceName,
      )}</strong>.`,
    ),
    bodyText: `Cogni crawled ${input.pagesCrawled} ${input.pagesCrawled === 1 ? "page" : "pages"}, indexed ${input.chunksIndexed} ${
      input.chunksIndexed === 1 ? "chunk" : "chunks"
    }, and drafted ${input.qaPairsCreated} starter ${input.qaPairsCreated === 1 ? "Q&A" : "Q&As"} for ${input.workspaceName}.`,
    cta: { label: "Review Spark", url: resumeUrl },
    category: "transactional",
  });
  return { subject, html, text };
}

export function renderOnboardingBounceEmail(input: {
  name: string;
  workspaceName: string;
  workspaceId: string;
  hasOnboardingRun: boolean;
  planActive: boolean;
  unsubscribeUrl: string;
}) {
  const safeName = escapeEmailHtml(input.name.trim() || "there");
  const safeWorkspace = escapeEmailHtml(input.workspaceName);
  const resumeUrl = buildAppUrl(
    input.hasOnboardingRun
      ? `/onboarding?resume=${encodeURIComponent(input.workspaceId)}${
          input.planActive ? "&step=publish" : ""
        }`
      : "/onboarding",
  );

  if (!input.hasOnboardingRun) {
    const subject = "Set up your Cogni workspace";
    const { html, text } = renderBrandedEmail({
      subject,
      preheader: "Add your website and Cogni builds Spark for you.",
      headline: "Your workspace is ready",
      bodyHtml:
        p(`Hi ${safeName},`) +
        p(
          `Add your website to <strong>${safeWorkspace}</strong> and Cogni will crawl your pages, build Spark, and draft starter answers for review.`,
        ),
      bodyText: `Hi ${input.name || "there"},\n\nAdd your website to ${input.workspaceName} and Cogni will crawl your pages, build Spark, and draft starter answers for review.`,
      cta: { label: "Set up your workspace", url: resumeUrl },
      unsubscribeUrl: input.unsubscribeUrl,
      category: "lifecycle",
    });
    return { subject, html, text };
  }

  if (input.planActive) {
    const subject = `Publish Spark for ${input.workspaceName}`;
    const { html, text } = renderBrandedEmail({
      subject,
      preheader: "Your workspace is active — publish Spark to go live.",
      headline: "One step left",
      bodyHtml:
        p(`Hi ${safeName},`) +
        p(
          `<strong>${safeWorkspace}</strong> is active and Spark is built. Publish Spark to get your embed snippet and go live on your site.`,
        ),
      bodyText: `Hi ${input.name || "there"},\n\n${input.workspaceName} is active and Spark is built. Publish Spark to get your embed snippet and go live.`,
      cta: { label: "Publish Spark", url: resumeUrl },
      unsubscribeUrl: input.unsubscribeUrl,
      category: "lifecycle",
    });
    return { subject, html, text };
  }

  const subject = "Your Spark workspace is ready to activate";
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: `Choose a plan to publish Spark for ${input.workspaceName}.`,
    headline: "Your Spark workspace is ready",
    bodyHtml:
      p(`Hi ${safeName},`) +
      p(
        `Cogni built Spark for <strong>${safeWorkspace}</strong>. Choose a plan to activate the workspace and publish Spark.`,
      ),
    bodyText: `Hi ${input.name || "there"},\n\nCogni built Spark for ${input.workspaceName}. Choose a plan to activate the workspace and publish Spark.`,
    cta: { label: "Continue setup", url: resumeUrl },
    unsubscribeUrl: input.unsubscribeUrl,
    category: "lifecycle",
  });
  return { subject, html, text };
}

export function renderPaymentBounceEmail(input: {
  name: string;
  workspaceName: string;
  workspaceId: string;
  workspaceStatus: string;
  planLabel?: string | null;
  intervalLabel?: string | null;
  unsubscribeUrl: string;
}) {
  const safeName = escapeEmailHtml(input.name.trim() || "there");
  const safeWorkspace = escapeEmailHtml(input.workspaceName);
  const isDemo = input.workspaceStatus === "DEMO";
  const planText = input.planLabel
    ? `${input.planLabel}${input.intervalLabel ? ` (${input.intervalLabel})` : ""}`
    : null;
  const subject = `Finish activating ${input.workspaceName}`;
  const targetUrl = isDemo
    ? buildAppUrl(`/onboarding?resume=${encodeURIComponent(input.workspaceId)}&step=activate`)
    : buildAppUrl("/billing");
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: "Your checkout wasn't completed and you haven't been charged.",
    headline: "Your workspace is still paused",
    bodyHtml:
      p(`Hi ${safeName},`) +
      p(
        `Your${planText ? ` <strong>${escapeEmailHtml(planText)}</strong>` : ""} checkout for <strong>${safeWorkspace}</strong> wasn't completed, and you haven't been charged. Pick up where you left off to activate your workspace and publish Spark.`,
      ),
    bodyText: `Hi ${input.name || "there"},\n\nYour${planText ? ` ${planText}` : ""} checkout for ${input.workspaceName} wasn't completed, and you haven't been charged. Pick up where you left off to activate your workspace and publish Spark.`,
    cta: { label: isDemo ? "Choose a plan" : "Activate workspace", url: targetUrl },
    unsubscribeUrl: input.unsubscribeUrl,
    category: "lifecycle",
  });
  return { subject, html, text };
}

export function renderFirstConversationEmail(input: {
  workspaceName: string;
  conversationUrl: string;
}) {
  const subject = `Your first live conversation in ${input.workspaceName}`;
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: "Spark just received its first visitor message.",
    headline: "Your first live conversation is in",
    bodyHtml: p(
      `Spark received the first live customer message in <strong>${escapeEmailHtml(
        input.workspaceName,
      )}</strong>. Open the shared inbox to review the thread or jump in.`,
    ),
    bodyText: `Spark received the first live customer message in ${input.workspaceName}. Open the shared inbox to review the thread or jump in.`,
    cta: { label: "Open inbox", url: input.conversationUrl },
    category: "transactional",
  });
  return { subject, html, text };
}

export function renderEscalationAlertEmail(input: {
  workspaceName: string;
  messagePreview: string;
}) {
  const subject = `Conversation escalated in ${input.workspaceName}`;
  const inboxUrl = buildAppUrl("/inbox");
  const preview = input.messagePreview.trim().slice(0, 280);
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: preview || "A visitor asked to speak with your team.",
    headline: "A visitor needs your team",
    bodyHtml: p(
      `Spark paused and escalated a conversation in <strong>${escapeEmailHtml(
        input.workspaceName,
      )}</strong>.`,
    ),
    bodyText: `Spark paused and escalated a conversation in ${input.workspaceName}.`,
    calloutHtml: `<p style="margin:0;font-size:15px;line-height:1.65;color:#121a36;">&ldquo;${escapeEmailHtml(
      preview || "Visitor requested human support.",
    )}&rdquo;</p>`,
    calloutText: `"${preview || "Visitor requested human support."}"`,
    cta: { label: "Take over in inbox", url: inboxUrl },
    category: "transactional",
  });
  return { subject, html, text };
}

export function renderLeadCapturedEmail(input: {
  workspaceName: string;
  leadName: string;
  leadEmail?: string | null;
  leadPhone?: string | null;
  urgency?: string | null;
}) {
  const subject = `New lead in ${input.workspaceName}`;
  const contactsUrl = buildAppUrl("/contacts");
  const details = [
    `Name: ${input.leadName}`,
    input.leadEmail ? `Email: ${input.leadEmail}` : null,
    input.leadPhone ? `Phone: ${input.leadPhone}` : null,
    input.urgency ? `Urgency: ${input.urgency}` : null,
  ].filter((line): line is string => Boolean(line));
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: `${input.leadName}${input.leadPhone ? ` · ${input.leadPhone}` : ""}`,
    headline: "New lead captured",
    bodyHtml: p(
      `Spark captured a new lead in <strong>${escapeEmailHtml(input.workspaceName)}</strong>:`,
    ),
    bodyText: `Spark captured a new lead in ${input.workspaceName}:`,
    calloutHtml: `<p style="margin:0;font-size:15px;line-height:1.8;color:#121a36;">${details
      .map((line) => escapeEmailHtml(line))
      .join("<br />")}</p>`,
    calloutText: details.join("\n"),
    cta: { label: "View lead", url: contactsUrl },
    category: "transactional",
  });
  return { subject, html, text };
}

export type BillingEmailKind =
  | "subscription-active"
  | "subscription-renewed"
  | "payment-failed"
  | "subscription-cancelled"
  | "refund-processed";

export function renderBillingEmail(
  kind: BillingEmailKind,
  input: {
    workspaceName: string;
    planLabel: string;
    intervalLabel?: string | null;
    periodEnd?: string | null;
  },
) {
  const billingUrl = buildAppUrl("/billing");
  const safeWorkspace = escapeEmailHtml(input.workspaceName);
  const planBase = input.planLabel || "Cogni";
  const planDisplay =
    planBase === "Cogni"
      ? "Cogni"
      : input.intervalLabel
        ? `${planBase} (${input.intervalLabel})`
        : planBase;
  const formattedEnd = input.periodEnd
    ? new Date(input.periodEnd).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  if (kind === "subscription-active") {
    const subject = `Your ${planDisplay} plan is active`;
    return {
      subject,
      ...renderBrandedEmail({
        subject,
        preheader: `${input.workspaceName} is now active on ${planDisplay}.`,
        headline: `${planDisplay} is active`,
        bodyHtml: p(
          `Thanks for subscribing. <strong>${safeWorkspace}</strong> is now active on <strong>${escapeEmailHtml(
            planDisplay,
          )}</strong>${formattedEnd ? `, with your next renewal on ${escapeEmailHtml(formattedEnd)}` : ""}.`,
        ),
        bodyText: `${input.workspaceName} is now active on ${planDisplay}${formattedEnd ? `, with your next renewal on ${formattedEnd}` : ""}.`,
        cta: { label: "Manage billing", url: billingUrl },
        category: "transactional",
      }),
    };
  }

  if (kind === "subscription-renewed") {
    const subject = `Your ${planDisplay} subscription renewed`;
    return {
      subject,
      ...renderBrandedEmail({
        subject,
        preheader: `Renewal confirmed for ${input.workspaceName}.`,
        headline: "Subscription renewed",
        bodyHtml: p(
          `Your <strong>${escapeEmailHtml(planDisplay)}</strong> plan for <strong>${safeWorkspace}</strong> renewed${formattedEnd ? `. Next billing date: ${escapeEmailHtml(formattedEnd)}.` : "."}`,
        ),
        bodyText: `Your ${planDisplay} plan for ${input.workspaceName} renewed${formattedEnd ? `. Next billing date: ${formattedEnd}.` : "."}`,
        cta: { label: "Manage billing", url: billingUrl },
        category: "transactional",
      }),
    };
  }

  if (kind === "payment-failed") {
    const subject = `Payment failed for ${input.workspaceName}`;
    return {
      subject,
      ...renderBrandedEmail({
        subject,
        preheader: "Update your payment method to keep your workspace active.",
        headline: "Payment could not be processed",
        bodyHtml: p(
          `We couldn't renew <strong>${escapeEmailHtml(planDisplay)}</strong> for <strong>${safeWorkspace}</strong>. You have a 7-day grace period to update your payment method.`,
        ),
        bodyText: `We couldn't renew ${planDisplay} for ${input.workspaceName}. You have a 7-day grace period to update your payment method.`,
        cta: { label: "Update payment method", url: billingUrl },
        category: "transactional",
      }),
    };
  }

  if (kind === "refund-processed") {
    const subject = `Refund processed for ${input.workspaceName}`;
    return {
      subject,
      ...renderBrandedEmail({
        subject,
        preheader: "Your refund has been issued.",
        headline: "Refund processed",
        bodyHtml: p(
          `Your refund for <strong>${safeWorkspace}</strong> has been issued to your original payment method. Banks typically post funds within 5–10 business days.`,
        ),
        bodyText: `Your refund for ${input.workspaceName} has been issued to your original payment method. Banks typically post funds within 5–10 business days.`,
        cta: { label: "Open billing", url: billingUrl },
        category: "transactional",
      }),
    };
  }

  const subject = `Your ${input.workspaceName} subscription ended`;
  return {
    subject,
    ...renderBrandedEmail({
      subject,
      preheader: "Reactivate your workspace anytime.",
      headline: "Your subscription ended",
      bodyHtml: p(
        `The <strong>${escapeEmailHtml(planDisplay)}</strong> subscription for <strong>${safeWorkspace}</strong> is cancelled${formattedEnd ? ` (access ends ${escapeEmailHtml(formattedEnd)})` : ""}. Your workspace is saved and can be reactivated anytime.`,
      ),
      bodyText: `The ${planDisplay} subscription for ${input.workspaceName} is cancelled${formattedEnd ? ` (access ends ${formattedEnd})` : ""}. Your workspace is saved and can be reactivated anytime.`,
      cta: { label: "Reactivate workspace", url: billingUrl },
      category: "transactional",
    }),
  };
}
