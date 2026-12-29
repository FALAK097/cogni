import { ditherMaskStyle } from "@/lib/dither";
import { cn } from "@/lib/utils";

const MASK = ditherMaskStyle(0.5, { matrix: "bayer4", cell: 4 });

/**
 * Four static dither corner blocks, echoing the ordered pixel corners used in
 * product previews without adding another live shader context.
 */
export function DitherCorners({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0", className)}>
      <span className="absolute top-2 left-2 size-7 bg-primary/55" style={MASK} />
      <span className="absolute top-2 right-2 size-7 bg-primary/55" style={MASK} />
      <span className="absolute bottom-2 left-2 size-7 bg-lime/70" style={MASK} />
      <span className="absolute right-2 bottom-2 size-7 bg-lime/70" style={MASK} />
    </div>
  );
}
