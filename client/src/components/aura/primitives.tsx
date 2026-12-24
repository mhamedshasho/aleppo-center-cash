import { motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { StoneColor } from "./data";

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

/** Animated count-up number. */
export function CountUp({
  to,
  decimals = 0,
  prefix = "",
  suffix = "",
  duration = 1400,
  pad = 0,
}: {
  to: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  pad?: number;
}) {
  const [val, setVal] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setVal(to * easeOutCubic(p));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, duration]);
  const body = pad
    ? Math.round(val).toString().padStart(pad, "0")
    : val.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return (
    <span ref={ref}>
      {prefix}
      {body}
      {suffix}
    </span>
  );
}

/** Staggered fade + slide-up entrance wrapper. */
export function Reveal({
  children,
  delay = 0,
  className,
  y = 18,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  y?: number;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8, transition: { duration: 0.2 } }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

const stonePalettes: Record<StoneColor, { a: string; b: string; c: string; glow: string }> = {
  purple: { a: "#8b7cf8", b: "#4f3fd6", c: "#241a8a", glow: "#b6a9ff" },
  violet: { a: "#a78bfa", b: "#6d28d9", c: "#31206e", glow: "#d8ccff" },
  pink: { a: "#f46fae", b: "#c2185b", c: "#6b0f3a", glow: "#ffc2de" },
  green: { a: "#c6e86a", b: "#7aa62a", c: "#3d5a12", glow: "#ecf9c3" },
  lime: { a: "#bef264", b: "#65a30d", c: "#365314", glow: "#f0ffd1" },
  slate: { a: "#9aa3b8", b: "#56607a", c: "#252b3d", glow: "#e2e8f0" },
  blue: { a: "#8fb4ff", b: "#3b6fe0", c: "#1b3a8a", glow: "#d6e4ff" },
};

/** CSS/SVG "aura stone" product visual. */
export function Stone({ color, size = 120, className }: { color: StoneColor; size?: number; className?: string }) {
  const p = stonePalettes[color];
  const id = `st-${color}`;
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} className={className}>
      <defs>
        <radialGradient id={`${id}-g`} cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="22%" stopColor={p.a} />
          <stop offset="62%" stopColor={p.b} />
          <stop offset="100%" stopColor={p.c} />
        </radialGradient>
        <radialGradient id={`${id}-hl`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-sh`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={p.c} stopOpacity="0.55" />
          <stop offset="100%" stopColor={p.c} stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-n`} x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.06 0.09" numOctaves="4" seed={color.length * 7} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="16" />
        </filter>
        <filter id={`${id}-b`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
      </defs>
      <ellipse cx="60" cy="102" rx="34" ry="8" fill={`url(#${id}-sh)`} />
      <g filter={`url(#${id}-n)`}>
        <path
          d="M60 18 C82 16 100 34 101 56 C102 80 84 98 60 99 C38 100 20 84 19 61 C18 38 36 20 60 18 Z"
          fill={`url(#${id}-g)`}
        />
      </g>
      <g opacity="0.7" filter={`url(#${id}-b)`}>
        <ellipse cx="47" cy="42" rx="15" ry="9" fill={`url(#${id}-hl)`} transform="rotate(-24 47 42)" />
        <ellipse cx="72" cy="82" rx="20" ry="6" fill="#fff" opacity="0.12" transform="rotate(-12 72 82)" />
      </g>
    </svg>
  );
}

/** Segmented progress bar (fills segment by segment). */
export function SegBar({ total = 28, filled = 20, delay = 0.2 }: { total?: number; filled?: number; delay?: number }) {
  return (
    <div className="flex h-2.5 w-full gap-[3px]">
      {Array.from({ length: total }).map((_, i) => (
        <motion.span
          key={i}
          className="flex-1 rounded-[2px]"
          initial={{ opacity: 0.25, scaleY: 0.6 }}
          animate={i < filled ? { opacity: 1, scaleY: 1 } : { opacity: 0.25, scaleY: 0.6 }}
          transition={{ delay: delay + i * 0.015, duration: 0.25 }}
          style={{ background: i < filled ? "linear-gradient(180deg,#7c6cf5,#4f3fd6)" : "rgba(28,22,80,0.08)" }}
        />
      ))}
    </div>
  );
}

/** Animated horizontal bar. */
export function Bar({ pct, color = "linear-gradient(90deg,#8b7cf8,#5b48e8)", delay = 0, height = 8 }: { pct: number; color?: string; delay?: number; height?: number }) {
  return (
    <div className="w-full overflow-hidden rounded-full bg-[rgba(28,22,80,0.07)]" style={{ height }}>
      <motion.div
        className="h-full rounded-full"
        style={{ background: color }}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ delay, duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}

/** Toggle switch (matches video pill toggles). */
export function Toggle({ on, onChange, dark = false }: { on: boolean; onChange: (v: boolean) => void; dark?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!on);
      }}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-300 ${
        on ? (dark ? "bg-[#d9f799]" : "bg-[#1c1650]") : "bg-[rgba(28,22,80,0.15)]"
      }`}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 500, damping: 32 }}
        className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow ${on ? "left-6" : "left-1"}`}
      />
    </button>
  );
}

/** Animated donut chart that draws segments clockwise. */
export function Donut({
  data,
  size = 180,
  thickness = 18,
  children,
}: {
  data: { name: string; value: number; color: string }[];
  size?: number;
  thickness?: number;
  children?: ReactNode;
}) {
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const total = data.reduce((s, d) => s + d.value, 0);
  let acc = 0;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(28,22,80,0.06)" strokeWidth={thickness} />
        {data.map((d, i) => {
          const len = (d.value / total) * c;
          const offset = acc;
          acc += len;
          return (
            <motion.circle
              key={d.name}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={d.color}
              strokeWidth={thickness}
              strokeLinecap="round"
              strokeDasharray={`${Math.max(0, len - 3)} ${c}`}
              initial={{ strokeDashoffset: -offset - len }}
              animate={{ strokeDashoffset: -offset }}
              transition={{ delay: 0.15 + i * 0.22, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            />
          );
        })}
      </svg>
      {children && <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>}
    </div>
  );
}
