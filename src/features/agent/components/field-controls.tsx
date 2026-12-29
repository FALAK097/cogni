import type { ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export const tonalInputClass =
  "h-11 w-full rounded-xl border-0 bg-muted px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:h-9 sm:text-sm md:text-sm";

export const insetInputClass =
  "h-11 w-full rounded-xl border-0 bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:h-9 sm:text-sm md:text-sm";

export const tonalTextareaClass =
  "min-h-24 w-full rounded-xl border-0 bg-muted px-3.5 py-2.5 text-base leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:text-sm";

export function Field({
  label,
  htmlFor,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor} className="text-xs font-medium text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}

export function FieldGroup({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <fieldset className={cn("m-0 min-w-0 space-y-1.5 border-0 p-0", className)}>
      <legend className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</legend>
      {children}
    </fieldset>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  disabled,
  columns,
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  ariaLabel: string;
  disabled?: boolean;
  columns?: 2 | 3;
}) {
  return (
    <fieldset
      aria-label={ariaLabel}
      className={cn(
        "m-0 grid min-w-0 gap-1 rounded-xl border-0 bg-muted p-1",
        columns === 3 ? "grid-cols-3" : "grid-cols-2",
      )}
    >
      {options.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "min-h-11 rounded-lg px-2 text-xs leading-tight font-medium transition-[background-color,color,transform] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-8 sm:text-xs",
              active
                ? "bg-background text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </fieldset>
  );
}

export function ColorField({
  id,
  label,
  value,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const safeColor = /^#[0-9a-f]{6}$/i.test(value.trim()) ? value.trim() : "#000000";

  return (
    <Field label={label} htmlFor={id}>
      <div className="flex items-center gap-2">
        <Tooltip>
          <TooltipTrigger
            render={
              <input
                type="color"
                value={safeColor}
                disabled={disabled}
                onChange={(event) => onChange(event.target.value)}
                aria-label={`${label} color picker`}
                className="h-11 w-12 shrink-0 cursor-pointer appearance-none rounded-xl border-0 bg-muted p-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 sm:h-9 sm:w-10 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-lg [&::-webkit-color-swatch]:border-0"
              />
            }
          />
          <TooltipContent side="top">Pick {label.toLowerCase()} color</TooltipContent>
        </Tooltip>
        <Input
          id={id}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          placeholder="#2f4bff"
          maxLength={7}
          spellCheck={false}
          autoCapitalize="none"
          className={cn(tonalInputClass, "font-mono uppercase")}
        />
      </div>
    </Field>
  );
}
