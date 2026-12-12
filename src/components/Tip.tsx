import type { ReactNode } from "react";

const SIDES = {
  top: "bottom-full left-1/2 -translate-x-1/2 translate-y-1 group-hover/tip:translate-y-0 group-focus-within/tip:translate-y-0 mb-2",
  bottom: "top-full left-1/2 -translate-x-1/2 -translate-y-1 group-hover/tip:translate-y-0 group-focus-within/tip:translate-y-0 mt-2",
  left: "right-full top-1/2 -translate-y-1/2 translate-x-1 group-hover/tip:translate-x-0 group-focus-within/tip:translate-x-0 mr-2",
} as const;

interface TipProps {
  label: ReactNode;
  children: ReactNode;
  side?: keyof typeof SIDES;
  className?: string;
}

/**
 * A fast, styled hint for icon-only controls. The control itself should still
 * carry an aria-label: the tip is decoration, not the accessible name.
 */
export function Tip({ label, children, side = "top", className = "" }: TipProps) {
  return (
    <span className={`group/tip relative inline-flex ${className}`}>
      {children}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute z-[140] flex -translate-y-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-night px-3 py-1.5 font-mono text-[12px] leading-none tracking-[0.06em] text-cream opacity-0 shadow-[0_8px_24px_rgba(13,19,43,0.28)] transition-[opacity,transform] delay-150 duration-200 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100 [@media(hover:none)]:hidden ${SIDES[side]}`}
      >
        {label}
      </span>
    </span>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded-[7px] border border-current/30 px-1.5 py-[3px] font-mono text-[12px] font-medium uppercase leading-none tracking-[0.1em]">
      {children}
    </kbd>
  );
}
