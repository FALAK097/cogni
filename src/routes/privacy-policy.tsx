import { createFileRoute } from "@tanstack/react-router";

import { LegalPage, LegalSection, legalLinkClass } from "@/components/marketing/legal-page";
import { BRAND } from "@/lib/brand";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/privacy-policy")({
  head: () =>
    seoHead({
      title: "Privacy Policy — Cogni",
      description: "How Cogni isolates, processes and protects workspace and visitor data.",
      path: "/privacy-policy",
    }),
  component: PrivacyPolicyPage,
});

function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      effectiveDate="Effective December 30, 2026"
      sibling={{ to: "/terms", label: "Terms" }}
    >
      <LegalSection title="1. Data We Collect">
        <p>
          {BRAND.name} processes business website content, uploaded documents, chat conversations,
          visitor contact fields configured by each business (such as name, email, phone number,
          address, and optional photos), and workspace authentication records via Google OAuth and
          email/password with one-time passcode (OTP) verification.
        </p>
      </LegalSection>

      <LegalSection title="2. How Data Is Isolated & Used">
        <p>
          Every workspace is logically isolated across database records, file storage prefixes,
          vector search namespaces, and integration connections. Data is used solely to deliver
          grounded answers, lead capture, appointment booking, account security, billing, and
          support handoff for the business you interact with.
        </p>
      </LegalSection>

      <LegalSection title="3. Infrastructure & Processors">
        <p>
          {BRAND.name} runs on Cloudflare (Workers, D1, R2, Vectorize, Queues, Workflows, and
          Cloudflare Email Sending for transactional and lifecycle emails). Managed cloud billing is
          processed by <strong>Dodo Payments</strong>. Configured AI inference and integration
          providers (OpenAI, OpenRouter, Composio, and Resend) are used strictly to operate
          requested platform functionality.
        </p>
      </LegalSection>

      <LegalSection title="4. Email Preferences">
        <p>
          Essential account security, verification OTP, invitation, and billing emails are sent as
          needed to operate your account. You may unsubscribe from onboarding tips and reminder
          emails at any time using the one-click unsubscribe link in those messages.
        </p>
      </LegalSection>

      <LegalSection title="5. Contact">
        <p>
          For privacy requests, deletion, or questions, contact{" "}
          <a href={`mailto:${BRAND.legalEmail}`} className={legalLinkClass}>
            {BRAND.legalEmail}
          </a>
          .
        </p>
      </LegalSection>
    </LegalPage>
  );
}
