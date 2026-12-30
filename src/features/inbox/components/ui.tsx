import type { ComponentProps, ReactNode } from "react";

import { X } from "@/components/icons";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export type TooltipSide = "top" | "right" | "bottom" | "left";

export const INBOX_ICON_BUTTON_CLASS =
  "relative flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-primary/[0.06] hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:active:scale-100 md:size-9";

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
        "inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-[11px] leading-4 font-medium",
        tone === "muted" && "bg-primary/[0.05] text-muted-foreground",
        tone === "tag" && "bg-tag-bg text-tag-fg",
        tone === "primary" && "bg-primary/10 text-primary",
        tone === "accent" && "bg-primary/[0.07] text-foreground",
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
                className="-my-3 -mr-1 ml-0.5 inline-flex min-h-11 min-w-7 cursor-pointer items-center justify-center rounded-full text-current opacity-70 transition-[background-color,opacity,transform] duration-150 ease-out hover:bg-foreground/10 hover:opacity-100 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:active:scale-100 md:-my-1.5 md:min-h-5 md:min-w-5"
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
