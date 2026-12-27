import { Avatar, type AvatarVariant } from "@winkfold/avatars";

import { cn } from "@/lib/utils";

/**
 * Deterministic, animated Winkfold SVG avatar wrapper with optional uploaded image fallback.
 * Used for contractor workspaces, outreach demo bots, team members, and homeowners.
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
  variant?: AvatarVariant;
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

  return (
    <Avatar
      name={seed || alt || "cogni"}
      size={size}
      variant={variant}
      shape={shape}
      motion="hover"
      className={cn("shrink-0", className)}
    />
  );
}
