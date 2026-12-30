import { Link, createFileRoute } from "@tanstack/react-router";

import { LegalPage, LegalSection, legalLinkClass } from "@/components/marketing/legal-page";
import { BRAND } from "@/lib/brand";
import { GITHUB_URL, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/terms")({
  head: () =>
    seoHead({
      title: "Terms of Service — Cogni",
      description:
        "Terms for using Cogni managed cloud plans, Spark, embedded widgets and MIT self-hosting.",
      path: "/terms",
    }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      effectiveDate="Effective December 30, 2026"
      sibling={{ to: "/refund-policy", label: "Refund Policy" }}
    >
      <LegalSection title="1. Cloud Plans & Open-Source Self-Hosting">
        <p>
          {BRAND.name} offers managed cloud subscriptions (Starter, Growth, and custom Enterprise)
          billed through <strong>Dodo Payments</strong>, and is also available to self-host for free
          under the MIT License on{" "}
          <a href={GITHUB_URL} target="_blank" rel="noreferrer" className={legalLinkClass}>
            GitHub
          </a>
          . There is no free hosted plan on the managed cloud service.
        </p>
      </LegalSection>

      <LegalSection title="2. Billing, Cancellation & 7-Day Refunds">
        <p>
          Cloud subscriptions renew automatically at the end of each monthly or yearly billing
          period unless cancelled beforehand through the billing portal in Settings. Every paid
          cloud charge is covered by our{" "}
          <Link to="/refund-policy" className={legalLinkClass}>
            7-day Refund Policy
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection title="3. Spark Responses">
        <p>
          Automated assistant responses are grounded in workspace-provided sources and are not
          emergency dispatch, legal, engineering, or licensed trade advice. Urgent life-safety
          emergencies should always be directed to local emergency services.
        </p>
      </LegalSection>

      <LegalSection title="4. Acceptable Use & Security">
        <p>
          You agree not to probe, abuse rate limits, attempt unauthorized cross-workspace access,
          inject malicious prompts or scripts, or embed {BRAND.name} widgets on unauthorized
          domains.
        </p>
      </LegalSection>

      <LegalSection title="5. Contact">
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
