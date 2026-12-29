"use client";

import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { Loader2, LogOut } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { WorkspaceSettingsData } from "@/features/settings/server-fn";
import { authClient } from "@/lib/auth/client";

export function AccountSection({
  currentUser,
}: {
  currentUser: WorkspaceSettingsData["currentUser"];
}) {
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
      await navigate({ to: "/" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not sign out.");
      setSigningOut(false);
    }
  }

  return (
    <section aria-labelledby="settings-account-heading">
      <h2
        id="settings-account-heading"
        className="font-display text-lg font-semibold tracking-tight text-foreground"
      >
        Account
      </h2>
      <div className="mt-3 rounded-xl bg-surface-subtle p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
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
            </div>
          </div>
          <Button
            type="button"
            variant="secondary"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className="min-h-11 gap-2 self-start bg-muted px-4 text-sm text-foreground hover:bg-accent hover:text-destructive sm:min-h-10 sm:self-auto"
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
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1">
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
        </div>
      </div>
    </section>
  );
}
