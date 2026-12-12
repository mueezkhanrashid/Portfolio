import { useRef } from "react";
import { motion, useInView } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { scrollToId } from "../lib/scroll";
import { ease } from "./Primitives";

/**
 * A slim labelled rule that closes a section: an invitation to the next one,
 * a line that draws itself in on scroll, and a real target to click.
 * It gives the space between sections a purpose instead of leaving dead air.
 */
export default function SectionMarker({
  label,
  target,
  dark = false,
}: {
  label: string;
  target: string;
  dark?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-10% 0px" });

  return (
    <div ref={ref} data-section-marker="" className={`flex items-center gap-5 py-2 ${dark ? "text-cream/60" : "text-muted"}`}>
      <button
        type="button"
        onClick={() => scrollToId(target)}
        className="group inline-flex min-h-11 shrink-0 items-center gap-2 text-[12px] uppercase tracking-[0.16em] transition-colors hover:text-ink dark:hover:text-cream"
      >
        Next <span className={dark ? "text-coral" : "text-ink"}>{label}</span>
        <ArrowUpRight
          size={13}
          className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
        />
      </button>
      <motion.span
        aria-hidden="true"
        className={`block h-px flex-1 origin-left ${dark ? "bg-cream/25" : "bg-ink/20"}`}
        initial={{ scaleX: 0 }}
        animate={inView ? { scaleX: 1 } : {}}
        transition={{ duration: 1.1, ease }}
      />
    </div>
  );
}
