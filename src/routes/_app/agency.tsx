import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, redirect, useNavigate, useRouter } from "@tanstack/react-router";
import { toast } from "sonner";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { CogniMascot } from "@/components/brand/cogni-mascot";
import {
  ArrowRight,
  Bot,
  Check,
  Copy,
  ExternalLink,
  FileUp,
  Globe,
  Loader2,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "@/components/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createClientDemoWorkspace,
  deleteClientWorkspace,
  getOnboardingStatus,
  listAgencyWorkspaces,
  promoteWorkspaceStatus,
  rerunWorkspaceOnboarding,
  type AgencyWorkspaceRow,
} from "@/features/agency/server-fn";
import { getAgentStudioData, publishAgent } from "@/features/agent/server-fn";
import { switchActiveWorkspace } from "@/features/auth/server-fn";
import type { OnboardingProgressState } from "@/features/onboarding/server/run-onboarding";
import { TRADE_VERTICALS, type TradeVertical, type WorkspaceStatus } from "@/lib/brand";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/agency")({
  beforeLoad: ({ context }) => {
    if (!context.appSession.isAdmin) {
      throw redirect({ to: "/inbox" });
    }
  },
  loader: async () => listAgencyWorkspaces(),
  component: AgencyPage,
});

const VERTICAL_LABEL: Record<TradeVertical, string> = {
  ROOFING: "Roofing",
  HVAC: "HVAC",
  PLUMBING: "Plumbing",
  ELECTRICAL: "Electrical",
  GENERAL_SERVICE: "Home Service",
};

const TRADE_OPTIONS = TRADE_VERTICALS.map((value) => ({
  value,
  label: VERTICAL_LABEL[value],
}));

const STATUS_LABEL: Record<WorkspaceStatus, string> = {
  DEMO: "Demo",
  LIVE: "Live",
  PAUSED: "Paused",
};

type PendingFile = {
  id: string;
  name: string;
  mimeType: string;
  base64: string;
};

type ActiveOnboardingJob = {
  workspaceId: string;
  workflowRunId: string;
  demoSlug: string;
  kind: "create" | "recrawl";
  status: string;
  progress: OnboardingProgressState | null;
  errorMessage: string | null;
};

async function copyToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    if (!ok) throw new Error("Copy failed");
  }
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIndex = result.indexOf(",");
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function AgencyPage() {
  const initialWorkspaces = Route.useLoaderData();
  const queryClient = useQueryClient();
  const router = useRouter();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [filterStatus, setFilterStatus] = useState<"ALL" | WorkspaceStatus>("ALL");
  const [composerOpen, setComposerOpen] = useState(initialWorkspaces.length <= 1);
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [tradeVertical, setTradeVertical] = useState<TradeVertical>("GENERAL_SERVICE");
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [isLiveSetupPending, setIsLiveSetupPending] = useState(false);
  const [activeJob, setActiveJob] = useState<ActiveOnboardingJob | null>(null);
  const [workspaceToDelete, setWorkspaceToDelete] = useState<AgencyWorkspaceRow | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyResetRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyResetRef.current !== null) window.clearTimeout(copyResetRef.current);
    };
  }, []);

  const { data: workspaces = initialWorkspaces } = useQuery({
    queryKey: ["agency", "workspaces"],
    queryFn: () => listAgencyWorkspaces(),
    initialData: initialWorkspaces,
  });

  useEffect(() => {
    if (!activeJob) return;
    if (activeJob.status === "COMPLETED" || activeJob.status === "FAILED") return;

    const timer = setInterval(() => {
      void getOnboardingStatus({
        data: {
          workspaceId: activeJob.workspaceId,
          workflowRunId: activeJob.workflowRunId,
        },
      })
        .then((res) => {
          setActiveJob((prev) =>
            prev && prev.workflowRunId === activeJob.workflowRunId
              ? {
                  ...prev,
                  demoSlug: res.demoSlug ?? prev.demoSlug,
                  status: res.status,
                  progress: res.progress,
                  errorMessage: res.errorMessage,
                }
              : prev,
          );
          if (res.status === "COMPLETED") {
            toast.success(
              activeJob.kind === "recrawl" ? "Site re-crawled." : "Demo agent is ready.",
            );
            void queryClient.invalidateQueries({ queryKey: ["agency", "workspaces"] });
            void router.invalidate();
          } else if (res.status === "FAILED") {
            toast.error(
              res.errorMessage ||
                (activeJob.kind === "recrawl" ? "Re-crawl failed." : "Onboarding failed."),
            );
          }
        })
        .catch(() => {
          // Retry next interval.
        });
    }, 1_500);

    return () => clearInterval(timer);
  }, [activeJob, queryClient, router]);

  const filtered = workspaces.filter((ws) =>
    filterStatus === "ALL" ? true : ws.status === filterStatus,
  );

  async function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    if (selected.length === 0) return;

    const remainingSlots = Math.max(0, 3 - pendingFiles.length);
    const next: PendingFile[] = [];
    for (const file of selected.slice(0, remainingSlots)) {
      if (file.size > 4 * 1024 * 1024) {
        toast.error(`${file.name} exceeds 4 MB.`);
        continue;
      }
      const mimeType =
        file.type ||
        (file.name.toLowerCase().endsWith(".pdf")
          ? "application/pdf"
          : file.name.toLowerCase().endsWith(".docx")
            ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            : "text/plain");
      const base64 = await readFileAsBase64(file);
      next.push({
        id: crypto.randomUUID(),
        name: file.name,
        mimeType,
        base64,
      });
    }

    setPendingFiles((prev) => [...prev, ...next]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleCreateDemo(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedUrl = websiteUrl.trim();
    if (!trimmedUrl) return;

    setIsCreating(true);
    try {
      const result = await createClientDemoWorkspace({
        data: {
          websiteUrl: trimmedUrl,
          businessName: businessName.trim() || undefined,
          tradeVertical,
          files: pendingFiles.map((f) => ({
            name: f.name,
            mimeType: f.mimeType,
            base64: f.base64,
          })),
        },
      });

      setWebsiteUrl("");
      setBusinessName("");
      setTradeVertical("GENERAL_SERVICE");
      setPendingFiles([]);
      setComposerOpen(false);

      if (result.mode === "inline") {
        setActiveJob({
          workspaceId: result.workspaceId,
          workflowRunId: result.workflowRunId,
          demoSlug: result.demoSlug,
          kind: "create",
          status: "COMPLETED",
          progress: result.progress,
          errorMessage: null,
        });
        toast.success("Demo agent is ready.");
      } else {
        setActiveJob({
          workspaceId: result.workspaceId,
          workflowRunId: result.workflowRunId,
          demoSlug: result.demoSlug,
          kind: "create",
          status: "QUEUED",
          progress: null,
          errorMessage: null,
        });
      }

      await queryClient.invalidateQueries({ queryKey: ["agency", "workspaces"] });
      await router.invalidate();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not build demo.");
    } finally {
      setIsCreating(false);
    }
  }

  async function handleCopyDemo(copyKey: string, demoSlug: string | null) {
    if (!demoSlug) return;
    const url = `${window.location.origin}/demo/${demoSlug}`;
    try {
      await copyToClipboard(url);
      setCopiedKey(copyKey);
      if (copyResetRef.current !== null) window.clearTimeout(copyResetRef.current);
      copyResetRef.current = window.setTimeout(() => setCopiedKey(null), 1600);
      toast.success("Demo link copied.");
    } catch {
      toast.error("Could not copy link.");
    }
  }

  async function handleManage(workspaceId: string) {
    try {
      await switchActiveWorkspace({ data: { workspaceId } });
      await router.invalidate();
      await navigate({ to: "/inbox" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not open workspace.");
    }
  }

  async function handleOpenAgent(workspaceId: string) {
    try {
      await switchActiveWorkspace({ data: { workspaceId } });
      await router.invalidate();
      await navigate({ to: "/agent" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not open agent.");
    }
  }

  async function handleGoLiveAndSetup(workspaceId: string) {
    if (isLiveSetupPending) return;
    setIsLiveSetupPending(true);
    try {
      const current = workspaces.find((ws) => ws.id === workspaceId);
      if (!current || current.status !== "LIVE") {
        await promoteWorkspaceStatus({ data: { workspaceId, status: "LIVE" } });
      }
      await switchActiveWorkspace({ data: { workspaceId } });
      let publishedVersion: number | null = null;
      try {
        const studio = await getAgentStudioData();
        if (!studio.publication.current || studio.publication.hasUnpublishedChanges) {
          const published = await publishAgent();
          publishedVersion = published.version;
        } else {
          publishedVersion = studio.publication.current.version;
        }
      } catch {
        // The studio opens with a publish action if auto-publish fails.
      }
      await queryClient.invalidateQueries({ queryKey: ["agency", "workspaces"] });
      queryClient.removeQueries({ queryKey: ["agent"] });
      await router.invalidate();
      toast.success(
        publishedVersion
          ? `Live and published v${publishedVersion}.`
          : "Workspace live. Publish to enable the embed.",
      );
      await navigate({ to: "/agent" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not open agent setup.");
    } finally {
      setIsLiveSetupPending(false);
    }
  }

  async function handleStatusChange(workspaceId: string, status: WorkspaceStatus) {
    try {
      await promoteWorkspaceStatus({ data: { workspaceId, status } });
      await queryClient.invalidateQueries({ queryKey: ["agency", "workspaces"] });
      await router.invalidate();
      toast.success(`Marked ${STATUS_LABEL[status]}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update status.");
    }
  }

  async function handleRecrawl(workspaceId: string, demoSlug: string | null) {
    try {
      const result = await rerunWorkspaceOnboarding({ data: { workspaceId } });
      setActiveJob({
        workspaceId,
        workflowRunId: result.workflowRunId,
        demoSlug: demoSlug ?? "",
        kind: "recrawl",
        status: result.mode === "inline" ? "COMPLETED" : "QUEUED",
        progress: result.progress,
        errorMessage: null,
      });
      await queryClient.invalidateQueries({ queryKey: ["agency", "workspaces"] });
      if (result.mode === "inline") {
        toast.success("Site re-crawled.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not re-crawl site.");
    }
  }

  async function handleDelete(workspace: AgencyWorkspaceRow) {
    if (isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteClientWorkspace({ data: { workspaceId: workspace.id } });
      await queryClient.invalidateQueries({ queryKey: ["agency", "workspaces"] });
      await router.invalidate();
      toast.success("Client removed.");
      setWorkspaceToDelete(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete client.");
    } finally {
      setIsDeleting(false);
    }
  }

  const progressPercent =
    activeJob?.status === "COMPLETED"
      ? 100
      : activeJob?.progress
        ? Math.round(
            (activeJob.progress.stepIndex / Math.max(1, activeJob.progress.totalSteps)) * 100,
          )
        : 12;
  const jobRunning = Boolean(
    activeJob && activeJob.status !== "COMPLETED" && activeJob.status !== "FAILED",
  );
  const isCopied = (key: string) => copiedKey === key;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">Agency</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/onboarding"
            search={{ new: true }}
            className={buttonVariants({
              variant: "secondary",
              className: "min-h-11 gap-2 rounded-xl px-4 sm:min-h-9",
            })}
          >
            Guided setup
          </Link>
          <Button
            type="button"
            className="min-h-11 gap-2 rounded-xl px-4 sm:min-h-9"
            onClick={() => setComposerOpen((open) => !open)}
          >
            <Plus className="size-4" />
            New client
          </Button>
        </div>
      </div>

      {/* Inline New Client URL Onboarding Drawer */}
      {composerOpen && (
        <form
          onSubmit={(event) => void handleCreateDemo(event)}
          className="mt-5 space-y-3 rounded-2xl bg-surface-subtle p-4 sm:p-5"
        >
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px_170px]">
            <Input
              type="text"
              inputMode="url"
              autoComplete="url"
              autoCapitalize="none"
              spellCheck={false}
              required
              placeholder="https://client-website.com"
              value={websiteUrl}
              onChange={(event) => setWebsiteUrl(event.target.value)}
              aria-label="Website URL"
              className="h-11 min-h-11 rounded-xl bg-background px-3.5 text-base text-foreground sm:text-sm md:h-11 md:text-sm"
            />
            <Input
              type="text"
              autoComplete="organization"
              placeholder="Business name (optional)"
              value={businessName}
              onChange={(event) => setBusinessName(event.target.value)}
              aria-label="Business name"
              className="h-11 min-h-11 rounded-xl bg-background px-3.5 text-base text-foreground sm:text-sm md:h-11 md:text-sm"
            />
            <Select
              value={tradeVertical}
              items={TRADE_OPTIONS}
              onValueChange={(value) => {
                if (typeof value === "string") setTradeVertical(value as TradeVertical);
              }}
            >
              <SelectTrigger
                aria-label="Trade"
                className="h-11 w-full min-w-0 rounded-xl border-0 bg-background px-3.5 text-base shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-11 sm:text-sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-xl bg-popover shadow-none ring-0">
                {TRADE_OPTIONS.map((option) => (
                  <SelectItem
                    key={option.value}
                    value={option.value}
                    className="min-h-11 sm:min-h-9"
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                onChange={(event) => void handleFileSelect(event)}
                className="hidden"
              />
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 gap-2 rounded-xl bg-background px-3 text-sm text-foreground hover:bg-muted sm:min-h-9"
                onClick={() => fileInputRef.current?.click()}
                disabled={pendingFiles.length >= 3}
              >
                <FileUp className="size-4" />
                Attach docs
              </Button>
              {pendingFiles.map((file) => (
                <span
                  key={file.id}
                  className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-muted pr-0.5 pl-2.5 text-xs font-medium text-foreground sm:min-h-9"
                >
                  <span className="max-w-36 truncate">{file.name}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${file.name}`}
                    onClick={() =>
                      setPendingFiles((prev) => prev.filter((item) => item.id !== file.id))
                    }
                    className="size-11 min-h-11 min-w-11 rounded-lg text-muted-foreground hover:bg-background hover:text-foreground sm:size-7 sm:min-h-7 sm:min-w-7"
                  >
                    <X className="size-3.5" />
                  </Button>
                </span>
              ))}
            </div>

            <Button
              type="submit"
              disabled={isCreating || !websiteUrl.trim()}
              className="min-h-11 gap-2 rounded-xl px-5 sm:min-h-9"
            >
              {isCreating ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Building
                </>
              ) : (
                "Build demo"
              )}
            </Button>
          </div>
        </form>
      )}

      {/* Live Onboarding Progress Strip */}
      {activeJob && (
        <div className="mt-4 rounded-2xl bg-surface-subtle px-4 py-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-2.5">
              <CogniMascot
                size={24}
                mood={
                  activeJob.status === "COMPLETED"
                    ? "happy"
                    : activeJob.status === "FAILED"
                      ? "idle"
                      : "thinking"
                }
                trackCursor={false}
              />
              <div className="min-w-0">
                <output
                  aria-live="polite"
                  className="block truncate text-sm font-medium text-foreground"
                >
                  {activeJob.status === "COMPLETED"
                    ? activeJob.kind === "recrawl"
                      ? "Site re-crawled"
                      : "Demo ready"
                    : activeJob.status === "FAILED"
                      ? activeJob.errorMessage ||
                        (activeJob.kind === "recrawl" ? "Re-crawl failed" : "Build failed")
                      : activeJob.progress?.label ||
                        (activeJob.kind === "recrawl" ? "Starting re-crawl" : "Starting crawl")}
                </output>
                {(activeJob.status === "COMPLETED" || activeJob.progress) && (
                  <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                    {activeJob.progress?.pagesCrawled ?? 0} pages ·{" "}
                    {activeJob.progress?.chunksIndexed ?? 0} chunks ·{" "}
                    {activeJob.progress?.qaPairsCreated ?? 0} Q&As
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
              {activeJob.status === "COMPLETED" && activeJob.demoSlug && (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-11 gap-1.5 rounded-xl bg-background px-3 text-xs font-medium text-foreground hover:bg-muted sm:min-h-9"
                    onClick={() => void handleCopyDemo("strip", activeJob.demoSlug)}
                  >
                    {isCopied("strip") ? (
                      <Check className="size-3.5 text-primary" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                    {isCopied("strip") ? "Copied" : "Copy demo link"}
                  </Button>
                  <a
                    href={`/demo/${activeJob.demoSlug}`}
                    target="_blank"
                    rel="noreferrer"
                    className={cn(
                      buttonVariants({ variant: "ghost", size: "sm" }),
                      "min-h-11 gap-1.5 rounded-xl bg-background px-3 text-xs font-medium text-foreground hover:bg-muted sm:min-h-9",
                    )}
                  >
                    <ExternalLink className="size-3.5" />
                    Open demo
                  </a>
                </>
              )}
              {activeJob.status === "COMPLETED" && (
                <Button
                  type="button"
                  disabled={isLiveSetupPending}
                  onClick={() => void handleGoLiveAndSetup(activeJob.workspaceId)}
                  className="min-h-11 gap-1.5 rounded-xl px-3.5 text-xs font-medium sm:min-h-9"
                >
                  {isLiveSetupPending ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <ArrowRight className="size-3.5" />
                  )}
                  Go live & set up embed
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Dismiss progress"
                onClick={() => setActiveJob(null)}
                className="size-11 min-h-11 min-w-11 rounded-lg text-muted-foreground hover:bg-background hover:text-foreground sm:size-9 sm:min-h-9 sm:min-w-9"
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>

          {jobRunning && (
            <progress
              aria-label="Onboarding progress"
              value={progressPercent}
              max={100}
              className="mt-2.5 h-1.5 w-full appearance-none overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary"
            />
          )}
        </div>
      )}

      {/* Status Filter Tabs */}
      <div className="mt-6 flex items-center gap-1 overflow-x-auto pb-1">
        {(["ALL", "DEMO", "LIVE", "PAUSED"] as const).map((status) => {
          const active = filterStatus === status;
          const label = status === "ALL" ? `All (${workspaces.length})` : STATUS_LABEL[status];
          return (
            <Button
              key={status}
              type="button"
              variant="ghost"
              size="sm"
              aria-pressed={active}
              onClick={() => setFilterStatus(status)}
              className={cn(
                "min-h-11 shrink-0 rounded-lg px-3 text-sm font-medium sm:min-h-8 sm:text-xs",
                active
                  ? "bg-accent text-foreground hover:bg-accent"
                  : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground",
              )}
            >
              {label}
            </Button>
          );
        })}
      </div>

      {/* Client Rows */}
      <div className="mt-3 space-y-1.5">
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-surface-subtle px-5 py-10 text-center text-sm text-muted-foreground">
            {workspaces.length === 0 ? "No clients yet." : "No clients."}
          </div>
        ) : (
          filtered.map((ws) => {
            const host = (() => {
              if (!ws.websiteUrl) return null;
              try {
                return new URL(ws.websiteUrl).hostname.replace(/^www\./i, "");
              } catch {
                return ws.websiteUrl;
              }
            })();

            return (
              <div
                key={ws.id}
                className="flex flex-col gap-3 rounded-2xl px-3 py-3 transition-[background-color] duration-150 ease-out hover:bg-surface-subtle sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <ClientAvatar
                    seed={ws.avatarSeed || ws.slug}
                    imageUrl={ws.logo}
                    alt={ws.name}
                    size={38}
                    variant="bauhaus"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-foreground">
                        {ws.name}
                      </span>
                      <span
                        className={cn(
                          "rounded-md px-2 py-0.5 text-[11px] font-medium",
                          ws.status === "LIVE"
                            ? "bg-primary/12 text-primary"
                            : ws.status === "PAUSED"
                              ? "bg-muted text-muted-foreground"
                              : "bg-accent text-foreground",
                        )}
                      >
                        {STATUS_LABEL[ws.status]}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      <span>{VERTICAL_LABEL[ws.tradeVertical]}</span>
                      {host && (
                        <span className="inline-flex items-center gap-1">
                          <Globe className="size-3" />
                          {host}
                        </span>
                      )}
                      <span className="tabular-nums">
                        {ws.readySourceCount} sources · {ws.conversationCount} chats ·{" "}
                        {ws.leadCount} leads
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                  {ws.demoSlug && (
                    <>
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-11 gap-1.5 rounded-xl px-2.5 text-xs font-medium text-muted-foreground hover:bg-background hover:text-foreground sm:min-h-9"
                        onClick={() => void handleCopyDemo(`row:${ws.id}`, ws.demoSlug)}
                      >
                        {isCopied(`row:${ws.id}`) ? (
                          <Check className="size-3.5 text-primary" />
                        ) : (
                          <Copy className="size-3.5" />
                        )}
                        {isCopied(`row:${ws.id}`) ? "Copied" : "Copy demo"}
                      </Button>
                      <a
                        href={`/demo/${ws.demoSlug}`}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Open ${ws.name} demo`}
                        className={cn(
                          buttonVariants({ variant: "ghost", size: "icon" }),
                          "size-11 min-h-11 min-w-11 rounded-xl text-muted-foreground hover:bg-background hover:text-foreground sm:size-9 sm:min-h-9 sm:min-w-9",
                        )}
                      >
                        <ExternalLink className="size-3.5" />
                      </a>
                    </>
                  )}

                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-11 gap-1.5 rounded-xl bg-muted px-3 text-xs font-medium text-foreground hover:bg-accent sm:min-h-9"
                    onClick={() => void handleOpenAgent(ws.id)}
                  >
                    <Bot className="size-3.5" />
                    Agent
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    className={cn(
                      "min-h-11 rounded-xl px-3 text-xs font-medium sm:min-h-9",
                      ws.status === "LIVE"
                        ? "text-muted-foreground hover:bg-background hover:text-foreground"
                        : "bg-primary text-primary-foreground hover:bg-primary hover:opacity-90",
                    )}
                    onClick={() =>
                      void handleStatusChange(ws.id, ws.status === "LIVE" ? "PAUSED" : "LIVE")
                    }
                  >
                    {ws.status === "LIVE" ? "Pause" : "Go live"}
                  </Button>

                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <button
                          type="button"
                          aria-label={`${ws.name} actions`}
                          className={cn(
                            buttonVariants({ variant: "ghost", size: "icon" }),
                            "size-11 min-h-11 min-w-11 rounded-xl text-muted-foreground hover:bg-background hover:text-foreground sm:size-9 sm:min-h-9 sm:min-w-9",
                          )}
                        >
                          <MoreHorizontal className="size-4" />
                        </button>
                      }
                    />
                    <DropdownMenuContent
                      align="end"
                      className="w-44 border-0 bg-popover shadow-none ring-0"
                    >
                      <DropdownMenuItem
                        className="min-h-11 sm:min-h-9"
                        onClick={() => void handleManage(ws.id)}
                      >
                        <ArrowRight className="mr-2 size-4" />
                        Manage
                      </DropdownMenuItem>
                      {ws.websiteUrl && (
                        <DropdownMenuItem
                          className="min-h-11 sm:min-h-9"
                          disabled={jobRunning && activeJob?.workspaceId === ws.id}
                          onClick={() => void handleRecrawl(ws.id, ws.demoSlug)}
                        >
                          <RefreshCw className="mr-2 size-4" />
                          Re-crawl
                        </DropdownMenuItem>
                      )}
                      {ws.status !== "DEMO" && (
                        <DropdownMenuItem
                          className="min-h-11 sm:min-h-9"
                          onClick={() => void handleStatusChange(ws.id, "DEMO")}
                        >
                          Set demo
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator className="bg-accent" />
                      <DropdownMenuItem
                        className="min-h-11 text-destructive focus:text-destructive sm:min-h-9"
                        onClick={() => setWorkspaceToDelete(ws)}
                      >
                        <Trash2 className="mr-2 size-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            );
          })
        )}
      </div>
      <ConfirmDialog
        open={workspaceToDelete !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setWorkspaceToDelete(null);
        }}
        title={workspaceToDelete ? `Delete ${workspaceToDelete.name}?` : "Delete client?"}
        description="Removes the client workspace, knowledge, and conversations."
        confirmLabel="Delete"
        pending={isDeleting}
        destructive
        onConfirm={() => {
          if (workspaceToDelete) void handleDelete(workspaceToDelete);
        }}
      />
    </div>
  );
}
