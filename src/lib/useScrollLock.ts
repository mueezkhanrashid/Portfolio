import { useEffect } from "react";
import { scroller } from "./scroll";

let locks = 0;
let saved: { overflow: string; paddingRight: string } | null = null;

/**
 * Freeze page scrolling while an overlay is open, and hold the layout still:
 * hiding the page scrollbar would otherwise slide everything a few pixels right.
 */
export function useScrollLock(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const body = document.body;

    if (locks === 0) {
      saved = { overflow: body.style.overflow, paddingRight: body.style.paddingRight };
      const gap = window.innerWidth - document.documentElement.clientWidth;
      scroller.lenis?.stop();
      if (gap > 0) body.style.paddingRight = `${gap}px`;
      body.style.overflow = "hidden";
    }
    locks += 1;

    return () => {
      locks -= 1;
      if (locks > 0 || !saved) return;
      scroller.lenis?.start();
      body.style.overflow = saved.overflow;
      body.style.paddingRight = saved.paddingRight;
      saved = null;
    };
  }, [active]);
}
