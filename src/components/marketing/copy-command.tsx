"use client";

import { CopyIconButton } from "@/components/marketing/copy-icon-button";
import { cn } from "@/lib/utils";

export function CopyCommand({
  command,
  label = "Copy command",
  prompt = true,
  className,
}: {
  command: string;
  label?: string;
  prompt?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 max-w-full items-start gap-2", className)}>
      <code className="min-w-0 flex-1 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-foreground">
        {prompt ? (
          <span className="mr-2 inline-block text-muted-foreground select-none" aria-hidden="true">
            $
          </span>
        ) : null}
        {command}
      </code>
      <CopyIconButton text={command} label={label} />
    </div>
  );
}
