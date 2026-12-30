import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

export type CogniMascotMood = "idle" | "thinking" | "happy";

const INK = "#121A36";
const COBALT = "#2F4BFF";
const APRICOT = "#FF8A4C";
const PORCELAIN = "#FFFFFF";

const MAX_PUPIL_OFFSET = 2.2;

/**
 * Spark — the Cogni mark. Tracks the cursor with the pupils, keeps a calm blink
 * and never animates when reduced motion is requested.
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
  const frameRef = useRef<number | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const [pupil, setPupil] = useState({ x: 0, y: 0 });
  const [blinking, setBlinking] = useState(false);

  useEffect(() => {
    if (!trackCursor || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const apply = () => {
      frameRef.current = null;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = pointerRef.current.x - cx;
      const dy = pointerRef.current.y - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const strength = Math.min(dist / 70, 1);
      setPupil({
        x: (dx / dist) * strength * MAX_PUPIL_OFFSET,
        y: (dy / dist) * strength * MAX_PUPIL_OFFSET,
      });
    };

    const handleMove = (event: PointerEvent) => {
      pointerRef.current = { x: event.clientX, y: event.clientY };
      if (frameRef.current === null) {
        frameRef.current = window.requestAnimationFrame(apply);
      }
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", handleMove);
      if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
    };
  }, [trackCursor]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const id = window.setInterval(() => {
      setBlinking(true);
    }, 4200);

    return () => {
      window.clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (!blinking || typeof window === "undefined") return;
    const id = window.setTimeout(() => setBlinking(false), 130);
    return () => {
      window.clearTimeout(id);
    };
  }, [blinking]);

  const eyeScaleY = blinking ? 0.12 : mood === "happy" ? 0.8 : 1;
  const pupilX = mood === "thinking" ? 0.85 : pupil.x;
  const pupilY = mood === "thinking" ? -1.05 : pupil.y;
  const showOpenEyes = mood !== "happy" || blinking;

  return (
    <svg
      ref={ref}
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      className={cn("shrink-0 select-none overflow-visible", className)}
    >
      <g
        className={cn(
          "motion-reduce:animate-none",
          mood === "thinking" && "animate-pulse [animation-duration:1.6s]",
        )}
      >
        <path
          d="M28.6 6.1C32.2 7.4 35 10 36.4 13.4"
          stroke={COBALT}
          strokeWidth="1.3"
          strokeLinecap="round"
          opacity="0.5"
        />
        <circle cx="35.3" cy="8.4" r="2.1" fill={COBALT} />
        <circle cx="34.65" cy="7.75" r="0.65" fill={PORCELAIN} />
      </g>

      <path
        d="M19.5 2.8Q25 14.5 36.7 20Q25 25.5 19.5 37.2Q14 25.5 2.3 20Q14 14.5 19.5 2.8Z"
        fill={APRICOT}
        stroke={APRICOT}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />

      <ellipse
        cx="10.4"
        cy="24.2"
        rx="1.7"
        ry="1.05"
        fill="#F47735"
        opacity={mood === "happy" ? 0.8 : 0.55}
      />
      <ellipse
        cx="28.6"
        cy="24.2"
        rx="1.7"
        ry="1.05"
        fill="#F47735"
        opacity={mood === "happy" ? 0.8 : 0.55}
      />

      {mood === "happy" && !blinking ? (
        <>
          <path
            d="M10.9 20.8Q14.4 16.7 17.9 20.8"
            stroke={COBALT}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M21.1 20.8Q24.6 16.7 28.1 20.8"
            stroke={COBALT}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </>
      ) : showOpenEyes ? (
        <>
          <g transform="translate(14.4 19.6)">
            <ellipse
              cx="0"
              cy="0"
              rx="3.2"
              ry="3.7"
              fill={PORCELAIN}
              transform={`scale(1 ${eyeScaleY})`}
            />
            {!blinking && (
              <g
                transform={`translate(${pupilX} ${pupilY})`}
                style={{ transition: "transform 70ms linear" }}
              >
                <circle r="1.85" fill={COBALT} />
                <circle cx="-0.55" cy="-0.65" r="0.55" fill={PORCELAIN} />
              </g>
            )}
          </g>
          <g transform="translate(24.6 19.6)">
            <ellipse
              cx="0"
              cy="0"
              rx="3.2"
              ry="3.7"
              fill={PORCELAIN}
              transform={`scale(1 ${eyeScaleY})`}
            />
            {!blinking && (
              <g
                transform={`translate(${pupilX} ${pupilY})`}
                style={{ transition: "transform 70ms linear" }}
              >
                <circle r="1.85" fill={COBALT} />
                <circle cx="-0.55" cy="-0.65" r="0.55" fill={PORCELAIN} />
              </g>
            )}
          </g>
        </>
      ) : null}

      {mood === "happy" ? (
        <path
          d="M15.6 25.4Q19.5 29.9 23.4 25.4"
          stroke={INK}
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      ) : mood === "thinking" ? (
        <path d="M17.3 26.8H21.7" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
      ) : (
        <path
          d="M16.4 26.4Q19.5 28.5 22.6 26.4"
          stroke={INK}
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
