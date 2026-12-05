import { buttonStyles } from "@/components/ui/button-styles";
import { cn } from "@/lib/utils";

type LegacyVariant = "default" | "outline" | "secondary" | "ghost" | "destructive" | "link";
type LegacySize = "default" | "xs" | "sm" | "lg" | "icon" | "icon-xs" | "icon-sm" | "icon-lg";

export type ButtonVariantProps = {
  variant?: LegacyVariant;
  size?: LegacySize;
  className?: string;
};

const variants = {
  default: "primary",
  outline: "secondary",
  secondary: "secondary",
  ghost: "quiet",
  destructive: "danger",
  link: "link",
} as const;

const sizes = {
  default: { size: "md", extra: "" },
  xs: { size: "xs", extra: "" },
  sm: { size: "sm", extra: "" },
  lg: { size: "lg", extra: "" },
  icon: { size: "md", extra: "size-8 p-0" },
  "icon-xs": { size: "xs", extra: "size-6 p-0" },
  "icon-sm": { size: "sm", extra: "size-8 p-0" },
  "icon-lg": { size: "lg", extra: "size-11 p-0" },
} as const;

export function buttonVariants({
  variant = "default",
  size = "default",
  className,
}: ButtonVariantProps = {}) {
  const selectedSize = sizes[size];

  return buttonStyles({
    variant: variants[variant],
    size: selectedSize.size,
    className: cn(selectedSize.extra, className),
  });
}
