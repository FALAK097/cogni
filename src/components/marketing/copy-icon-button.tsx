"use client";

import { useEffect, useRef, useState } from "react";

import { Check, Copy } from "@/components/icons";
import { cn } from "@/lib/utils";

type CopyState = "idle" | "copied" | "error";

export function CopyIconButton({
  text,
  label = "Copy",
  className,
}: {
  text: string;
  label?: string;
  className?: string;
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
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("error");
    }
    if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => setState("idle"), 1800);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleCopy()}
        aria-label={state === "copied" ? "Copied" : label}
        className={cn(
          "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-[color,transform] duration-150 ease-out hover:text-foreground active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:size-9",
          state === "copied" && "text-primary",
          className,
        )}
      >
        {state === "copied" ? (
          <Check className="size-4" aria-hidden="true" />
        ) : (
          <Copy className="size-4" aria-hidden="true" />
        )}
      </button>
      <output className="sr-only" aria-live="polite">
        {state === "copied" ? "Copied to clipboard." : state === "error" ? "Copy failed." : ""}
      </output>
    </>
  );
}
