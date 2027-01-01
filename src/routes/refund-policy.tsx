import { Link, createFileRoute } from "@tanstack/react-router";

import { LegalPage, LegalSection, legalLinkClass } from "@/components/marketing/legal-page";
import { BRAND } from "@/lib/brand";
import { GITHUB_URL } from "@/lib/seo";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/refund-policy")({
  head: () =>
    seoHead({
      title: "Refund Policy - Cogni",
      description:
        "7-day money-back guarantee on all Cogni cloud subscriptions processed through Dodo Payments.",
      path: "/refund-policy",
    }),
  component: RefundPolicyPage,
});

function RefundPolicyPage() {
  return (
    <LegalPage
      title="Refund Policy"
      effectiveDate="Effective December 30, 2026"
      sibling={{ to: "/terms", label: "Terms" }}
    >
      <LegalSection title="1. 7-Day Refund Guarantee">
        <p>
          Every paid {BRAND.name} cloud subscription (Starter and Growth, monthly or yearly) is
          covered by a <strong>7-day refund policy</strong> from the date of payment. If{" "}
          {BRAND.name} isn&apos;t the right fit, request a refund within 7 calendar days of any
          initial purchase or renewal charge for a full 100% refund.
        </p>
      </LegalSection>

      <LegalSection title="2. How to Request a Refund">
        <p>
          Email{" "}
          <a
            href={`mailto:${BRAND.legalEmail}?subject=Cogni%20Refund%20Request`}
            className={legalLinkClass}
          >
            {BRAND.legalEmail}
          </a>{" "}
          within 7 days of your payment with your account email address, workspace name, and your
          invoice or receipt reference. No lengthy forms or explanations required.
        </p>
      </LegalSection>

      <LegalSection title="3. Processing & Timeline">
        <p>
          Managed cloud payments and refunds are processed by our merchant of record,{" "}
          <strong>Dodo Payments</strong>. Approved refunds are returned to the original payment
          method and typically appear on your statement within 5–10 business days, depending on your
          bank or card issuer.
        </p>
      </LegalSection>

      <LegalSection title="4. What Happens After a Refund">
        <p>
          Once a refund is issued, the corresponding paid cloud subscription is cancelled
          immediately. You can export your workspace data, review your{" "}
          <Link to="/terms" className={legalLinkClass}>
            Terms of Service
          </Link>
          , or self-host {BRAND.name} for free anytime using the MIT-licensed source code on{" "}
          <a href={GITHUB_URL} target="_blank" rel="noreferrer" className={legalLinkClass}>
            GitHub
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="5. Enterprise Agreements">
        <p>
          Custom Enterprise plans with bespoke invoicing, SLAs, or annual contracts are governed by
          the refund terms stated in the signed order form or agreement.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
