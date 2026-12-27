import { toast } from "sonner";

import { Copy, ExternalLink } from "@/components/icons";
import { Button } from "@/components/ui/button";

export function EmbedPanel({
  appHost,
  publicKey,
  demoSlug,
  currentVersion,
  domainsCount,
}: {
  appHost: string;
  publicKey: string;
  demoSlug: string | null;
  currentVersion: number | null;
  domainsCount: number;
}) {
  const snippet = `<script src="https://${appHost}/loader.js" data-key="${publicKey}" async></script>`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(snippet);
      toast.success(
        currentVersion ? "Embed snippet copied." : "Snippet copied. Publish to enable.",
      );
    } catch {
      toast.error("Could not copy snippet.");
    }
  }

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
          {currentVersion ? `Published v${currentVersion}` : "Not published yet"}
        </span>
      </div>

      <pre className="overflow-x-auto rounded-xl bg-muted p-3 font-mono text-[11px] leading-relaxed break-all whitespace-pre-wrap text-foreground sm:text-xs">
        <code>{snippet}</code>
      </pre>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => void handleCopy()}
            className="min-h-11 gap-1.5 rounded-xl bg-background px-3 text-xs font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-muted active:scale-[0.97] sm:min-h-9"
          >
            <Copy className="size-3.5" />
            Copy snippet
          </Button>
          {!currentVersion && (
            <span className="rounded-md bg-muted px-2 py-1 text-[11px] font-medium text-muted-foreground">
              Publish to enable
            </span>
          )}
        </div>
        <span className="text-xs text-muted-foreground tabular-nums">
          {domainsCount} {domainsCount === 1 ? "domain" : "domains"}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {demoSlug && (
          <a
            href={`/demo/${demoSlug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-background px-3 text-xs font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-muted active:scale-[0.97] sm:min-h-9"
          >
            Open demo
            <ExternalLink className="size-3.5" />
          </a>
        )}
        <a
          href={`/embed/${publicKey}?preview=1`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-background px-3 text-xs font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-muted active:scale-[0.97] sm:min-h-9"
        >
          Preview
          <ExternalLink className="size-3.5" />
        </a>
      </div>
    </section>
  );
}
