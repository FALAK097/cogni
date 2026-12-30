"use client";

import { useEffect, useRef, useState } from "react";

import { Check, Copy } from "@/components/icons";
import { cn } from "@/lib/utils";

type CopyState = "idle" | "copied" | "error";

export function CopyCommand({
  command,
  label = "Copy command",
  prompt = true,
  className,
  buttonClassName,
}: {
  command: string;
  label?: string;
  prompt?: boolean;
  className?: string;
  buttonClassName?: string;
}) {
  const [state, setState] = useState<CopyState>("idle");
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(command);
      setState("copied");
    } catch {
      setState("error");
    }
    if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => setState("idle"), 1800);
  }

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-2xl bg-pine-chrome px-4 py-3 text-primary-foreground",
        className,
      )}
    >
      <code className="min-w-0 flex-1 font-mono text-[11px] leading-relaxed break-words whitespace-pre-wrap text-white/95 sm:text-xs">
        {prompt ? (
          <span className="mr-2 inline-block text-white/45 select-none" aria-hidden="true">
            $
          </span>
        ) : null}
        {command}
      </code>
      <button
        type="button"
        onClick={() => void handleCopy()}
        aria-label={state === "copied" ? "Command copied" : label}
        className={cn(
          "inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-semibold text-white transition-[background-color,transform] duration-150 ease-out hover:bg-white/20 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 sm:min-h-9",
          state === "copied" && "bg-white/20",
          buttonClassName,
        )}
      >
        {state === "copied" ? (
          <Check className="size-3.5" aria-hidden="true" />
        ) : (
          <Copy className="size-3.5" aria-hidden="true" />
        )}
        <span>{state === "copied" ? "Copied" : state === "error" ? "Retry" : "Copy"}</span>
      </button>
      <output className="sr-only" aria-live="polite">
        {state === "copied" ? "Copied to clipboard." : state === "error" ? "Copy failed." : ""}
      </output>
    </div>
  );
}
