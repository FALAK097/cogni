"use client";

import { useState, type ComponentProps } from "react";
import { ViewIcon, ViewOffSlashIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

type PasswordInputProps = Omit<ComponentProps<typeof Input>, "type" | "className"> & {
  wrapperClassName?: string;
  inputClassName?: string;
  showLabel?: string;
  hideLabel?: string;
};

export function PasswordInput({
  wrapperClassName,
  inputClassName,
  showLabel = "Show password",
  hideLabel = "Hide password",
  disabled,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const label = visible ? hideLabel : showLabel;

  const toggleButton = (
    <button
      type="button"
      disabled={disabled}
      aria-label={label}
      aria-pressed={visible}
      onClick={() => setVisible((current) => !current)}
      className="absolute top-0 right-0 flex h-full min-h-11 w-11 cursor-pointer items-center justify-center rounded-xl text-muted-foreground transition-[color,background-color] duration-150 ease-out hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <HugeiconsIcon
        icon={visible ? ViewOffSlashIcon : ViewIcon}
        size={18}
        strokeWidth={1.5}
        aria-hidden="true"
      />
    </button>
  );

  return (
    <div className={cn("relative w-full", wrapperClassName)}>
      <Input
        {...props}
        type={visible ? "text" : "password"}
        disabled={disabled}
        className={cn("pr-12", inputClassName)}
      />
      <Tooltip>
        <TooltipTrigger render={toggleButton} />
        <TooltipContent side="top">{label}</TooltipContent>
      </Tooltip>
    </div>
  );
}
