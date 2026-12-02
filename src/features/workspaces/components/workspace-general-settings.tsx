"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  updateWorkspaceSettingsAction,
  type WorkspaceActionState,
} from "@/features/workspaces/actions";

const initialState: WorkspaceActionState = {};
const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;

export function WorkspaceGeneralSettings({
  canManage,
  workspace,
}: {
  canManage: boolean;
  workspace: {
    name: string;
    slug: string;
    timezone: string;
    brandColor: string;
    logo: string | null;
  };
}) {
  const [state, formAction, pending] = useActionState(updateWorkspaceSettingsAction, initialState);
  const [name, setName] = useState(workspace.name);
  const [timezone, setTimezone] = useState(workspace.timezone);
  const [brandColor, setBrandColor] = useState(workspace.brandColor);
  const [logo, setLogo] = useState(workspace.logo ?? "");
  const pickerValue = HEX_COLOR_PATTERN.test(brandColor) ? brandColor : "#2f6f4f";

  return (
    <section aria-labelledby="workspace-settings-heading" className="space-y-6">
      <div className="flex items-baseline justify-between gap-4 border-b border-border pb-4">
        <h2 id="workspace-settings-heading" className="text-base font-semibold tracking-tight">
          Workspace
        </h2>
        <span className="font-mono text-xs text-muted-foreground">{workspace.slug}</span>
      </div>

      {!canManage ? (
        <p className="text-sm text-muted-foreground">
          Only workspace owners can update workspace settings.
        </p>
      ) : null}

      <form action={formAction} className="max-w-lg space-y-5">
        <fieldset disabled={!canManage || pending} className="space-y-5 border-0 p-0">
          <legend className="sr-only">Workspace settings</legend>

          <div className="space-y-1.5">
            <Label htmlFor="workspace-name">Workspace name</Label>
            <Input
              id="workspace-name"
              name="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="workspace-timezone">Timezone</Label>
            <Input
              id="workspace-timezone"
              name="timezone"
              value={timezone}
              onChange={(event) => setTimezone(event.target.value)}
              maxLength={80}
              placeholder="UTC"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="workspace-brand-color">Brand color</Label>
            <div className="flex items-center gap-2">
              <label
                htmlFor="workspace-brand-picker"
                className="relative shrink-0 cursor-pointer rounded-md focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2"
              >
                <span
                  className="block size-9 rounded-md border border-input"
                  style={{ backgroundColor: pickerValue }}
                />
                <input
                  id="workspace-brand-picker"
                  type="color"
                  value={pickerValue}
                  onChange={(event) => setBrandColor(event.target.value)}
                  disabled={!canManage || pending}
                  aria-label="Brand color picker"
                  className="absolute inset-0 size-full cursor-pointer opacity-0"
                />
              </label>
              <Input
                id="workspace-brand-color"
                name="brandColor"
                value={brandColor}
                onChange={(event) => setBrandColor(event.target.value)}
                pattern="^#[0-9a-fA-F]{6}$"
                maxLength={7}
                required
                className="font-mono"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="workspace-logo">Logo URL</Label>
            <Input
              id="workspace-logo"
              name="logo"
              type="url"
              value={logo}
              onChange={(event) => setLogo(event.target.value)}
              placeholder="https://example.com/logo.png"
            />
          </div>
        </fieldset>

        {state.error ? (
          <p
            role="alert"
            className="border-l-2 border-destructive py-0.5 pl-3 text-sm text-destructive"
          >
            {state.error}
          </p>
        ) : null}

        {canManage ? (
          <div className="flex items-center gap-3">
            <Button type="submit" size="sm" disabled={pending}>
              {pending ? "Saving…" : "Save changes"}
            </Button>
            {state.savedAt ? (
              <output aria-live="polite" className="text-xs text-muted-foreground">
                Saved
              </output>
            ) : null}
          </div>
        ) : null}
      </form>
    </section>
  );
}
