import { useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, Check, Clock as ClockIcon, Mail, MapPin } from "lucide-react";
import { profile } from "../data/site";
import { scrollToId } from "../lib/scroll";
import ClockTime from "./Clock";
import { Container, ease } from "./Primitives";
import { imageSources } from "./ResponsiveImage";

export default function Landing({ onOpenBooking }: { onOpenBooking: () => void }) {
  const [firstName, ...lastName] = profile.name.split(" ");
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const imageY = useTransform(scrollYProgress, [0, 1], ["0%", "16%"]);
  const copyY = useTransform(scrollYProgress, [0, 1], [0, 110]);
  const copyOpacity = useTransform(scrollYProgress, [0, 0.85], [1, 0]);
  const reduced = useReducedMotion();
  const [copied, setCopied] = useState(false);

  return (
    <section
      ref={ref}
      id="home"
      data-nav="dark"
      className="relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-night text-cream"
    >
      <motion.picture
        className="absolute inset-0 -z-20 h-full w-full"
        style={reduced ? undefined : { y: imageY }}
        initial={reduced ? false : { scale: 1.12 }}
        animate={{ scale: reduced ? 1 : 1.06 }}
        transition={{ duration: 1.5, ease }}
      >
        <source type="image/webp" srcSet={imageSources("/images/hero-studio.jpg")} sizes="100vw" />
        <img src="/images/hero-studio.jpg" alt="Sculptural red and brushed aluminium loops in a midnight-blue design studio" fetchPriority="high" decoding="async" width={1280} height={720} className="h-full w-full object-cover object-[60%_center] md:object-center" />
      </motion.picture>
      <div className="hero-vignette pointer-events-none absolute inset-0 -z-10" />

      <Container className="relative flex min-h-[100svh] flex-col justify-end pb-[clamp(100px,14vh,148px)] pt-[140px] md:pt-[130px]">
        <motion.div style={reduced ? undefined : { y: copyY, opacity: copyOpacity }} className="max-w-[800px]">
          <h1 className="font-display text-[clamp(74px,11.3vw,180px)] font-bold uppercase leading-[0.9] tracking-[-0.055em] text-cream sm:text-[clamp(100px,11.3vw,180px)]">
            <span className="-mb-[0.08em] block overflow-hidden pb-[0.08em]">
              <span className="name-lift inline-block cursor-default">
                <motion.span
                  className="inline-block"
                  initial={reduced ? false : { y: "110%" }}
                  animate={{ y: 0 }}
                  transition={{ duration: 1.1, delay: 0.16, ease }}
                >
                  {firstName.toUpperCase()}
                </motion.span>
              </span>
            </span>
            <span className="-mb-[0.08em] block overflow-hidden pb-[0.08em]">
              <span className="name-lift inline-block cursor-default">
                <motion.span
                  className="inline-block"
                  initial={reduced ? false : { y: "110%" }}
                  animate={{ y: 0 }}
                  transition={{ duration: 1.1, delay: 0.28, ease }}
                >
                  {lastName.join(" ").toUpperCase()}
                  <span className="text-coral">.</span>
                </motion.span>
              </span>
            </span>
          </h1>

          <motion.div
            initial={reduced ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            /* Copy follows the name quickly: a long delay here held back the main paint and the call-to-action. */
            transition={{ duration: 0.6, delay: 0.3, ease }}
            className="mt-9 max-w-[530px] md:mt-11"
          >
            <p className="font-display text-[clamp(20px,2.4vw,30px)] font-medium leading-[1.2] tracking-[-0.04em]">
              Software engineer. Creative by default.
            </p>
            <p className="mt-3 max-w-[460px] text-[15px] leading-[1.65] text-cream/80 sm:text-[16px]">
              {profile.introduction}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-4 sm:mt-8">
              <button
                type="button"
                onClick={() => scrollToId("work")}
                className="group inline-flex h-12 items-center gap-3 rounded-full bg-coral px-6 text-[14px] font-bold text-ink transition-[background-color,transform] hover:bg-cream active:scale-[0.98]"
              >
                Explore selected work
                <ArrowDownRight
                  size={18}
                  className="transition-transform group-hover:translate-x-0.5 group-hover:translate-y-0.5"
                />
              </button>
              <button
                type="button"
                onClick={onOpenBooking}
                className="group inline-flex h-12 items-center gap-2 rounded-full border border-cream/40 px-6 text-[14px] font-semibold text-cream transition-colors hover:border-cream hover:bg-cream hover:text-ink"
              >
                Book an intro call
                <ArrowUpRight
                  size={16}
                  className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(profile.email);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1800);
                  } catch {
                    window.location.href = `mailto:${profile.email}`;
                  }
                }}
                aria-label={copied ? "Email address copied" : "Copy email address"}
                className="group inline-flex h-12 items-center gap-2 text-[14px] font-medium text-cream/75 transition-colors hover:text-cream"
              >
                {copied ? <Check size={16} className="text-coral" /> : <Mail size={16} />}
                {copied ? "Copied" : "Copy email"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      </Container>

      {/* where and when: location and the current time in Pakistan */}
      <div className="absolute inset-x-0 bottom-0 border-t border-white/15">
        <Container className="flex items-center justify-between gap-6 py-4 font-mono text-[12px] uppercase tracking-[0.12em] text-cream/85">
          <span className="flex items-center gap-2.5">
            <MapPin size={14} /> {profile.location}
          </span>
          <span className="hidden items-center gap-2.5 md:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-coral" /> {profile.availability}
          </span>
          <span className="flex items-center gap-2.5">
            <ClockIcon size={14} /> <ClockTime />
          </span>
        </Container>
      </div>
    </section>
  );
}
