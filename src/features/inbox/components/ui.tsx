import type { ReactNode } from "react";

import { X } from "@/components/icons";
import { cn } from "@/lib/utils";

export type PillTone = "muted" | "tag" | "primary" | "accent" | "plain";

export function Pill({
  children,
  tone = "muted",
  className,
  onRemove,
  removeLabel,
}: {
  children: ReactNode;
  tone?: PillTone;
  className?: string;
  onRemove?: () => void;
  removeLabel?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-[11px] leading-4 font-medium",
        tone === "muted" && "bg-muted text-muted-foreground",
        tone === "tag" && "bg-tag-bg text-tag-fg",
        tone === "primary" && "bg-primary/12 text-primary",
        tone === "accent" && "bg-accent text-foreground",
        tone === "plain" && "text-muted-foreground",
        className,
      )}
    >
      {children}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={removeLabel ?? "Remove"}
          className="-my-3 -mr-1 ml-0.5 inline-flex min-h-11 min-w-7 items-center justify-center rounded-full text-current opacity-70 transition-[background-color,opacity,transform] duration-150 ease-out hover:bg-background/60 hover:opacity-100 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:-my-1.5 md:min-h-5 md:min-w-5"
        >
          <X className="size-3" aria-hidden="true" />
        </button>
      )}
    </span>
  );
}
