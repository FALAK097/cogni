import { useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getPublicAuthFlags } from "@/features/auth/server-fn";
import { authClient } from "@/lib/auth/client";
import { BRAND } from "@/lib/brand";

export const Route = createFileRoute("/sign-in")({
  loader: () => getPublicAuthFlags(),
  component: SignInPage,
});

function SignInPage() {
  const flags = Route.useLoaderData();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleGoogleSignIn() {
    setLoading(true);
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/inbox",
      });
      if (result.error) {
        toast.error(result.error.message || "Sign-in denied.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start Google sign-in.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDevLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    try {
      const result = await authClient.signIn.email({ email, password });
      if (result.error) {
        toast.error(result.error.message || "Invalid credentials.");
        return;
      }
      await navigate({ to: "/inbox" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Sign-in failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-between bg-paper px-4 py-10 text-foreground sm:justify-center sm:py-12">
      <div className="my-auto w-full max-w-sm">
        <div className="flex flex-col items-center text-center">
          <CogniMascot size={48} mood="idle" />
          <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-foreground">
            {BRAND.name}
          </h1>
        </div>

        <main className="mt-8 space-y-5">
          <Button
            type="button"
            className="min-h-12 w-full gap-2.5 rounded-xl bg-pine-chrome text-white transition-[transform,background-color,opacity] duration-150 ease-out hover:bg-pine-chrome/90 active:scale-[0.97] dark:bg-lime dark:text-pine-chrome dark:hover:bg-lime/90"
            disabled={loading}
            aria-busy={loading}
            onClick={handleGoogleSignIn}
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Connecting…
              </>
            ) : (
              <>
                <img
                  src="/assets/icons/google.svg"
                  alt=""
                  aria-hidden="true"
                  width={18}
                  height={18}
                  className="size-[18px] shrink-0"
                />
                Continue with Google
              </>
            )}
          </Button>

          {flags.emailPasswordEnabled && (
            <form onSubmit={handleDevLogin} className="space-y-3 pt-2">
              <div className="space-y-1.5">
                <Label htmlFor="dev-email">Email</Label>
                <Input
                  id="dev-email"
                  type="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  disabled={loading}
                  className="min-h-11 border-0 bg-muted text-base sm:text-sm"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dev-password">Password</Label>
                <Input
                  id="dev-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  disabled={loading}
                  className="min-h-11 border-0 bg-muted text-base sm:text-sm"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <Button
                type="submit"
                variant="secondary"
                className="min-h-11 w-full rounded-xl transition-transform duration-150 ease-out active:scale-[0.97]"
                disabled={loading}
              >
                Dev sign in
              </Button>
            </form>
          )}
        </main>
      </div>

      <nav
        aria-label="Legal and navigation"
        className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-xs text-muted-foreground"
      >
        <Link
          to="/"
          className="inline-flex min-h-11 items-center transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Home
        </Link>
        <Link
          to="/privacy-policy"
          className="inline-flex min-h-11 items-center transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Privacy Policy
        </Link>
        <Link
          to="/terms"
          className="inline-flex min-h-11 items-center transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Terms
        </Link>
      </nav>
    </div>
  );
}
