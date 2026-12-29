import { useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { AmbientFlow } from "@/components/marketing/visuals/ambient-gradient";
import { Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getPublicAuthFlags } from "@/features/auth/server-fn";
import { authClient } from "@/lib/auth/client";
import { BRAND } from "@/lib/brand";

type SignInSearch = { invite?: string };

export const Route = createFileRoute("/sign-in")({
  validateSearch: (search: Record<string, unknown>): SignInSearch => {
    const invite = typeof search.invite === "string" ? search.invite.trim() : "";
    return invite.length > 0 && invite.length <= 128 ? { invite } : {};
  },
  loader: () => getPublicAuthFlags(),
  component: SignInPage,
});

const FOOTER_LINK_CLASS =
  "inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40";

function SignInPage() {
  const flags = Route.useLoaderData();
  const navigate = useNavigate();
  const search = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleGoogleSignIn() {
    setLoading(true);
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: search.invite ? `/invite/${encodeURIComponent(search.invite)}` : "/inbox",
      });
      if (result.error) toast.error(result.error.message || "Sign-in denied.");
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
      await navigate({
        to: search.invite ? `/invite/${encodeURIComponent(search.invite)}` : "/inbox",
      } as never);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Sign-in failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-dvh bg-background text-foreground lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex min-h-dvh flex-col px-5 py-5 sm:px-10 sm:py-7 lg:px-14">
        <div className="mx-auto flex w-full max-w-[380px] flex-1 flex-col">
          <header className="flex items-center justify-between">
            <Link
              to="/"
              aria-label={`${BRAND.name} home`}
              className="inline-flex min-h-11 items-center gap-2.5 rounded-lg pr-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <CogniMascot size={44} mood="idle" />
              <span className="text-xl font-semibold tracking-tight">{BRAND.name}</span>
            </Link>
          </header>

          <main className="flex flex-1 flex-col justify-center py-12">
            <h1 className="text-[2rem] leading-[1.05] font-semibold tracking-[-0.04em] text-foreground sm:text-[2.35rem]">
              Sign in
            </h1>

            <div className="mt-8 space-y-3">
              <Button
                type="button"
                size="lg"
                className="min-h-12 w-full gap-2.5 rounded-xl text-sm font-semibold"
                disabled={loading}
                aria-busy={loading}
                onClick={() => void handleGoogleSignIn()}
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
            </div>

            {flags.emailPasswordEnabled && (
              <>
                <div className="my-6 flex items-center gap-3 text-xs font-medium text-muted-foreground">
                  <span className="h-px flex-1 bg-muted" />
                  or
                  <span className="h-px flex-1 bg-muted" />
                </div>
                <form onSubmit={handleDevLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="dev-email" className="text-sm font-medium">
                      Email
                    </Label>
                    <Input
                      id="dev-email"
                      type="email"
                      required
                      autoComplete="email"
                      inputMode="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      disabled={loading}
                      className="h-12 min-h-12 rounded-xl bg-muted text-base"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="dev-password" className="text-sm font-medium">
                      Password
                    </Label>
                    <Input
                      id="dev-password"
                      type="password"
                      required
                      autoComplete="current-password"
                      disabled={loading}
                      className="h-12 min-h-12 rounded-xl bg-muted text-base"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="secondary"
                    className="min-h-12 w-full rounded-xl text-sm font-semibold"
                    disabled={loading}
                  >
                    Sign in
                  </Button>
                </form>
              </>
            )}
          </main>

          <nav aria-label="Legal and navigation" className="flex items-center gap-1">
            <Link to="/" className={FOOTER_LINK_CLASS}>
              Home
            </Link>
            <Link to="/privacy-policy" className={FOOTER_LINK_CLASS}>
              Privacy Policy
            </Link>
            <Link to="/terms" className={FOOTER_LINK_CLASS}>
              Terms
            </Link>
          </nav>
        </div>
      </div>

      <aside className="relative hidden overflow-hidden p-8 lg:flex lg:items-center lg:justify-center">
        <div className="pointer-events-none absolute inset-0 -z-0 [mask-image:radial-gradient(ellipse_at_center,black_42%,transparent_92%)]">
          <AmbientFlow className="absolute inset-0 size-full" />
        </div>
        <div className="relative z-10 w-full max-w-[640px]">
          <img
            src="/assets/product/inbox.png"
            alt="Cogni shared inbox showing conversations, contact details and AI agent timeline"
            decoding="async"
            className="h-auto w-full object-contain"
          />
        </div>
      </aside>
    </div>
  );
}
