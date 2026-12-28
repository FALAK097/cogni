import { useMutation } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { Button } from "@/components/ui/button";
import { acceptInvite, getInvitePreview } from "@/features/workspaces/server/invite-fn";

export const Route = createFileRoute("/invite/$token")({
  loader: ({ params }) => getInvitePreview({ data: { token: params.token } }),
  component: InvitePage,
});

function InvitePage() {
  const { token } = Route.useParams();
  const preview = Route.useLoaderData();
  const navigate = useNavigate();
  const acceptMutation = useMutation({
    mutationFn: () => acceptInvite({ data: { token } }),
    onSuccess: () => void navigate({ to: "/insights" }),
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Could not accept invitation."),
  });

  if (!preview) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper px-4">
        <div className="w-full max-w-sm text-center">
          <CogniMascot size={40} mood="idle" className="mx-auto" />
          <h1 className="mt-5 font-display text-2xl font-bold text-pine-chrome">
            Invitation unavailable
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            This invitation is invalid or expired.
          </p>
          <Link
            to="/sign-in"
            className="mt-7 inline-flex min-h-11 items-center text-sm text-primary"
          >
            Return to sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4">
      <div className="w-full max-w-sm text-center">
        <CogniMascot size={40} mood="happy" className="mx-auto" />
        <h1 className="mt-5 font-display text-2xl font-bold text-pine-chrome">
          Workspace Invitation
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Join <strong className="text-foreground">{preview.workspaceName}</strong> as a{" "}
          {preview.role.toLowerCase()}.
        </p>
        <p className="mt-2 text-xs text-muted-foreground">Invitation for {preview.email}</p>
        <Link
          to="/sign-in"
          search={{ invite: token }}
          className="mt-7 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-pine-chrome text-sm font-semibold text-white transition-transform duration-150 ease-out active:scale-[0.97]"
        >
          Sign in to accept invitation
        </Link>
        <Button
          type="button"
          variant="ghost"
          className="mt-2 min-h-11 w-full"
          disabled={acceptMutation.isPending}
          onClick={() => acceptMutation.mutate()}
        >
          {acceptMutation.isPending ? "Joining…" : "I’m already signed in"}
        </Button>
      </div>
    </div>
  );
}
