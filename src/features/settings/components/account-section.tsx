"use client";

import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { toast } from "sonner";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { Loader2, LogOut } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AccountSecuritySection } from "@/features/settings/components/account-security-section";
import type { WorkspaceSettingsData } from "@/features/settings/server-fn";
import { getAccountSecurity } from "@/features/auth/server-fn";
import { authClient } from "@/lib/auth/client";
import { cn } from "@/lib/utils";

const INPUT_CLASS =
  "h-11 min-h-11 w-full rounded-lg bg-muted px-3 text-base text-foreground placeholder:text-muted-foreground sm:text-sm";
const LABEL_CLASS = "mb-1.5 block text-xs font-medium text-muted-foreground";

function providerLabel(providerId: string) {
  if (providerId === "credential") return "Email & password";
  if (providerId === "google") return "Google";
  return providerId.charAt(0).toUpperCase() + providerId.slice(1);
}

export function AccountSection({
  currentUser,
}: {
  currentUser: WorkspaceSettingsData["currentUser"];
}) {
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);
  const [name, setName] = useState(currentUser.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);

  const securityQuery = useQuery({
    queryKey: ["account", "security"],
    queryFn: () => getAccountSecurity(),
    staleTime: 15_000,
  });
  const security = securityQuery.data;

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const result = await authClient.signOut();
      if (result && "error" in result && result.error) {
        throw new Error(result.error.message || "Could not sign out.");
      }
      queryClient.clear();
      await navigate({ to: "/" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not sign out.");
      setSigningOut(false);
    }
  }

  async function handleNameSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingName) return;
    const value = name.trim();
    if (!value) {
      setNameError("Enter your name.");
      return;
    }
    if (value.length > 80) {
      setNameError("Name must be 80 characters or fewer.");
      return;
    }
    if (value === currentUser.name) return;

    setSavingName(true);
    setNameError(null);
    try {
      const result = await authClient.updateUser({ name: value });
      if (result.error) {
        const message = result.error.message || "Could not update your name.";
        setNameError(message);
        toast.error(message);
        return;
      }
      setName(value);
      toast.success("Name updated.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["settings", "workspace"] }),
        queryClient.invalidateQueries({ queryKey: ["account", "security"] }),
        router.invalidate(),
      ]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not update your name.";
      setNameError(message);
      toast.error(message);
    } finally {
      setSavingName(false);
    }
  }

  return (
    <section aria-labelledby="settings-profile-heading">
      <h2
        id="settings-profile-heading"
        className="font-display text-base font-semibold tracking-tight text-foreground"
      >
        Profile
      </h2>
      <div className="mt-3 rounded-xl bg-surface-subtle p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <ClientAvatar
              seed={currentUser.email}
              imageUrl={currentUser.image}
              alt={currentUser.name}
              size={36}
              variant="profiles"
              shape="circle"
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-foreground">
                {currentUser.name}
              </div>
              <div className="truncate text-xs text-muted-foreground">{currentUser.email}</div>
              {security ? (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span
                    className={cn(
                      "rounded-md px-2 py-0.5 text-[11px] font-medium",
                      security.emailVerified
                        ? "bg-success-muted text-success"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {security.emailVerified ? "Email verified" : "Email not verified"}
                  </span>
                  {security.providers.map((provider) => (
                    <span
                      key={provider}
                      className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
                    >
                      {providerLabel(provider)}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
          <Button
            type="button"
            variant="secondary"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className="min-h-11 cursor-pointer gap-2 self-start bg-muted px-4 text-sm text-foreground hover:bg-accent hover:text-destructive sm:min-h-10 sm:self-auto"
          >
            {signingOut ? (
              <Loader2
                className="size-4 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            ) : (
              <LogOut className="size-4" aria-hidden="true" />
            )}
            Sign out
          </Button>
        </div>

        <div className="mt-6 max-w-xl">
          <Label htmlFor="account-name" className={LABEL_CLASS}>
            Display name
          </Label>
          <form onSubmit={handleNameSubmit} noValidate className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="account-name"
              name="name"
              type="text"
              autoComplete="name"
              autoCapitalize="words"
              maxLength={80}
              disabled={savingName}
              aria-invalid={Boolean(nameError) || undefined}
              aria-describedby={nameError ? "account-name-error" : undefined}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (nameError) setNameError(null);
              }}
              className={cn(INPUT_CLASS, "min-w-0 flex-1")}
            />
            <Button
              type="submit"
              disabled={savingName || !name.trim() || name.trim() === currentUser.name}
              className="min-h-11 shrink-0 cursor-pointer gap-2 px-4 text-sm"
            >
              {savingName ? (
                <Loader2
                  className="size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : null}
              {savingName ? "Saving…" : "Save name"}
            </Button>
          </form>
          {nameError ? (
            <p id="account-name-error" role="alert" className="mt-1.5 text-xs text-destructive">
              {nameError}
            </p>
          ) : null}
        </div>

        <AccountSecuritySection
          email={currentUser.email}
          security={security}
          isLoading={securityQuery.isLoading}
          isError={securityQuery.isError}
          onRetry={() => void securityQuery.refetch()}
          onRefetch={() => securityQuery.refetch()}
        />

        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-1">
          <Link
            to="/privacy-policy"
            className="inline-flex min-h-11 items-center rounded-md text-sm text-muted-foreground transition-[color] duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            Privacy policy
          </Link>
          <Link
            to="/terms"
            className="inline-flex min-h-11 items-center rounded-md text-sm text-muted-foreground transition-[color] duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            Terms of service
          </Link>
          <Link
            to="/refund-policy"
            className="inline-flex min-h-11 items-center rounded-md text-sm text-muted-foreground transition-[color] duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            Refund policy
          </Link>
        </div>
      </div>
    </section>
  );
}
