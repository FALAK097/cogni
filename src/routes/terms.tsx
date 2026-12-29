import { createFileRoute } from "@tanstack/react-router";

import { LegalPage, LegalSection, legalLinkClass } from "@/components/marketing/legal-page";
import { BRAND } from "@/lib/brand";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — Cogni" },
      {
        name: "description",
        content: "Terms for using Cogni workspaces, AI agents and embedded support widgets.",
      },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      effectiveDate="Effective December 27, 2026"
      sibling={{ to: "/privacy-policy", label: "Privacy Policy" }}
    >
      <LegalSection title="1. Authorized Access">
        <p>
          {BRAND.name} is a private, invite-only platform for home-service teams. Access to
          workspaces and embedded assistant controls is restricted to explicitly authorized
          accounts.
        </p>
      </LegalSection>

      <LegalSection title="2. AI-Generated Responses">
        <p>
          Automated assistant responses are grounded in workspace-provided sources and are not
          emergency dispatch, legal, engineering, or licensed trade advice. Urgent life-safety
          emergencies should always be directed to local emergency services.
        </p>
      </LegalSection>

      <LegalSection title="3. Acceptable Use & Security">
        <p>
          You agree not to probe, abuse rate limits, attempt unauthorized cross-workspace access,
          inject malicious prompts or scripts, or embed {BRAND.name} widgets on unauthorized
          domains.
        </p>
      </LegalSection>

      <LegalSection title="4. Contact">
        <p>
          Questions about these terms may be sent to{" "}
          <a href={`mailto:${BRAND.legalEmail}`} className={legalLinkClass}>
            {BRAND.legalEmail}
          </a>
          .
        </p>
      </LegalSection>
    </LegalPage>
  );
}
