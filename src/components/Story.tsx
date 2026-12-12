import { memo, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { experience, profile } from "../data/site";
import { Container, Reveal, SectionLabel } from "./Primitives";
import SectionMarker from "./SectionMarker";
import ResponsiveImage from "./ResponsiveImage";

const Story = memo(function Story() {
  const imageRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: imageRef, offset: ["start end", "end start"] });
  const imageY = useTransform(scrollYProgress, [0, 1], ["-7%", "7%"]);
  const reduced = useReducedMotion();
  const [activeRole, setActiveRole] = useState<number | null>(null);

  return (
    <section id="about" data-nav="light" className="cv-section bg-cream pb-10 pt-8 text-ink sm:pb-12 sm:pt-10 lg:pb-12 lg:pt-8">
      <Container>
        <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch lg:gap-16">
          <div className="flex flex-col justify-between lg:col-span-5">
            <Reveal>
              <SectionLabel number="03">The person</SectionLabel>
              <h2 className="mt-6 font-display text-[clamp(48px,5vw,78px)] font-semibold leading-[1.02] tracking-[-0.075em]">
                A little more <span className="text-[#6354d9]">human</span> than machine.
              </h2>
            </Reveal>
            <Reveal delay={0.1} className="mt-9 max-w-[520px] lg:mt-16">
              <p className="text-[18px] leading-[1.62]">{profile.about}</p>
              <p className="mt-6 text-[16px] leading-[1.7] text-ink/65">{profile.aboutMore}</p>
              <a
                href="/cv.html"
                target="_blank"
                rel="noreferrer"
                className="group mt-8 inline-flex min-h-11 items-center gap-2 border-b border-ink pb-1 text-[14px] font-semibold transition-colors hover:border-coral hover:text-[#c64f38]"
              >
                Read my CV
                <ArrowUpRight size={17} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>
            </Reveal>
          </div>

          <Reveal className="lg:col-span-7">
            <div ref={imageRef} className="relative h-[330px] overflow-hidden rounded-[18px] sm:h-[480px] lg:h-[620px]">
              <motion.div style={reduced ? undefined : { y: imageY }} className="absolute -top-[7%] left-0 h-[114%] w-full">
                <ResponsiveImage src="/images/about-studio.jpg" alt="Sketchbook with interface wireframes and a keyboard on a sunlit studio desk" loading="lazy" sizes="(min-width: 1024px) 55vw, 95vw" width={1248} height={832} className="h-full w-full object-cover" />
              </motion.div>
            </div>
            <p className="mt-3 text-[12px] text-muted">Ideas usually start away from the screen.</p>
          </Reveal>
        </div>

        <div className="mt-20 grid gap-7 border-t border-ink/20 pt-9 md:mt-28 lg:grid-cols-12 lg:gap-16">
          <Reveal className="lg:col-span-5">
            <p className="font-mono text-[12px] uppercase tracking-[0.16em] text-muted">Along the way</p>
            <h3 className="mt-3 max-w-[440px] font-display text-[clamp(32px,3vw,44px)] font-medium leading-[1.1] tracking-[-0.055em]">
              Every chapter taught me a different way to build.
            </h3>
          </Reveal>
          <div className="lg:col-span-7">
            {experience.map((item, index) => {
              const dimmed = activeRole !== null && activeRole !== index;
              return (
                <Reveal key={item.place} delay={index * 0.08}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveRole(index)}
                    onMouseLeave={() => setActiveRole(null)}
                    onFocus={() => setActiveRole(index)}
                    onBlur={() => setActiveRole(null)}
                    aria-label={`${item.role}, ${item.place}, ${item.years}`}
                    className={`group grid w-full grid-cols-[78px_1fr] items-baseline gap-3 border-b border-ink/15 py-5 text-left outline-none transition-[opacity,transform] duration-300 first:pt-1 hover:translate-x-1 focus-visible:translate-x-1 sm:grid-cols-[120px_1fr_auto] ${
                      dimmed ? "opacity-40" : "opacity-100"
                    }`}
                  >
                    <span className="font-mono text-[12px] text-muted">{item.years}</span>
                    <span className="font-display text-[18px] font-medium tracking-[-0.035em] transition-colors group-hover:text-[#5141d4] sm:text-[21px]">{item.role}</span>
                    <span className="col-start-2 text-[13px] text-muted transition-colors group-hover:text-ink sm:col-auto sm:text-right">{item.place}</span>
                  </button>
                </Reveal>
              );
            })}
          </div>
        </div>

        <div className="mt-7 border-t border-ink/10 pt-1 sm:mt-9">
          <SectionMarker label="03 / What I do" target="expertise" />
        </div>
      </Container>
    </section>
  );
});

export default Story;