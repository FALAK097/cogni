import { Link, createFileRoute } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { BRAND } from "@/lib/brand";

export const Route = createFileRoute("/terms")({
  component: TermsPage,
});

function TermsPage() {
  return (
    <div className="min-h-screen bg-paper px-4 py-10 text-foreground sm:px-6 sm:py-14">
      <div className="mx-auto max-w-2xl">
        <div className="mb-10 flex items-center justify-between">
          <Link to="/" className="flex min-h-11 items-center gap-2 text-pine-chrome">
            <CogniMascot size={26} mood="idle" trackCursor={false} />
            <span className="font-display font-semibold">{BRAND.name}</span>
          </Link>
          <Link
            to="/privacy-policy"
            className="inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground"
          >
            Privacy Policy
          </Link>
        </div>

        <article className="space-y-8">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-pine-chrome">
              Terms of Service
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">Effective December 27, 2026</p>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-muted-foreground">
            <h2 className="font-display text-lg font-semibold text-foreground">
              1. Authorized Access
            </h2>
            <p>
              {BRAND.name} is a private, invite-only agency platform. Access to client workspaces
              and embedded assistant controls is restricted to explicitly authorized accounts.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-muted-foreground">
            <h2 className="font-display text-lg font-semibold text-foreground">
              2. AI-Generated Responses
            </h2>
            <p>
              Automated assistant responses are grounded in workspace-provided sources and are not
              emergency dispatch, legal, engineering, or licensed trade advice. Urgent life-safety
              emergencies should always be directed to local emergency services.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-muted-foreground">
            <h2 className="font-display text-lg font-semibold text-foreground">
              3. Acceptable Use & Security
            </h2>
            <p>
              You agree not to probe, abuse rate limits, attempt unauthorized cross-workspace
              access, inject malicious prompts or scripts, or embed {BRAND.name} widgets on
              unauthorized domains.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-muted-foreground">
            <h2 className="font-display text-lg font-semibold text-foreground">4. Contact</h2>
            <p>
              Questions about these terms may be sent to{" "}
              <a
                href={`mailto:${BRAND.legalEmail}`}
                className="font-medium text-primary underline underline-offset-4"
              >
                {BRAND.legalEmail}
              </a>
              .
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
