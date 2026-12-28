import { useState } from "react";
import { BauhausAvatar } from "@winkfold/avatars/bauhaus";
import { ProfilesAvatar } from "@winkfold/avatars/profiles";

import { cn } from "@/lib/utils";

// Cobalt, apricot, lavender, ink, teal — taken from the Winkfold avatar family.
const COGNI_AVATAR_COLORS = [
  "#2F4BFF",
  "#FF8A4C",
  "#6D7CFF",
  "#121A36",
  "#1AA6A6",
  "#FFC09A",
] as const;

/**
 * Deterministic Winkfold SVG avatar with cursor tracking and photo fallback.
 * Bauhaus and Profiles keep their pointer-native face/gaze behaviour from the pack.
 */
export function ClientAvatar({
  seed,
  imageUrl,
  alt,
  size = 32,
  variant = "bauhaus",
  shape = "squircle",
  interactive = true,
  className,
}: {
  seed: string;
  imageUrl?: string | null;
  alt: string;
  size?: number;
  variant?: "bauhaus" | "profiles";
  shape?: "circle" | "squircle" | "square";
  interactive?: boolean;
  className?: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(imageUrl) && failedUrl !== imageUrl;

  if (showImage && imageUrl) {
    const radiusClass =
      shape === "circle" ? "rounded-full" : shape === "square" ? "rounded-md" : "rounded-lg";
    return (
      <img
        src={imageUrl}
        alt={alt}
        width={size}
        height={size}
        decoding="async"
        draggable={false}
        onError={() => setFailedUrl(imageUrl)}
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
        alt={alt}
        size={size}
        shape={shape}
        colors={COGNI_AVATAR_COLORS}
        motion="hover"
        interactive={interactive}
        className={cn("shrink-0", className)}
      />
    );
  }

  return (
    <BauhausAvatar
      name={name}
      alt={alt}
      size={size}
      shape={shape}
      colors={COGNI_AVATAR_COLORS}
      motion="hover"
      interactive={interactive}
      className={cn("shrink-0", className)}
    />
  );
}
