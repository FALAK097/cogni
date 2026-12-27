import { Link, createFileRoute } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";

export const Route = createFileRoute("/invite/$token")({
  component: InvitePage,
});

function InvitePage() {
  const { token } = Route.useParams();

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4">
      <div className="w-full max-w-sm text-center">
        <CogniMascot size={40} mood="happy" className="mx-auto" />
        <h1 className="mt-5 font-display text-2xl font-bold text-pine-chrome">
          Workspace Invitation
        </h1>
        <p className="mt-3 font-mono text-xs text-muted-foreground">{token.slice(0, 12)}…</p>
        <Link
          to="/sign-in"
          className="mt-7 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-pine-chrome text-sm font-semibold text-white transition-transform duration-150 ease-out active:scale-[0.97]"
        >
          Sign in with Google
        </Link>
      </div>
    </div>
  );
}
