import { Link, createFileRoute, redirect } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { Loader2 } from "@/components/icons";
import { BillingPaywall } from "@/features/billing/components/billing-paywall";
import { getAppShellSession } from "@/features/auth/server-fn";
import { BRAND } from "@/lib/brand";

type BillingSearch = { billing?: "updated" };

export const Route = createFileRoute("/billing")({
  validateSearch: (search: Record<string, unknown>): BillingSearch => {
    return search.billing === "updated" ? { billing: "updated" } : {};
  },
  loader: async () => {
    const session = await getAppShellSession();
    if (session.activeWorkspace.status === "DEMO") {
      throw redirect({ to: "/onboarding" });
    }
    return session;
  },
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  pendingComponent: BillingPending,
  component: BillingRoute,
});

function BillingPending() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background text-muted-foreground">
      <output className="flex items-center gap-2 text-sm">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Loading billing…
      </output>
    </div>
  );
}

function BillingRoute() {
  const session = Route.useLoaderData();
  const search = Route.useSearch();
  const active = session.billing.active;

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2.5 rounded-xl text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <CogniMascot size={38} mood="idle" />
          <span className="text-lg font-semibold tracking-tight">{BRAND.name}</span>
        </Link>
        <div className="flex min-w-0 items-center gap-2">
          <span className="hidden truncate text-xs text-muted-foreground sm:inline">
            {session.user.email}
          </span>
          {active ? (
            <Link
              to="/inbox"
              className="inline-flex min-h-11 items-center rounded-xl bg-muted px-3.5 text-xs font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-9"
            >
              Open workspace
            </Link>
          ) : null}
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 pb-16 pt-4 sm:px-6 sm:pt-8 lg:px-8">
        <BillingPaywall
          workspaceName={session.activeWorkspace.name}
          returnTo="billing"
          notice={search.billing === "updated" ? "Billing status updated." : null}
        />
      </main>
    </div>
  );
}
