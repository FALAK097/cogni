"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { Copy, Loader2, Trash2, UserPlus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  formatShortDate,
  normalizeRoleValue,
  roleLabel,
  type WorkspaceRole,
} from "@/features/settings/constants";
import {
  changeMemberRole,
  inviteMember,
  removeMember,
  revokeInvite,
  type WorkspaceInviteRow,
  type WorkspaceMemberRow,
  type WorkspaceSettingsData,
} from "@/features/settings/server-fn";
import { cn } from "@/lib/utils";

const INPUT_CLASS =
  "h-11 min-h-11 w-full rounded-lg bg-muted px-3 text-base text-foreground placeholder:text-muted-foreground sm:text-sm";
const ROLE_OPTIONS = [
  { value: "MEMBER", label: "Member" },
  { value: "OWNER", label: "Owner" },
] as const;
const ROLE_PILL_CLASS =
  "rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground";

export function TeamSection({ data }: { data: WorkspaceSettingsData }) {
  const queryClient = useQueryClient();
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>("MEMBER");
  const [createdInvite, setCreatedInvite] = useState<{
    id: string;
    email: string;
    url: string;
  } | null>(null);
  const [memberToRemove, setMemberToRemove] = useState<WorkspaceMemberRow | null>(null);
  const [inviteToRevoke, setInviteToRevoke] = useState<WorkspaceInviteRow | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["settings", "workspace"] });

  const roleMutation = useMutation({
    mutationFn: (input: { memberId: string; role: WorkspaceRole }) =>
      changeMemberRole({ data: input }),
    onMutate: async ({ memberId, role }) => {
      await queryClient.cancelQueries({ queryKey: ["settings", "workspace"] });
      const previous = queryClient.getQueryData<WorkspaceSettingsData>(["settings", "workspace"]);
      if (previous) {
        queryClient.setQueryData<WorkspaceSettingsData>(["settings", "workspace"], {
          ...previous,
          members: previous.members.map((member) =>
            member.id === memberId ? { ...member, role } : member,
          ),
        });
      }
      return { previous };
    },
    onSuccess: async () => {
      toast.success("Role updated.");
      await refresh();
    },
    onError: async (error, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData<WorkspaceSettingsData>(
          ["settings", "workspace"],
          context.previous,
        );
      }
      toast.error(error instanceof Error ? error.message : "Could not update role.");
      await refresh();
    },
  });

  const removeMutation = useMutation({
    mutationFn: (memberId: string) => removeMember({ data: { memberId } }),
    onSuccess: async () => {
      setMemberToRemove(null);
      toast.success("Member removed.");
      await refresh();
    },
    onError: async (error) => {
      setMemberToRemove(null);
      toast.error(error instanceof Error ? error.message : "Could not remove member.");
      await refresh();
    },
  });

  const inviteMutation = useMutation({
    mutationFn: (input: { email: string; role: WorkspaceRole }) => inviteMember({ data: input }),
    onSuccess: async (result) => {
      setInviteEmail("");
      setInviteRole("MEMBER");
      setCreatedInvite({
        id: result.invite.id,
        email: result.invite.email,
        url: `${window.location.origin}${result.invite.invitePath}`,
      });
      toast.success(
        result.emailSent
          ? "Invite email sent."
          : "Invite created. Share the link below to add your teammate.",
      );
      await refresh();
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not create invite.");
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (inviteId: string) => revokeInvite({ data: { inviteId } }),
    onSuccess: async (_, inviteId) => {
      setCreatedInvite((previous) => (previous?.id === inviteId ? null : previous));
      setInviteToRevoke(null);
      toast.success("Invite revoked.");
      await refresh();
    },
    onError: (error) => {
      setInviteToRevoke(null);
      toast.error(error instanceof Error ? error.message : "Could not revoke invite.");
    },
  });

  async function copyInviteLink(invitePath: string) {
    const url = `${window.location.origin}${invitePath}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Invite link copied.");
    } catch {
      toast.error("Could not copy link.");
    }
  }

  async function copyUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Invite link copied.");
    } catch {
      toast.error("Could not copy link.");
    }
  }

  function handleInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = inviteEmail.trim();
    if (!email) return;
    inviteMutation.mutate({ email, role: inviteRole });
  }

  return (
    <section aria-labelledby="settings-team-heading">
      <h2
        id="settings-team-heading"
        className="font-display text-base font-semibold tracking-tight text-foreground"
      >
        Members
      </h2>

      <div className="mt-3 rounded-xl bg-surface-subtle p-4 sm:p-5">
        <div className="-mx-2 space-y-0.5">
          {data.members.map((member) => {
            const isSelf = member.id === data.membershipId;
            return (
              <div
                key={member.id}
                className="flex flex-col gap-2 rounded-lg px-2 py-2.5 transition-[background-color] duration-150 ease-out hover:bg-muted sm:flex-row sm:items-center sm:justify-between sm:gap-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <ClientAvatar
                    seed={member.email}
                    imageUrl={member.image}
                    alt={member.name}
                    size={32}
                    variant="profiles"
                    shape="circle"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-foreground">
                        {member.name}
                      </span>
                      {isSelf && <span className={ROLE_PILL_CLASS}>You</span>}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">{member.email}</div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1 self-end sm:self-auto">
                  {data.canManage ? (
                    <>
                      <Select
                        value={normalizeRoleValue(member.role)}
                        items={ROLE_OPTIONS}
                        disabled={isSelf || roleMutation.isPending}
                        onValueChange={(next) => {
                          if (next !== "MEMBER" && next !== "OWNER") return;
                          const current = normalizeRoleValue(member.role);
                          if (next === current) return;
                          roleMutation.mutate({ memberId: member.id, role: next });
                        }}
                      >
                        <SelectTrigger
                          aria-label={`Role for ${member.name}`}
                          size="sm"
                          className="h-11 min-w-28 rounded-lg border-0 bg-muted px-3 text-base shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=sm]:h-11 sm:h-9 sm:text-xs"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-lg bg-muted ring-0">
                          {ROLE_OPTIONS.map((option) => (
                            <SelectItem
                              key={option.value}
                              value={option.value}
                              className="focus:bg-foreground/10 focus:text-foreground"
                            >
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {!isSelf && (
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Remove ${member.name}`}
                                disabled={roleMutation.isPending}
                                onClick={() => setMemberToRemove(member)}
                                className="size-11 text-muted-foreground hover:bg-muted hover:text-destructive sm:size-9"
                              >
                                <Trash2 className="size-4" aria-hidden="true" />
                              </Button>
                            }
                          />
                          <TooltipContent side="top">Remove member</TooltipContent>
                        </Tooltip>
                      )}
                    </>
                  ) : (
                    <span className={ROLE_PILL_CLASS}>{roleLabel(member.role)}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {data.canManage && (
          <div className="mt-5">
            <h3 className="text-xs font-medium text-muted-foreground">Invite member</h3>
            <form onSubmit={handleInvite} className="mt-2 flex flex-col gap-2 sm:flex-row">
              <Input
                type="email"
                required
                autoComplete="off"
                value={inviteEmail}
                onChange={(event) => setInviteEmail(event.target.value)}
                placeholder="name@company.com"
                aria-label="Invite email"
                className={cn(INPUT_CLASS, "min-w-0 flex-1")}
              />
              <Select
                value={inviteRole}
                items={ROLE_OPTIONS}
                onValueChange={(next) => {
                  if (next === "MEMBER" || next === "OWNER") setInviteRole(next);
                }}
              >
                <SelectTrigger
                  aria-label="Invite role"
                  className="h-11 w-full min-w-0 rounded-lg border-0 bg-muted px-3 text-base shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-11 sm:w-32 sm:text-sm"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-lg bg-muted ring-0">
                  {ROLE_OPTIONS.map((option) => (
                    <SelectItem
                      key={option.value}
                      value={option.value}
                      className="focus:bg-foreground/10 focus:text-foreground"
                    >
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="submit"
                disabled={inviteMutation.isPending || !inviteEmail.trim()}
                className="min-h-11 gap-2 px-4 text-sm sm:min-h-11"
              >
                {inviteMutation.isPending ? (
                  <Loader2
                    className="size-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                ) : (
                  <UserPlus className="size-4" aria-hidden="true" />
                )}
                Invite
              </Button>
            </form>

            {createdInvite && (
              <div className="mt-2 flex flex-col gap-2 rounded-lg bg-muted px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-muted-foreground">
                    Invite link for {createdInvite.email}
                  </div>
                  <div
                    className="truncate font-mono text-xs text-foreground"
                    title={createdInvite.url}
                  >
                    {createdInvite.url}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1 self-end sm:self-auto">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => void copyUrl(createdInvite.url)}
                    className="min-h-11 gap-1.5 bg-background px-3 text-xs font-medium text-foreground hover:bg-accent sm:min-h-9"
                  >
                    <Copy className="size-3.5" aria-hidden="true" />
                    Copy link
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label="Dismiss invite link"
                    onClick={() => setCreatedInvite(null)}
                    className="min-h-11 px-2.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground sm:min-h-9"
                  >
                    Dismiss
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {data.canManage && (
          <div className="mt-5">
            <h3 className="text-xs font-medium text-muted-foreground">Pending invites</h3>
            {data.invites.length === 0 ? (
              <p className="mt-2 text-xs text-muted-foreground">No pending invites.</p>
            ) : (
              <div className="-mx-2 mt-1 space-y-0.5">
                {data.invites.map((invite) => (
                  <div
                    key={invite.id}
                    className="flex flex-col gap-2 rounded-lg px-2 py-2.5 transition-[background-color] duration-150 ease-out hover:bg-muted sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">
                        {invite.email}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {roleLabel(invite.role)} · Expires {formatShortDate(invite.expiresAt)}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 self-end sm:self-auto">
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Copy invite link for ${invite.email}`}
                              onClick={() => void copyInviteLink(invite.invitePath)}
                              className="size-11 text-muted-foreground hover:bg-muted hover:text-foreground sm:size-9"
                            >
                              <Copy className="size-4" aria-hidden="true" />
                            </Button>
                          }
                        />
                        <TooltipContent side="top">Copy invite link</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Revoke invite for ${invite.email}`}
                              disabled={revokeMutation.isPending}
                              onClick={() => setInviteToRevoke(invite)}
                              className="size-11 text-muted-foreground hover:bg-muted hover:text-destructive sm:size-9"
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </Button>
                          }
                        />
                        <TooltipContent side="top">Revoke invite</TooltipContent>
                      </Tooltip>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={memberToRemove !== null}
        onOpenChange={(open) => {
          if (!open) setMemberToRemove(null);
        }}
        title={memberToRemove ? `Remove ${memberToRemove.name}?` : "Remove member?"}
        description="They will lose access to this workspace."
        confirmLabel="Remove"
        destructive
        pending={removeMutation.isPending}
        onConfirm={() => {
          if (memberToRemove) removeMutation.mutate(memberToRemove.id);
        }}
      />
      <ConfirmDialog
        open={inviteToRevoke !== null}
        onOpenChange={(open) => {
          if (!open) setInviteToRevoke(null);
        }}
        title="Revoke this invite?"
        description={
          inviteToRevoke
            ? `${inviteToRevoke.email} will no longer be able to join with this link.`
            : "This invite link will stop working."
        }
        confirmLabel="Revoke"
        destructive
        pending={revokeMutation.isPending}
        onConfirm={() => {
          if (inviteToRevoke) revokeMutation.mutate(inviteToRevoke.id);
        }}
      />
    </section>
  );
}
