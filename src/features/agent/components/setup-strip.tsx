import { Link } from "@tanstack/react-router";

import { Check, Dot, Loader2 } from "@/components/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const stepClass =
  "min-h-11 h-auto gap-1.5 rounded-xl px-2.5 text-xs font-medium sm:min-h-9 sm:px-3";

export function SetupStrip({
  readySourceCount,
  published,
  publishedVersion,
  hasUnpublishedChanges,
  hasEmbedDomain,
  isLive,
  canPublish,
  publishing,
  onPublish,
  canGoLive,
  goingLive,
  onGoLive,
  onOpenDomains,
}: {
  readySourceCount: number;
  published: boolean;
  publishedVersion: number | null;
  hasUnpublishedChanges: boolean;
  hasEmbedDomain: boolean;
  isLive: boolean;
  canPublish: boolean;
  publishing: boolean;
  onPublish: () => void;
  canGoLive: boolean;
  goingLive: boolean;
  onGoLive: () => void;
  onOpenDomains: () => void;
}) {
  const knowledgeComplete = readySourceCount > 0;
  const publishedComplete = published && !hasUnpublishedChanges;

  return (
    <section
      aria-label="Setup progress"
      className="mt-4 flex flex-wrap items-center gap-0.5 rounded-2xl bg-muted p-1.5"
    >
      <Link
        to="/knowledge"
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          stepClass,
          "hover:bg-background",
          knowledgeComplete ? "text-foreground" : "text-muted-foreground hover:text-foreground",
        )}
      >
        {knowledgeComplete ? (
          <Check className="size-3.5 text-primary" />
        ) : (
          <Dot className="size-3.5" />
        )}
        Knowledge
      </Link>

      {publishedComplete ? (
        <span className={cn("inline-flex items-center text-foreground", stepClass)}>
          <Check className="size-3.5 text-primary" />
          {publishedVersion ? `Published v${publishedVersion}` : "Published"}
        </span>
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!canPublish || publishing}
          onClick={onPublish}
          className={cn(
            stepClass,
            "text-muted-foreground hover:bg-background hover:text-foreground",
            knowledgeComplete &&
              hasEmbedDomain &&
              "bg-primary text-primary-foreground hover:bg-primary-hover",
          )}
        >
          {publishing ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Dot className="size-3.5" />
          )}
          {published ? "Publish changes" : "Publish"}
        </Button>
      )}

      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onOpenDomains}
        className={cn(
          stepClass,
          "hover:bg-background",
          hasEmbedDomain ? "text-foreground" : "text-muted-foreground hover:text-foreground",
        )}
      >
        {hasEmbedDomain ? (
          <Check className="size-3.5 text-primary" />
        ) : (
          <Dot className="size-3.5" />
        )}
        Domain
      </Button>

      {isLive ? (
        <span className={cn("inline-flex items-center text-foreground", stepClass)}>
          <Check className="size-3.5 text-primary" />
          Live
        </span>
      ) : canGoLive ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={goingLive}
          onClick={onGoLive}
          className={cn(stepClass, "bg-background text-foreground hover:bg-accent")}
        >
          {goingLive ? <Loader2 className="size-3.5 animate-spin" /> : <Dot className="size-3.5" />}
          Activate workspace
        </Button>
      ) : (
        <span className={cn("inline-flex items-center text-muted-foreground", stepClass)}>
          <Dot className="size-3.5" />
          Live
        </span>
      )}
    </section>
  );
}
