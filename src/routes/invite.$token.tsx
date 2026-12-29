import { useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { formatDistanceToNow } from "date-fns";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { Loader2 } from "@/components/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { getOptionalSession } from "@/features/auth/server-fn";
import { acceptInvite, getInvitePreview } from "@/features/workspaces/server/invite-fn";
import { authClient } from "@/lib/auth/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/invite/$token")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  loader: async ({ params }) => {
    const [preview, session] = await Promise.all([
      getInvitePreview({ data: { token: params.token } }),
      getOptionalSession(),
    ]);
    return { preview, session };
  },
  component: InvitePage,
  pendingComponent: InvitePending,
  errorComponent: InviteError,
});

function InviteShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4 py-10 text-foreground">
      <main className="w-full max-w-sm text-center">{children}</main>
    </div>
  );
}

function InvitePending() {
  return (
    <InviteShell>
      <output className="flex flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden="true" />
        <span className="text-sm">Loading invitation…</span>
      </output>
    </InviteShell>
  );
}

function InviteError() {
  const router = useRouter();
  return (
    <InviteShell>
      <CogniMascot size={40} mood="idle" trackCursor={false} className="mx-auto" />
      <h1 className="mt-5 font-display text-2xl font-semibold tracking-[-0.02em] text-foreground">
        Invitation unavailable
      </h1>
      <p className="mt-3 text-sm text-muted-foreground">
        Something went wrong loading this invitation.
      </p>
      <Button
        type="button"
        size="lg"
        className="mt-7 min-h-12 w-full rounded-xl text-sm font-semibold"
        onClick={() => void router.invalidate()}
      >
        Try again
      </Button>
      <Link
        to="/sign-in"
        className="mt-2 inline-flex min-h-11 items-center justify-center rounded-lg px-2 text-sm font-medium text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        Return to sign in
      </Link>
    </InviteShell>
  );
}

function InvitePage() {
  const { token } = Route.useParams();
  const { preview, session } = Route.useLoaderData();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [switchingAccount, setSwitchingAccount] = useState(false);

  const acceptMutation = useMutation({
    mutationFn: () => acceptInvite({ data: { token } }),
    onSuccess: () => {
      queryClient.clear();
      window.location.replace("/insights");
    },
    onError: (mutationError) => {
      setError(
        mutationError instanceof Error ? mutationError.message : "Could not accept invitation.",
      );
    },
  });

  async function handleSwitchAccount() {
    if (switchingAccount) return;
    setSwitchingAccount(true);
    setError(null);
    try {
      const result = await authClient.signOut();
      if (result && "error" in result && result.error) {
        throw new Error(result.error.message || "Could not sign out.");
      }
      queryClient.clear();
      window.location.replace(`/sign-in?invite=${encodeURIComponent(token)}`);
    } catch (switchError) {
      setError(
        switchError instanceof Error ? switchError.message : "Could not sign out. Try again.",
      );
      setSwitchingAccount(false);
    }
  }

  if (!preview) {
    return (
      <InviteShell>
        <CogniMascot size={40} mood="idle" trackCursor={false} className="mx-auto" />
        <h1 className="mt-5 font-display text-2xl font-semibold tracking-[-0.02em] text-foreground">
          Invitation unavailable
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">This invitation is invalid or expired.</p>
        {session ? (
          <Link
            to="/inbox"
            className={cn(
              buttonVariants({ variant: "ghost", size: "lg" }),
              "mt-7 min-h-12 w-full rounded-xl text-sm font-semibold text-foreground",
            )}
          >
            Go to workspace
          </Link>
        ) : (
          <Link
            to="/sign-in"
            className={cn(
              buttonVariants({ variant: "ghost", size: "lg" }),
              "mt-7 min-h-12 w-full rounded-xl text-sm font-semibold text-foreground",
            )}
          >
            Return to sign in
          </Link>
        )}
      </InviteShell>
    );
  }

  const signedInEmail = session?.email.trim().toLowerCase() ?? null;
  const inviteEmail = preview.email.trim().toLowerCase();
  const matchesInvite = signedInEmail !== null && signedInEmail === inviteEmail;
  const roleArticle = preview.role === "OWNER" ? "an owner" : "a member";

  return (
    <InviteShell>
      <CogniMascot size={40} mood="happy" className="mx-auto" />
      <h1 className="mt-5 font-display text-2xl font-semibold tracking-[-0.02em] text-foreground">
        Workspace invitation
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Join <strong className="font-semibold text-foreground">{preview.workspaceName}</strong> as{" "}
        {roleArticle}.
      </p>
      <p className="mt-2 text-xs text-muted-foreground">Invitation for {preview.email}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Expires {formatDistanceToNow(new Date(preview.expiresAt), { addSuffix: true })}
      </p>

      {matchesInvite ? (
        <>
          <Button
            type="button"
            size="lg"
            className="mt-7 min-h-12 w-full rounded-xl text-sm font-semibold"
            disabled={acceptMutation.isPending}
            aria-busy={acceptMutation.isPending}
            onClick={() => {
              setError(null);
              acceptMutation.mutate();
            }}
          >
            {acceptMutation.isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Joining…
              </>
            ) : (
              "Accept invitation"
            )}
          </Button>
          <p className="mt-3 text-xs text-muted-foreground">Signed in as {session?.email}</p>
          <Button
            type="button"
            variant="ghost"
            className="mt-1 min-h-11 w-full text-xs"
            disabled={switchingAccount || acceptMutation.isPending}
            onClick={() => void handleSwitchAccount()}
          >
            {switchingAccount ? "Signing out…" : "Use a different account"}
          </Button>
        </>
      ) : signedInEmail ? (
        <>
          <p role="alert" className="mt-6 text-sm leading-relaxed text-destructive">
            You’re signed in as {session?.email}. This invitation was sent to {preview.email}.
          </p>
          <Button
            type="button"
            size="lg"
            className="mt-5 min-h-12 w-full rounded-xl text-sm font-semibold"
            disabled={switchingAccount}
            aria-busy={switchingAccount}
            onClick={() => void handleSwitchAccount()}
          >
            {switchingAccount ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Signing out…
              </>
            ) : (
              "Sign out and continue"
            )}
          </Button>
        </>
      ) : (
        <>
          <Link
            to="/sign-in"
            search={{ invite: token }}
            className={cn(
              buttonVariants({ size: "lg" }),
              "mt-7 min-h-12 w-full rounded-xl text-sm font-semibold",
            )}
          >
            Sign in to accept invitation
          </Link>
          <p className="mt-3 text-xs text-muted-foreground">
            Use the email address that received this invitation.
          </p>
        </>
      )}

      {error ? (
        <p role="alert" className="mt-4 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </InviteShell>
  );
}
