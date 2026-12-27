import { Link, createFileRoute } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { BRAND } from "@/lib/brand";

export const Route = createFileRoute("/privacy-policy")({
  component: PrivacyPolicyPage,
});

function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-paper px-4 py-10 text-foreground sm:px-6 sm:py-14">
      <div className="mx-auto max-w-2xl">
        <div className="mb-10 flex items-center justify-between">
          <Link to="/" className="flex min-h-11 items-center gap-2 text-pine-chrome">
            <CogniMascot size={26} mood="idle" trackCursor={false} />
            <span className="font-display font-semibold">{BRAND.name}</span>
          </Link>
          <Link
            to="/terms"
            className="inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground"
          >
            Terms
          </Link>
        </div>

        <article className="space-y-8">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-pine-chrome">
              Privacy Policy
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">Effective December 27, 2026</p>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-muted-foreground">
            <h2 className="font-display text-lg font-semibold text-foreground">
              1. Data We Collect
            </h2>
            <p>
              {BRAND.name} processes business website content, uploaded documents, chat
              conversations, visitor contact fields configured by each business (such as name,
              email, phone number, address, and optional photos), and workspace authentication
              records via Google OAuth.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-muted-foreground">
            <h2 className="font-display text-lg font-semibold text-foreground">
              2. How Data Is Isolated & Used
            </h2>
            <p>
              Every client workspace is logically isolated across database records, file storage
              prefixes, vector search namespaces, and integration connections. Data is used solely
              to deliver grounded answers, lead capture, appointment booking, and support handoff
              for the business you interact with.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-muted-foreground">
            <h2 className="font-display text-lg font-semibold text-foreground">
              3. Infrastructure & Processors
            </h2>
            <p>
              {BRAND.name} runs on Cloudflare (Workers, D1, R2, Vectorize, Queues, Workflows) and
              uses configured AI inference and integration providers (OpenAI, OpenRouter, Composio,
              and Resend) strictly to operate requested platform functionality.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-muted-foreground">
            <h2 className="font-display text-lg font-semibold text-foreground">4. Contact</h2>
            <p>
              For privacy requests, deletion, or questions, contact{" "}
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
