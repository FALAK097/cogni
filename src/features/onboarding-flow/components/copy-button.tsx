import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Check, Copy } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { copyToClipboard } from "@/features/onboarding-flow/client-utils";
import { cn } from "@/lib/utils";

export function CopyButton({
  text,
  idleLabel,
  copiedLabel = "Copied",
  toastSuccess,
  className,
}: {
  text: string;
  idleLabel: string;
  copiedLabel?: string;
  toastSuccess: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopy() {
    try {
      await copyToClipboard(text);
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1600);
      toast.success(toastSuccess);
    } catch {
      toast.error("Could not copy.");
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      onClick={() => void handleCopy()}
      className={cn(
        "min-h-11 shrink-0 gap-1.5 rounded-xl px-3 text-xs font-medium transition-[transform,background-color,color] duration-150 ease-out active:scale-[0.97] sm:min-h-9",
        className,
      )}
    >
      {copied ? (
        <Check aria-hidden="true" className="size-3.5 text-primary" />
      ) : (
        <Copy aria-hidden="true" className="size-3.5" />
      )}
      <span aria-live="polite">{copied ? copiedLabel : idleLabel}</span>
    </Button>
  );
}
