"use client";

import { useState } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { generateUserAvatarUrl } from "@/lib/avatar-generator";
import { authClient } from "@/lib/auth/client";

function getInitials(name: string, email: string) {
  const label = name.trim() || email;
  return label
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function ProfileSettings({
  user,
  role,
}: {
  user: {
    name: string;
    email: string;
    image: string | null;
  };
  role: "OWNER" | "MEMBER";
}) {
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut() {
    setSigningOut(true);
    setError(null);
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setError("Could not sign out. Try again.");
        setSigningOut(false);
        return;
      }
      window.location.assign("/");
    } catch {
      setError("Could not sign out. Try again.");
      setSigningOut(false);
    }
  }

  return (
    <section aria-labelledby="profile-settings-heading" className="space-y-6">
      <div className="border-b border-border pb-4">
        <h2 id="profile-settings-heading" className="text-base font-semibold tracking-tight">
          Profile
        </h2>
      </div>

      <div className="flex items-center gap-4">
        <Avatar className="size-12 shrink-0">
          <AvatarImage src={user.image || generateUserAvatarUrl(user.email)} alt="" />
          <AvatarFallback>{getInitials(user.name, user.email)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">{user.name || user.email}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
      </div>

      <dl className="divide-y divide-border border-y border-border text-sm">
        <div className="flex items-center justify-between gap-4 py-3">
          <dt className="text-muted-foreground">Role</dt>
          <dd className="font-medium text-foreground">{role === "OWNER" ? "Owner" : "Member"}</dd>
        </div>
      </dl>

      {error ? (
        <p
          role="alert"
          className="border-l-2 border-destructive py-0.5 pl-3 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}

      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={signingOut}
          onClick={() => void handleSignOut()}
        >
          {signingOut ? "Signing out…" : "Sign out"}
        </Button>
      </div>
    </section>
  );
}
