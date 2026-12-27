import { useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { CogniMascot } from "@/components/brand/cogni-mascot";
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-paper px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center text-center">
          <CogniMascot size={44} mood="idle" />
          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-pine-chrome">
            {BRAND.name}
          </h1>
        </div>

        <div className="mt-7 space-y-5">
          <Button
            type="button"
            className="min-h-12 w-full gap-2.5 bg-pine-chrome text-white transition-transform duration-150 ease-out hover:bg-pine-chrome/90 active:scale-[0.97]"
            disabled={loading}
            onClick={handleGoogleSignIn}
          >
            <img src="/assets/icons/google.svg" alt="" width={18} height={18} />
            Continue with Google
          </Button>

          {flags.emailPasswordEnabled && (
            <form onSubmit={handleDevLogin} className="space-y-3 pt-4">
              <div className="space-y-1.5">
                <Label htmlFor="dev-email">Email</Label>
                <Input
                  id="dev-email"
                  type="email"
                  required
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
                  className="min-h-11 border-0 bg-muted text-base sm:text-sm"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <Button
                type="submit"
                variant="secondary"
                className="min-h-11 w-full transition-transform duration-150 ease-out active:scale-[0.97]"
                disabled={loading}
              >
                Dev sign in
              </Button>
            </form>
          )}
        </div>
      </div>

      <div className="mt-10 flex items-center gap-6 text-xs text-muted-foreground">
        <Link to="/" className="inline-flex min-h-11 items-center hover:text-foreground">
          Home
        </Link>
        <Link
          to="/privacy-policy"
          className="inline-flex min-h-11 items-center hover:text-foreground"
        >
          Privacy Policy
        </Link>
        <Link to="/terms" className="inline-flex min-h-11 items-center hover:text-foreground">
          Terms
        </Link>
      </div>
    </div>
  );
}
