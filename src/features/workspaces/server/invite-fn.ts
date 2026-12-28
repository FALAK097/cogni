import { createServerFn } from "@tanstack/react-start";
import { setCookie } from "@tanstack/react-start/server";
import { z } from "zod";

import { requireAuth } from "@/lib/auth/dashboard-context";
import { getDb } from "@/lib/db/client";
import {
  acceptWorkspaceInviteMembership,
  getWorkspaceInviteByToken,
} from "@/features/workspaces/server/members";

const tokenSchema = z.object({ token: z.string().trim().min(1).max(128) });

export type InvitePreview = {
  workspaceName: string;
  email: string;
  role: string;
  expiresAt: string;
};

export const getInvitePreview = createServerFn({ method: "GET" })
  .validator(tokenSchema)
  .handler(async ({ data }): Promise<InvitePreview | null> => {
    const invite = await getWorkspaceInviteByToken(getDb(), data.token);
    if (!invite || invite.acceptedAt || new Date(invite.expiresAt).getTime() <= Date.now()) {
      return null;
    }
    return {
      workspaceName: invite.workspace.name,
      email: invite.email,
      role: invite.role,
      expiresAt: invite.expiresAt,
    };
  });

export const acceptInvite = createServerFn({ method: "POST" })
  .validator(tokenSchema)
  .handler(async ({ data }) => {
    const session = await requireAuth();
    const db = getDb();
    const invite = await getWorkspaceInviteByToken(db, data.token);
    if (!invite || invite.acceptedAt || new Date(invite.expiresAt).getTime() <= Date.now()) {
      throw new Error("This invitation is invalid or expired.");
    }
    const email = session.user.email.trim().toLowerCase();
    if (invite.email.trim().toLowerCase() !== email) {
      throw new Error("Sign in with the email address that received this invitation.");
    }
    const accepted = await acceptWorkspaceInviteMembership(db, {
      inviteId: invite.id,
      workspaceId: invite.workspaceId,
      userId: session.user.id,
      email,
      acceptedAt: new Date().toISOString(),
    });
    if (!accepted) throw new Error("This invitation is invalid or expired.");
    setCookie("active_workspace_id", invite.workspaceId, {
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return { ok: true, workspaceId: invite.workspaceId };
  });
