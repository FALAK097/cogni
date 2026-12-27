import { Link } from "@tanstack/react-router";

import { Check, Dot, Loader2 } from "@/components/icons";
import { cn } from "@/lib/utils";

const stepClass =
  "inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-9";

const interactiveClass =
  "hover:bg-background active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50";

export function SetupStrip({
  readySourceCount,
  published,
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
      className="mt-4 flex flex-wrap items-center gap-1 rounded-2xl bg-surface-subtle p-1.5 sm:gap-1.5 sm:p-2"
    >
      <Link
        to="/knowledge"
        className={cn(
          stepClass,
          interactiveClass,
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
          Published
        </span>
      ) : (
        <button
          type="button"
          disabled={!canPublish || publishing}
          onClick={onPublish}
          className={cn(stepClass, interactiveClass, "text-muted-foreground hover:text-foreground")}
        >
          {publishing ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Dot className="size-3.5" />
          )}
          {published ? "Publish changes" : "Publish"}
        </button>
      )}

      <button
        type="button"
        onClick={onOpenDomains}
        className={cn(
          stepClass,
          interactiveClass,
          hasEmbedDomain ? "text-foreground" : "text-muted-foreground hover:text-foreground",
        )}
      >
        {hasEmbedDomain ? (
          <Check className="size-3.5 text-primary" />
        ) : (
          <Dot className="size-3.5" />
        )}
        Domain
      </button>

      {isLive ? (
        <span className={cn(stepClass, "text-foreground")}>
          <Check className="size-3.5 text-primary" />
          Live
        </span>
      ) : canGoLive ? (
        <button
          type="button"
          disabled={goingLive}
          onClick={onGoLive}
          className={cn(stepClass, interactiveClass, "bg-background text-foreground")}
        >
          {goingLive ? <Loader2 className="size-3.5 animate-spin" /> : <Dot className="size-3.5" />}
          Go live
        </button>
      ) : (
        <span className={cn(stepClass, "text-muted-foreground")}>
          <Dot className="size-3.5" />
          Live
        </span>
      )}
    </section>
  );
}
