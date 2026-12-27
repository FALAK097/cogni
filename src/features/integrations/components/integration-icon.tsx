import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";

type IntegrationIconProps = {
  src: string;
  alt: string;
  iconDark?: string;
  background?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
};

const sizeMap = {
  sm: { wrapper: "h-8 w-8", img: 28 },
  md: { wrapper: "h-10 w-10", img: 36 },
  lg: { wrapper: "h-12 w-12", img: 44 },
} as const;

export function IntegrationIcon({
  src,
  alt,
  iconDark,
  background: _background,
  size = "md",
  className,
}: IntegrationIconProps) {
  const { resolvedTheme } = useTheme();
  const { wrapper, img } = sizeMap[size];

  const resolvedSrc = resolvedTheme === "dark" && iconDark ? iconDark : src;

  return (
    <div className={cn("flex shrink-0 items-center justify-center", wrapper, className)}>
      <img
        src={resolvedSrc}
        alt={alt}
        width={img}
        height={img}
        loading="lazy"
        className="h-full w-auto max-w-full shrink-0 object-contain"
      />
    </div>
  );
}
