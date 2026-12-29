"use client";

import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const OTP_LENGTH = 6;

function emptyDigits(): string[] {
  return Array.from({ length: OTP_LENGTH }, () => "");
}

function digitsFromValue(value: string): string[] {
  const next = emptyDigits();
  const clean = value.replace(/\D/g, "").slice(0, OTP_LENGTH);
  for (let index = 0; index < clean.length; index += 1) {
    next[index] = clean[index] ?? "";
  }
  return next;
}

export function OtpInput({
  value,
  onChange,
  disabled = false,
  invalid = false,
  describedBy,
  label = "Verification code",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  label?: string;
  className?: string;
}) {
  const [digits, setDigits] = useState<string[]>(() => digitsFromValue(value));
  const [previousValue, setPreviousValue] = useState(value);
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);

  if (value !== previousValue) {
    setPreviousValue(value);
    if (value === "") setDigits(emptyDigits());
  }

  function commit(next: string[]) {
    setDigits(next);
    onChange(next.join(""));
  }

  function setDigitAt(index: number, digit: string) {
    const next = [...digits];
    next[index] = digit;
    commit(next);
  }

  function focusIndex(index: number, select = true) {
    const target = inputsRef.current[Math.max(0, Math.min(OTP_LENGTH - 1, index))];
    if (!target) return;
    target.focus();
    if (select) target.select();
  }

  function handleChange(index: number, rawValue: string) {
    const raw = rawValue.replace(/\D/g, "");
    if (!raw) {
      setDigitAt(index, "");
      return;
    }

    const next = [...digits];
    const chars = raw.slice(0, OTP_LENGTH - index).split("");
    for (let offset = 0; offset < chars.length; offset += 1) {
      next[index + offset] = chars[offset] ?? "";
    }
    commit(next);
    focusIndex(index + chars.length, chars.length === 1);
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      if (digits[index]) {
        event.preventDefault();
        setDigitAt(index, "");
        return;
      }
      if (index > 0) {
        event.preventDefault();
        const next = [...digits];
        next[index - 1] = "";
        commit(next);
        focusIndex(index - 1);
      }
      return;
    }

    if (event.key === "Delete") {
      if (digits[index]) {
        event.preventDefault();
        setDigitAt(index, "");
      }
      return;
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusIndex(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      focusIndex(index + 1);
    }
  }

  function handlePaste(index: number, event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    event.preventDefault();
    const start = pasted.length >= OTP_LENGTH ? 0 : index;
    const next = [...digits];
    const chars = pasted.slice(0, OTP_LENGTH - start).split("");
    for (let offset = 0; offset < chars.length; offset += 1) {
      next[start + offset] = chars[offset] ?? "";
    }
    commit(next);
    focusIndex(start + chars.length - 1);
  }

  return (
    <fieldset className={cn("m-0 min-w-0 border-0 p-0", className)}>
      <legend className="sr-only">{label}</legend>
      <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
        {digits.map((digit, index) => (
          <Input
            key={index}
            ref={(node) => {
              inputsRef.current[index] = node;
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={1}
            autoComplete={index === 0 ? "one-time-code" : "off"}
            autoCapitalize="none"
            spellCheck={false}
            disabled={disabled}
            aria-label={`${label} digit ${index + 1} of ${OTP_LENGTH}`}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            value={digit}
            onChange={(event) => handleChange(index, event.target.value)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            onPaste={(event) => handlePaste(index, event)}
            onFocus={(event) => event.currentTarget.select()}
            className="h-12 min-h-12 w-full min-w-0 rounded-xl bg-muted px-0 text-center text-lg font-semibold tabular-nums focus-visible:ring-2 focus-visible:ring-ring/40 sm:h-13"
          />
        ))}
      </div>
    </fieldset>
  );
}
