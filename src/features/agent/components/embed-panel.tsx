import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { checkInstallation } from "@/features/agent/server-fn";
import { toast } from "sonner";

import { Check, Copy, ExternalLink } from "@/components/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function EmbedPanel({
  appHost,
  publicKey,
  demoSlug,
  currentVersion,
  domains,
  enabled,
}: {
  appHost: string;
  publicKey: string;
  demoSlug: string | null;
  currentVersion: number | null;
  domains: string[];
  enabled: boolean;
}) {
  const domainsCount = domains.length;
  const site = domains.find((domain) => !domain.startsWith("*."));
  const link = site
    ? `https://${appHost}/embed/${encodeURIComponent(publicKey)}?hostname=${encodeURIComponent(site)}`
    : null;
  const status = useQuery({
    queryKey: ["installation", publicKey, currentVersion, domains, enabled],
    queryFn: () => checkInstallation(),
    enabled: !!currentVersion && enabled && domainsCount > 0,
    staleTime: 0,
  });
  const [copied, setCopied] = useState(false);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
    };
  }, []);

  const snippet = `<script src="https://${appHost}/loader.js" data-key="${publicKey}" async></script>`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = window.setTimeout(() => setCopied(false), 1600);
      toast.success(
        currentVersion ? "Embed snippet copied." : "Snippet copied. Publish to enable.",
      );
    } catch {
      toast.error("Could not copy snippet.");
    }
  }

  const linkClass = cn(
    buttonVariants({ variant: "ghost", size: "sm" }),
    "min-h-11 gap-1.5 rounded-xl bg-background px-3 text-xs font-medium text-foreground hover:bg-muted sm:min-h-9",
  );

  return (
    <section
      aria-labelledby="agent-embed-heading"
      className="space-y-3 rounded-2xl bg-surface-subtle p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="agent-embed-heading" className="font-display text-sm font-semibold text-foreground">
          Embed
        </h2>
        <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
          {currentVersion ? `Published v${currentVersion}` : "Not published"}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <output>
          {!currentVersion
            ? "Not published"
            : !enabled
              ? "Widget disabled"
              : !domainsCount
                ? "Save an authorized domain"
                : status.isError
                  ? "Installation check failed"
                  : status.isPending
                    ? "Checking installation…"
                    : status.data
                      ? `${status.data.conversation ? "Conversation received" : "Script detected"} · ${status.data.hostname} · ${new Date(status.data.detectedAt).toLocaleString()}`
                      : "Waiting for installation"}
        </output>
        {!!currentVersion && enabled && !!domainsCount && (
          <Button
            type="button"
            variant="ghost"
            disabled={status.isFetching}
            onClick={() => void status.refetch()}
          >
            Recheck
          </Button>
        )}
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer">Installation instructions</summary>
        <p className="mt-2">
          Paste the script before the closing body tag. For React, add it once in index.html. In
          TanStack Start, add it to the root document body after Scripts.
        </p>
        <p className="mt-2">
          Open the published site and recheck here. Send a message in a new chat to confirm an
          exchange.
        </p>
      </details>
      <pre className="overflow-x-auto rounded-xl bg-muted p-3 font-mono text-[11px] leading-relaxed break-all whitespace-pre-wrap text-foreground sm:text-xs">
        <code>{snippet}</code>
      </pre>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={() => void handleCopy()}
          className="min-h-11 gap-1.5 rounded-xl bg-background px-3 text-xs font-medium text-foreground hover:bg-muted sm:min-h-9"
        >
          {copied ? <Check className="size-3.5 text-primary" /> : <Copy className="size-3.5" />}
          {copied ? "Copied" : "Copy snippet"}
        </Button>
        <span className="text-xs text-muted-foreground tabular-nums">
          {domainsCount === 0
            ? "No domain"
            : `${domainsCount} ${domainsCount === 1 ? "domain" : "domains"}`}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {link && currentVersion && enabled && (
          <>
            <a href={link} className={linkClass} target="_blank" rel="noreferrer">
              Open chat
            </a>
            <Button
              type="button"
              variant="ghost"
              onClick={() =>
                void navigator.clipboard.writeText(link).then(
                  () => toast.success("Chat link copied."),
                  () => toast.error("Could not copy chat link."),
                )
              }
            >
              Copy chat link
            </Button>
          </>
        )}
        {demoSlug && (
          <a href={`/demo/${demoSlug}`} target="_blank" rel="noreferrer" className={linkClass}>
            Open demo
            <ExternalLink className="size-3.5" />
          </a>
        )}
        <a
          href={`/embed/${publicKey}?preview=1`}
          target="_blank"
          rel="noreferrer"
          className={linkClass}
        >
          Preview
          <ExternalLink className="size-3.5" />
        </a>
      </div>
    </section>
  );
}
