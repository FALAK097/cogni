import type { ComponentProps, ReactNode } from "react";

import { X } from "@/components/icons";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export type TooltipSide = "top" | "right" | "bottom" | "left";

export const INBOX_ICON_BUTTON_CLASS =
  "relative flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-hover-subtle hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:active:scale-100 md:size-9";

export function InboxIconButton({
  label,
  tooltip,
  side = "top",
  className,
  children,
  ...props
}: Omit<ComponentProps<"button">, "aria-label"> & {
  label: string;
  tooltip?: ReactNode;
  side?: TooltipSide;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label={label}
            className={cn(INBOX_ICON_BUTTON_CLASS, className)}
            {...props}
          >
            {children}
          </button>
        }
      />
      <TooltipContent side={side}>{tooltip ?? label}</TooltipContent>
    </Tooltip>
  );
}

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
        "inline-flex h-6 shrink-0 items-center rounded-sm px-2 text-xs font-medium whitespace-nowrap",
        tone === "muted" && "bg-muted text-muted-foreground",
        tone === "tag" && "bg-warning-muted text-warning-foreground",
        tone === "primary" && "bg-info-muted text-info-foreground",
        tone === "accent" && "bg-info-muted text-info-foreground",
        tone === "plain" && "text-muted-foreground",
        className,
      )}
    >
      {children}
      {onRemove && (
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                onClick={onRemove}
                aria-label={removeLabel ?? "Remove"}
                className="-mr-1 ml-1 inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-current opacity-70 transition-[background-color,opacity,transform] duration-150 ease-out hover:bg-foreground/10 hover:opacity-100 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:active:scale-100 md:size-4"
              >
                <X className="size-3" aria-hidden="true" />
              </button>
            }
          />
          <TooltipContent side="top">{removeLabel ?? "Remove"}</TooltipContent>
        </Tooltip>
      )}
    </span>
  );
}
