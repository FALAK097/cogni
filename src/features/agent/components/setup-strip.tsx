import { Link } from "@tanstack/react-router";

import { Check, Dot, Loader2 } from "@/components/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const stepClass =
  "inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-9";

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
    <section aria-label="Setup progress" className="mt-1 flex flex-wrap items-center gap-x-1">
      <Link
        to="/knowledge"
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          stepClass,
          "hover:bg-muted",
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
        <span className={cn(stepClass, "text-foreground")}>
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
            "hover:bg-muted",
            knowledgeComplete && hasEmbedDomain
              ? "text-primary hover:text-primary"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {publishing ? (
            <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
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
          "hover:bg-muted",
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
        <span className={cn(stepClass, "text-foreground")}>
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
          className={cn(stepClass, "text-foreground hover:bg-muted")}
        >
          {goingLive ? (
            <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
          ) : (
            <Dot className="size-3.5" />
          )}
          Activate workspace
        </Button>
      ) : (
        <span className={cn(stepClass, "text-muted-foreground")}>
          <Dot className="size-3.5" />
          Live
        </span>
      )}
    </section>
  );
}
