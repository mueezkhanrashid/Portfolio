import type Lenis from "lenis";

export const scroller: { lenis: Lenis | null } = { lenis: null };

const ease = (t: number) => 1 - Math.pow(1 - t, 4);

export function scrollToY(y: number) {
  if (scroller.lenis) {
    scroller.lenis.scrollTo(y, { duration: 1.4, easing: ease });
  } else {
    window.scrollTo({ top: y, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
}

export function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  scrollToY(Math.max(0, el.getBoundingClientRect().top + window.scrollY - 88));
}

export function scrollToTop() {
  scrollToY(0);
}
