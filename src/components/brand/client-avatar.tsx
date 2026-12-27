import { BauhausAvatar } from "@winkfold/avatars/bauhaus";
import { ProfilesAvatar } from "@winkfold/avatars/profiles";

import { cn } from "@/lib/utils";

/**
 * Deterministic, animated Winkfold SVG avatar wrapper with optional uploaded image fallback.
 * Uses direct pack subpath imports so only bauhaus + profiles are bundled.
 */
export function ClientAvatar({
  seed,
  imageUrl,
  alt,
  size = 32,
  variant = "bauhaus",
  shape = "squircle",
  className,
}: {
  seed: string;
  imageUrl?: string | null;
  alt: string;
  size?: number;
  variant?: "bauhaus" | "profiles";
  shape?: "circle" | "squircle" | "square";
  className?: string;
}) {
  if (imageUrl) {
    const radiusClass =
      shape === "circle" ? "rounded-full" : shape === "square" ? "rounded-md" : "rounded-lg";
    return (
      <img
        src={imageUrl}
        alt={alt}
        width={size}
        height={size}
        className={cn("shrink-0 object-cover", radiusClass, className)}
        style={{ width: size, height: size }}
      />
    );
  }

  const name = seed || alt || "cogni";
  if (variant === "profiles") {
    return (
      <ProfilesAvatar
        name={name}
        size={size}
        shape={shape}
        motion="hover"
        className={cn("shrink-0", className)}
      />
    );
  }

  return (
    <BauhausAvatar
      name={name}
      size={size}
      shape={shape}
      motion="hover"
      className={cn("shrink-0", className)}
    />
  );
}
