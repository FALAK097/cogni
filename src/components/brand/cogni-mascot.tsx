import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

export type CogniMascotMood = "idle" | "thinking" | "happy";

/**
 * Cogni's signature animated SVG mascot — a warm geometric friend with subtle
 * cursor-tracking pupils, natural blinking, and calm state moods.
 */
export function CogniMascot({
  size = 32,
  mood = "idle",
  trackCursor = true,
  className,
}: {
  size?: number;
  mood?: CogniMascotMood;
  trackCursor?: boolean;
  className?: string;
}) {
  const ref = useRef<SVGSVGElement | null>(null);
  const [pupil, setPupil] = useState({ x: 0, y: 0 });
  const [blinking, setBlinking] = useState(false);

  useEffect(() => {
    if (!trackCursor || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const handleMove = (event: MouseEvent) => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = event.clientX - cx;
      const dy = event.clientY - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const maxOffset = 2.1;
      setPupil({
        x: (dx / dist) * Math.min(dist / 60, 1) * maxOffset,
        y: (dy / dist) * Math.min(dist / 60, 1) * maxOffset,
      });
    };

    window.addEventListener("mousemove", handleMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMove);
  }, [trackCursor]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const id = window.setInterval(() => {
      setBlinking(true);
      window.setTimeout(() => setBlinking(false), 140);
    }, 4400);

    return () => window.clearInterval(id);
  }, []);

  const eyeScaleY = blinking ? 0.14 : mood === "happy" ? 0.72 : 1;

  return (
    <svg
      ref={ref}
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("shrink-0 select-none", mood === "thinking" && "animate-pulse", className)}
    >
      {/* Rounded warm lime-pine body */}
      <rect x="3" y="6" width="34" height="30" rx="11" fill="#C9F264" />
      <rect
        x="3.75"
        y="6.75"
        width="32.5"
        height="28.5"
        rx="10.25"
        stroke="#0E2A1F"
        strokeWidth="1.5"
      />
      {/* Friendly sprout / antenna */}
      <path d="M20 6V3.5" stroke="#0E2A1F" strokeWidth="2" strokeLinecap="round" />
      <circle cx="20" cy="3" r="2.2" fill="#2D6A4F" stroke="#0E2A1F" strokeWidth="1.2" />
      {/* Soft blush cheeks */}
      <ellipse cx="10.5" cy="24.5" rx="2.6" ry="1.5" fill="#9AE04A" opacity="0.9" />
      <ellipse cx="29.5" cy="24.5" rx="2.6" ry="1.5" fill="#9AE04A" opacity="0.9" />
      {/* Eyes */}
      <g transform="translate(13.5 19.5)">
        <ellipse
          cx="0"
          cy="0"
          rx="3.3"
          ry="3.6"
          fill="#FFFFFF"
          stroke="#0E2A1F"
          strokeWidth="1.4"
          transform={`scale(1 ${eyeScaleY})`}
        />
        {!blinking && (
          <circle
            cx={mood === "thinking" ? 0.6 : pupil.x}
            cy={mood === "thinking" ? -1.1 : pupil.y}
            r="1.7"
            fill="#0E2A1F"
          />
        )}
      </g>
      <g transform="translate(26.5 19.5)">
        <ellipse
          cx="0"
          cy="0"
          rx="3.3"
          ry="3.6"
          fill="#FFFFFF"
          stroke="#0E2A1F"
          strokeWidth="1.4"
          transform={`scale(1 ${eyeScaleY})`}
        />
        {!blinking && (
          <circle
            cx={mood === "thinking" ? 0.6 : pupil.x}
            cy={mood === "thinking" ? -1.1 : pupil.y}
            r="1.7"
            fill="#0E2A1F"
          />
        )}
      </g>
      {/* Mouth */}
      {mood === "happy" ? (
        <path
          d="M15.5 26.5C17 29.2 23 29.2 24.5 26.5"
          stroke="#0E2A1F"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      ) : mood === "thinking" ? (
        <path d="M17 27.5H23" stroke="#0E2A1F" strokeWidth="1.8" strokeLinecap="round" />
      ) : (
        <path
          d="M16.5 26.8C18 28.4 22 28.4 23.5 26.8"
          stroke="#0E2A1F"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
