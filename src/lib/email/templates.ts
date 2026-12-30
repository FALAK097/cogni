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
  "email-verification": "Verify your email address",
  "forget-password": "Reset your password",
  "sign-in": "Sign in to Cogni",
  "change-email": "Confirm your new email",
};

const AUTH_INTROS: Record<AuthEmailType, string> = {
  "email-verification":
    "Enter this code to verify your email and finish creating your Cogni account.",
  "forget-password": "Enter this code to choose a new password for your Cogni account.",
  "sign-in": "Enter this code to sign in to your Cogni account.",
  "change-email": "Enter this code to confirm your new email address for Cogni.",
};

function p(text: string): string {
  return `<p style="margin:0 0 12px;">${text}</p>`;
}

function listHtml(items: string[]): string {
  return `<ul style="margin:0;padding-left:20px;color:#121a36;font-size:14px;line-height:1.7;">${items
    .map((item) => `<li style="margin:0 0 6px;">${item}</li>`)
    .join("")}</ul>`;
}

export function renderAuthOtpEmail(type: AuthEmailType, otp: string) {
  const subject = AUTH_SUBJECTS[type];
  const safeOtp = escapeEmailHtml(otp);
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: `Your Cogni code is ${otp}. It expires in ${OTP_EXPIRY_MINUTES} minutes.`,
    headline: AUTH_HEADLINES[type],
    bodyHtml: p(escapeEmailHtml(AUTH_INTROS[type])),
    bodyText: AUTH_INTROS[type],
    calloutHtml: `<div style="text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:32px;line-height:1.2;font-weight:600;letter-spacing:10px;color:#121a36;padding-left:10px;">${safeOtp}</div>`,
    calloutText: `    ${otp}`,
    secondaryNote: `This code expires in ${OTP_EXPIRY_MINUTES} minutes. Never share it with anyone. If you didn't request it, you can safely ignore this email.`,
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
    preheader: "Turn your website into Spark, your AI support desk, in under a minute.",
    headline: `Welcome to Cogni, ${safeName}`,
    bodyHtml:
      p("You're all set to build your AI support desk powered by Spark.") +
      p("Here's how to launch in under a minute:"),
    bodyText:
      "You're all set to build your AI support desk powered by Spark.\n\nHere's how to launch in under a minute:",
    calloutHtml: listHtml([
      "<strong>Paste your website URL</strong> — Cogni extracts your services, hours, and brand.",
      "<strong>Review Spark &amp; starter Q&amp;As</strong> — edit answers, tone, and escalation rules.",
      "<strong>Embed one script tag</strong> — go live on your site with human handoff built in.",
    ]),
    calloutText: [
      "1. Paste your website URL — Cogni extracts your services, hours, and brand.",
      "2. Review Spark & starter Q&As — edit answers, tone, and escalation rules.",
      "3. Embed one script tag — go live on your site with human handoff built in.",
    ].join("\n"),
    cta: { label: "Set up your workspace", url: onboardingUrl },
    secondaryNote:
      "Prefer to self-host? Cogni is MIT open source — grab the guide at " +
      buildAppUrl("/guides/self-hosting-cogni") +
      ".",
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
  const roleLabel = input.role === "OWNER" ? "an Owner" : "a Member";
  const safeWorkspace = escapeEmailHtml(input.workspaceName);
  const safeInviter = escapeEmailHtml(input.inviterName);
  const expiryDate = new Date(input.expiresAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const subject = `You're invited to join ${input.workspaceName} on Cogni`;
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: `${input.inviterName} invited you to ${input.workspaceName} on Cogni.`,
    headline: `Join ${input.workspaceName}`,
    bodyHtml: p(
      `<strong>${safeInviter}</strong> invited you to join <strong>${safeWorkspace}</strong> as ${roleLabel} on Cogni.`,
    ),
    bodyText: `${input.inviterName} invited you to join ${input.workspaceName} as ${roleLabel} on Cogni.`,
    cta: { label: "Accept invitation", url: input.inviteUrl },
    secondaryNote: `This invitation expires on ${expiryDate}. If you weren't expecting it, you can safely ignore this email.`,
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
    preheader: `${input.memberName} accepted your workspace invite.`,
    headline: "New teammate joined",
    bodyHtml: p(
      `<strong>${escapeEmailHtml(input.memberName)}</strong> (${escapeEmailHtml(
        input.memberEmail,
      )}) accepted your invitation and joined <strong>${escapeEmailHtml(
        input.workspaceName,
      )}</strong>.`,
    ),
    bodyText: `${input.memberName} (${input.memberEmail}) accepted your invitation and joined ${input.workspaceName}.`,
    cta: { label: "Manage team", url: settingsUrl },
    category: "transactional",
  });
  return { subject, html, text };
}

export function renderPasswordChangedEmail(input: { name: string }) {
  const subject = "Your Cogni password was changed";
  const signInUrl = buildAppUrl("/sign-in");
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: "Security confirmation for your Cogni account.",
    headline: "Password updated",
    bodyHtml: p(
      `Hi ${escapeEmailHtml(
        input.name.trim() || "there",
      )}, the password for your Cogni account was just updated.`,
    ),
    bodyText: `Hi ${
      input.name.trim() || "there"
    }, the password for your Cogni account was just updated.`,
    cta: { label: "Sign in to Cogni", url: signInUrl },
    secondaryNote:
      "If you didn't make this change, reply to this email or contact hello@morrowoodstudio.dev right away.",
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
    ? "Review Spark's knowledge base before going live"
    : "Train Spark on your website in 60 seconds";
  const targetUrl = input.hasWorkspaceSite
    ? buildAppUrl("/knowledge")
    : buildAppUrl("/onboarding?new=1");
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: "Crawl your site, add exact Q&As, and keep Spark grounded.",
    headline: input.hasWorkspaceSite
      ? "Fine-tune what Spark knows"
      : "Turn your website into Spark",
    bodyHtml:
      p(`Hi ${safeName},`) +
      p(
        input.hasWorkspaceSite
          ? "Your workspace is off to a great start. Adding exact Q&A pairs for pricing rules, service areas, and emergency guidance keeps every reply reliable."
          : "Paste your public website URL and Cogni will crawl your pages, pull your services and hours, and draft Spark plus starter answers for review.",
      ),
    bodyText: input.hasWorkspaceSite
      ? `Hi ${input.name || "there"},\n\nAdd exact Q&A pairs for pricing rules, service areas, and emergency guidance to keep Spark reliable.`
      : `Hi ${input.name || "there"},\n\nPaste your public website URL and Cogni will crawl your pages, pull your services and hours, and draft Spark plus starter answers for review.`,
    cta: {
      label: input.hasWorkspaceSite ? "Open Knowledge Base" : "Start website crawl",
      url: targetUrl,
    },
    unsubscribeUrl: input.unsubscribeUrl,
    category: "lifecycle",
  });
  return { subject, html, text };
}

export function renderOnboardingEmail2(input: { name: string; unsubscribeUrl: string }) {
  const safeName = escapeEmailHtml(input.name.trim() || "there");
  const subject = "Embed Spark and set up human handoff";
  const agentUrl = buildAppUrl("/agent");
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: "Authorize your domain, publish your widget, and invite your team.",
    headline: "Put Spark on your site",
    bodyHtml:
      p(`Hi ${safeName},`) +
      p("Spark works best when visitors can reach it on your site and your team can step in fast."),
    bodyText: `Hi ${input.name || "there"},\n\nSpark works best when visitors can reach it on your site and your team can step in fast.`,
    calloutHtml: listHtml([
      "<strong>Authorize your domain</strong> in Widget settings.",
      "<strong>Publish your draft</strong> so visitors see your latest settings.",
      "<strong>Set escalation keywords</strong> like &ldquo;human&rdquo; or &ldquo;emergency&rdquo; to hand threads into your shared inbox.",
    ]),
    calloutText: [
      "1. Authorize your domain in Widget settings.",
      "2. Publish your draft so visitors see your latest settings.",
      '3. Set escalation keywords like "human" or "emergency" to hand threads into your shared inbox.',
    ].join("\n"),
    cta: { label: "Configure your widget", url: agentUrl },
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
    preheader: "Link Slack, Gmail, Calendar, HubSpot and track unanswered questions.",
    headline: "Automate follow-ups across your tools",
    bodyHtml:
      p(`Hi ${safeName},`) +
      p(
        "Connect apps like Slack, Gmail, Google Calendar, HubSpot, and WhatsApp in Integrations, and check Insights each week to turn unanswered questions into saved answers.",
      ),
    bodyText: `Hi ${input.name || "there"},\n\nConnect apps like Slack, Gmail, Google Calendar, HubSpot, and WhatsApp in Integrations, and check Insights each week to turn unanswered questions into saved answers.`,
    cta: { label: "Explore integrations", url: integrationsUrl },
    secondaryNote:
      "Have a question or want help tuning Spark? Just reply to this email — we read every message.",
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
  const subject = `Your ${input.workspaceName} widget hasn't had its first conversation yet`;
  const agentUrl = buildAppUrl("/agent");
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: "A 3-step check to get Spark live on your website.",
    headline: "Ready for your first conversation?",
    bodyHtml:
      p(`Hi ${escapeEmailHtml(input.name.trim() || "there")},`) +
      p(
        `We noticed your widget for <strong>${escapeEmailHtml(
          input.workspaceName,
        )}</strong> was created 3 days ago, and no visitor conversations have come in yet.`,
      ) +
      p("Run through this quick checklist to go live:"),
    bodyText: `Hi ${input.name || "there"},\n\nYour widget for ${input.workspaceName} was created 3 days ago and hasn't received its first conversation yet.`,
    calloutHtml: listHtml([
      "<strong>Authorize your domain</strong> (exact hostname or wildcard).",
      "<strong>Click Publish</strong> in Widget settings so your draft is live.",
      "<strong>Paste the script tag</strong> before your site's closing &lt;/body&gt; tag and send a test message.",
    ]),
    calloutText: [
      "1. Authorize your domain (exact hostname or wildcard).",
      "2. Click Publish in Widget settings so your draft is live.",
      "3. Paste the script tag before your site's closing </body> tag and send a test message.",
    ].join("\n"),
    cta: { label: "Open Widget & embed snippet", url: agentUrl },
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
  const guideUrl = buildAppUrl("/guides/ai-chatbot-for-local-business");
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: "It's been 7 days — reply if you'd like us to check your embed snippet.",
    headline: "Still need help going live?",
    bodyHtml:
      p(`Hi ${escapeEmailHtml(input.name.trim() || "there")},`) +
      p(
        `It's been a week since you created your widget for <strong>${escapeEmailHtml(
          input.workspaceName,
        )}</strong>, and we still haven't seen a live conversation.`,
      ) +
      p(
        `Reply directly to this email with your website URL and we'll check your embed snippet and authorized domain settings. You can also read our <a href="${escapeEmailHtml(
          guideUrl,
        )}" style="color:#2f4bff;text-decoration:underline;">launch guide</a>.`,
      ),
    bodyText: `Hi ${input.name || "there"},\n\nIt's been a week since you created your widget for ${input.workspaceName}, and no live conversation has arrived yet.\n\nReply directly with your website URL and we'll help check your embed snippet.\n\nLaunch guide: ${guideUrl}`,
    cta: { label: "Check widget setup", url: agentUrl },
    unsubscribeUrl: input.unsubscribeUrl,
    category: "lifecycle",
  });
  return { subject, html, text };
}

export function renderOnboardingCompleteEmail(input: {
  workspaceName: string;
  pagesCrawled: number;
  chunksIndexed: number;
  qaPairsCreated: number;
}) {
  const subject = `Spark is ready for ${input.workspaceName}`;
  const agentUrl = buildAppUrl("/agent");
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: `Crawled ${input.pagesCrawled} pages and created ${input.qaPairsCreated} starter Q&As.`,
    headline: "Your workspace is built",
    bodyHtml: p(
      `Cogni finished scanning your site and configuring Spark for <strong>${escapeEmailHtml(
        input.workspaceName,
      )}</strong>.`,
    ),
    bodyText: `Cogni finished scanning your site and configuring Spark for ${input.workspaceName}.`,
    calloutHtml: `<p style="margin:0;font-size:14px;line-height:1.8;color:#121a36;">
      <strong>${input.pagesCrawled}</strong> pages crawled<br />
      <strong>${input.chunksIndexed}</strong> knowledge chunks indexed<br />
      <strong>${input.qaPairsCreated}</strong> starter Q&amp;A pairs drafted
    </p>`,
    calloutText: `${input.pagesCrawled} pages crawled\n${input.chunksIndexed} knowledge chunks indexed\n${input.qaPairsCreated} starter Q&A pairs drafted`,
    cta: { label: "Review & publish Spark", url: agentUrl },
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
    const subject = "Turn your website into Spark";
    const { html, text } = renderBrandedEmail({
      subject,
      preheader: "Your Cogni account is ready — add your website to build Spark.",
      headline: "Your workspace is waiting",
      bodyHtml:
        p(`Hi ${safeName},`) +
        p(
          `You created your Cogni account, but <strong>${safeWorkspace}</strong> hasn't been set up yet. Paste your website URL and Cogni will crawl your pages, draft starter answers, and build Spark for review.`,
        ),
      bodyText: `Hi ${input.name || "there"},\n\nYou created your Cogni account, but ${input.workspaceName} hasn't been set up yet. Paste your website URL and Cogni will crawl your pages, draft starter answers, and build Spark for review.`,
      cta: { label: "Set up your workspace", url: resumeUrl },
      unsubscribeUrl: input.unsubscribeUrl,
      category: "lifecycle",
    });
    return { subject, html, text };
  }

  if (input.planActive) {
    const subject = `One step left: publish Spark for ${input.workspaceName}`;
    const { html, text } = renderBrandedEmail({
      subject,
      preheader: "Your workspace is active — publish Spark to get the embed snippet.",
      headline: "Spark is ready to publish",
      bodyHtml:
        p(`Hi ${safeName},`) +
        p(
          `<strong>${safeWorkspace}</strong> is active and Spark is built, but it hasn't been published yet. Publish Spark to generate your embed snippet and go live on your site.`,
        ),
      bodyText: `Hi ${input.name || "there"},\n\n${input.workspaceName} is active and Spark is built, but it hasn't been published yet. Publish Spark to generate your embed snippet and go live.`,
      cta: { label: "Publish Spark", url: resumeUrl },
      unsubscribeUrl: input.unsubscribeUrl,
      category: "lifecycle",
    });
    return { subject, html, text };
  }

  const subject = `Your Spark workspace is ready — activate to publish`;
  const { html, text } = renderBrandedEmail({
    subject,
    preheader: `Cogni built Spark for ${input.workspaceName}. Choose a plan to publish it.`,
    headline: "Your Spark workspace is ready",
    bodyHtml:
      p(`Hi ${safeName},`) +
      p(
        `Cogni finished scanning your site and configuring Spark for <strong>${safeWorkspace}</strong>. It's saved and waiting for you — choose a plan to activate the workspace and publish Spark.`,
      ),
    bodyText: `Hi ${input.name || "there"},\n\nCogni finished scanning your site and configuring Spark for ${input.workspaceName}. It's saved and waiting for you — choose a plan to activate the workspace and publish Spark.`,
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
  const subject = `Finish activating ${input.workspaceName} on Cogni`;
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
    secondaryNote: "Every paid plan includes a 7-day refund policy.",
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
    preheader: "Spark just received its first real visitor message.",
    headline: "Your first live conversation is in",
    bodyHtml: p(
      `Spark just received the first live customer message in <strong>${escapeEmailHtml(
        input.workspaceName,
      )}</strong>. Open the shared inbox to review the thread, see citations, or jump in.`,
    ),
    bodyText: `Spark just received the first live customer message in ${input.workspaceName}. Open the shared inbox to review the thread or jump in.`,
    cta: { label: "Open Inbox", url: input.conversationUrl },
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
    calloutHtml: `<p style="margin:0;font-size:14px;line-height:1.6;color:#121a36;">&ldquo;${escapeEmailHtml(
      preview || "Visitor requested human support.",
    )}&rdquo;</p>`,
    calloutText: `"${preview || "Visitor requested human support."}"`,
    cta: { label: "Take over in Inbox", url: inboxUrl },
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
  const subject = `New lead captured in ${input.workspaceName}`;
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
      `Spark collected contact details from a visitor in <strong>${escapeEmailHtml(
        input.workspaceName,
      )}</strong>.`,
    ),
    bodyText: `Spark collected contact details from a visitor in ${input.workspaceName}.`,
    calloutHtml: `<p style="margin:0;font-size:14px;line-height:1.8;color:#121a36;">${details
      .map((line) => escapeEmailHtml(line))
      .join("<br />")}</p>`,
    calloutText: details.join("\n"),
    cta: { label: "View lead in Contacts", url: contactsUrl },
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
  const refundUrl = buildAppUrl("/refund-policy");
  const selfHostUrl = buildAppUrl("/guides/self-hosting-cogni");
  const safeWorkspace = escapeEmailHtml(input.workspaceName);
  const planDisplay = input.intervalLabel
    ? `${input.planLabel} (${input.intervalLabel})`
    : input.planLabel;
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
        preheader: `${input.workspaceName} is now on Cogni ${planDisplay}.`,
        headline: `${planDisplay} is active`,
        bodyHtml: p(
          `Thanks for subscribing! <strong>${safeWorkspace}</strong> is now active on <strong>${escapeEmailHtml(
            planDisplay,
          )}</strong>${formattedEnd ? `, with your next renewal on ${escapeEmailHtml(formattedEnd)}` : ""}.`,
        ),
        bodyText: `${input.workspaceName} is now active on ${planDisplay}${formattedEnd ? `, with your next renewal on ${formattedEnd}` : ""}.`,
        cta: { label: "Manage billing", url: billingUrl },
        secondaryNote: `Every subscription includes a 7-day refund policy (${refundUrl}).`,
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
        cta: { label: "View billing details", url: billingUrl },
        secondaryNote: `Need a refund? You're covered within 7 days of any charge (${refundUrl}).`,
        category: "transactional",
      }),
    };
  }

  if (kind === "payment-failed") {
    const subject = `Action needed: payment failed for ${input.workspaceName}`;
    return {
      subject,
      ...renderBrandedEmail({
        subject,
        preheader: "Update your payment method to avoid interruption.",
        headline: "Payment could not be processed",
        bodyHtml: p(
          `We couldn't renew <strong>${escapeEmailHtml(planDisplay)}</strong> for <strong>${safeWorkspace}</strong>. Your workspace stays active during a 7-day grace period while you update your payment method.`,
        ),
        bodyText: `We couldn't renew ${planDisplay} for ${input.workspaceName}. Your workspace stays active during a 7-day grace period while you update your payment method.`,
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
        preheader: "Your refund has been issued via Dodo Payments.",
        headline: "Refund processed",
        bodyHtml: p(
          `Your refund for <strong>${safeWorkspace}</strong> (${escapeEmailHtml(
            planDisplay,
          )}) has been issued via Dodo Payments back to your original payment method. Banks typically post funds within 5–10 business days.`,
        ),
        bodyText: `Your refund for ${input.workspaceName} (${planDisplay}) has been issued via Dodo Payments back to your original payment method (typically 5–10 business days).`,
        cta: { label: "Self-host for free (MIT)", url: selfHostUrl },
        category: "transactional",
      }),
    };
  }

  const subject = `Your ${input.workspaceName} subscription ended`;
  return {
    subject,
    ...renderBrandedEmail({
      subject,
      preheader: "You can reactivate anytime or self-host Cogni for free.",
      headline: "Your subscription was cancelled",
      bodyHtml: p(
        `The <strong>${escapeEmailHtml(planDisplay)}</strong> subscription for <strong>${safeWorkspace}</strong> is cancelled${formattedEnd ? ` (access ends ${escapeEmailHtml(formattedEnd)})` : ""}. Your workspace stays saved — reactivate anytime, or self-host Cogni for free under the MIT License.`,
      ),
      bodyText: `The ${planDisplay} subscription for ${input.workspaceName} is cancelled${formattedEnd ? ` (access ends ${formattedEnd})` : ""}. Your workspace stays saved — reactivate anytime: ${billingUrl} or self-host Cogni for free: ${selfHostUrl}`,
      cta: { label: "Reactivate workspace", url: billingUrl },
      secondaryNote: `Self-hosting guide: ${selfHostUrl}`,
      category: "transactional",
    }),
  };
}
