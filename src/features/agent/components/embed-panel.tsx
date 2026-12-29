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
  currentVersion,
  domains,
  enabled,
  idPrefix = "",
}: {
  appHost: string;
  publicKey: string;
  currentVersion: number | null;
  domains: string[];
  enabled: boolean;
  idPrefix?: string;
}) {
  const headingId = `${idPrefix}agent-embed-heading`;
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
    "min-h-11 gap-1.5 rounded-xl px-3 text-xs font-medium text-foreground hover:bg-muted sm:min-h-9",
  );

  const detectedAt = status.data ? formatDetectedAt(status.data.detectedAt) : "";
  const statusText = !currentVersion
    ? "Not published"
    : !enabled
      ? "Widget disabled"
      : !domainsCount
        ? "Add an authorized domain"
        : status.isError
          ? "Installation check failed"
          : status.isFetching
            ? "Checking installation…"
            : status.data
              ? `${status.data.conversation ? "Conversation received" : "Script detected"} · ${status.data.hostname}${detectedAt ? ` · ${detectedAt}` : ""}`
              : "Waiting for installation";

  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3
          id={headingId}
          className="font-display text-sm font-semibold tracking-tight text-foreground"
        >
          Embed
        </h3>
        <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
          {currentVersion ? `Published v${currentVersion}` : "Not published"}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <output
          aria-live="polite"
          className={cn(
            "min-w-0 break-words text-xs",
            status.isError ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {statusText}
        </output>
        {!!currentVersion && enabled && !!domainsCount && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={status.isFetching}
            onClick={() => void status.refetch()}
            className="min-h-11 rounded-lg px-2.5 text-xs font-medium sm:min-h-8"
          >
            Recheck
          </Button>
        )}
      </div>

      <pre className="overflow-x-auto rounded-xl bg-muted p-3 font-mono text-[11px] leading-relaxed break-all whitespace-pre-wrap text-foreground sm:text-xs">
        <code>{snippet}</code>
      </pre>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => void handleCopy()}
          className="min-h-11 gap-1.5 rounded-xl px-3 text-xs font-medium sm:min-h-9"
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

      <details className="text-xs text-muted-foreground">
        <summary className="min-h-11 cursor-pointer content-center rounded-lg font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 sm:min-h-8">
          Install steps
        </summary>
        <p className="pt-1">
          Paste before the closing body tag, then recheck once your site loads.
        </p>
      </details>

      <div className="flex flex-wrap items-center gap-1">
        {link && currentVersion && enabled && (
          <>
            <a href={link} className={linkClass} target="_blank" rel="noreferrer">
              Open chat
            </a>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() =>
                void navigator.clipboard.writeText(link).then(
                  () => toast.success("Chat link copied."),
                  () => toast.error("Could not copy chat link."),
                )
              }
              className="min-h-11 rounded-xl px-3 text-xs font-medium text-foreground hover:bg-muted sm:min-h-9"
            >
              Copy chat link
            </Button>
          </>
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

function formatDetectedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString();
}
