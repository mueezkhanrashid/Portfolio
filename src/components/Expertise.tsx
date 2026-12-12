import { memo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Minus, Plus } from "lucide-react";
import { expertise } from "../data/site";
import { scrollToId } from "../lib/scroll";
import { Container, Reveal, SectionLabel, ease } from "./Primitives";
import SectionMarker from "./SectionMarker";

const Expertise = memo(function Expertise() {
  const [open, setOpen] = useState<number | null>(0);
  const triggers = useRef<Array<HTMLButtonElement | null>>([]);

  const move = (index: number, direction: -1 | 1) => {
    const next = (index + direction + expertise.length) % expertise.length;
    setOpen(next);
    triggers.current[next]?.focus();
  };

  /** Jump straight to an item (used by Home and End). */
  const goTo = (index: number) => {
    setOpen(index);
    triggers.current[index]?.focus();
  };

  return (
    <section id="expertise" data-nav="dark" className="cv-section bg-night pb-10 pt-8 text-cream sm:pb-12 sm:pt-10 lg:pb-14 lg:pt-8">
      <Container>
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <Reveal className="lg:col-span-8">
            <SectionLabel number="04" light>What I do</SectionLabel>
            <h2 className="mt-6 max-w-[830px] font-display text-[clamp(48px,6.4vw,98px)] font-semibold leading-[0.98] tracking-[-0.075em]">
              Built to think. <span className="text-coral">Made to feel.</span>
            </h2>
          </Reveal>
          <Reveal delay={0.1} className="lg:col-span-4 lg:pb-2">
            <p className="max-w-[320px] text-[16px] leading-[1.6] text-cream/60 lg:ml-auto">
              Three disciplines that come together to make ambitious ideas useful in the real world.
            </p>
          </Reveal>
        </div>

        <div className="mt-16 border-t border-cream/20 lg:mt-20">
          {expertise.map((item, index) => {
            const expanded = open === index;
            return (
              <div key={item.number} className="border-b border-cream/20">
                <button
                  ref={(node) => { triggers.current[index] = node; }}
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={`expertise-panel-${index}`}
                  onClick={() => setOpen(expanded ? null : index)}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowDown") { event.preventDefault(); move(index, 1); }
                    else if (event.key === "ArrowUp") { event.preventDefault(); move(index, -1); }
                    else if (event.key === "Home") { event.preventDefault(); goTo(0); }
                    else if (event.key === "End") { event.preventDefault(); goTo(expertise.length - 1); }
                  }}
                  className="group grid w-full grid-cols-[38px_1fr_36px] items-center gap-3 py-6 text-left sm:grid-cols-[70px_1fr_50px] sm:gap-6 lg:py-8"
                >
                  <span className="relative flex items-center gap-2 font-mono text-[12px] text-coral">
                    {item.number}
                    <span className={`h-1 w-1 rounded-full transition-opacity ${expanded ? "bg-coral opacity-100" : "bg-cream/40 opacity-0 group-hover:opacity-100"}`} />
                  </span>
                  <span className={`font-display text-[clamp(27px,3.4vw,52px)] font-medium leading-[1.08] tracking-[-0.06em] transition-colors duration-300 ${expanded ? "text-coral" : "text-cream group-hover:text-coral"}`}>
                    {item.title}
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full border border-cream/40 transition-colors group-hover:border-coral group-hover:bg-coral group-hover:text-ink sm:h-11 sm:w-11">
                    {expanded ? <Minus size={18} /> : <Plus size={18} />}
                  </span>
                </button>
                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.div
                      id={`expertise-panel-${index}`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.45, ease }}
                      className="overflow-hidden"
                    >
                      <div className="grid gap-5 pb-8 pl-[51px] sm:pl-[94px] md:grid-cols-2 md:gap-10 lg:pb-10">
                        <p className="max-w-[520px] text-[16px] leading-[1.65] text-cream/75">{item.description}</p>
                        <p className="max-w-[420px] font-mono text-[12px] leading-[1.7] text-cream/45">{item.detail}</p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        <Reveal className="mt-12 flex justify-end">
          <button
            type="button"
            onClick={() => scrollToId("contact")}
            className="group inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold text-cream transition-colors hover:text-coral"
          >
            Have something in mind? Let's talk
            <ArrowUpRight size={18} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        </Reveal>

        <div className="mt-6 border-t border-cream/10 pt-2">
          <SectionMarker label="04 / Let's talk" target="contact" dark />
        </div>
      </Container>
    </section>
  );
});

export default Expertise;