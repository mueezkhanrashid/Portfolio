import { useState } from "react";
import { ArrowUpRight, CalendarClock, Check, Copy, MoveUpRight } from "lucide-react";
import { booking, profile } from "../data/site";
import { copyText } from "../lib/clipboard";
import { scheduleLabel } from "../lib/booking";
import { scrollToTop } from "../lib/scroll";
import { ShareMenu } from "./Menu";
import Clock from "./Clock";
import { Container, Reveal, SectionLabel } from "./Primitives";
import { Tip } from "./Tip";

const LABEL = "font-mono text-[12px] uppercase tracking-[0.14em] text-ink";

export default function ReachOut({ onOpenBooking }: { onOpenBooking: () => void }) {
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");

  const copyAddress = async () => {
    const ok = await copyText(profile.email);
    setCopied(ok ? "done" : "failed");
    window.setTimeout(() => setCopied("idle"), 2200);
  };

  return (
    <footer id="contact" data-nav="coral" className="relative overflow-hidden bg-coral text-ink">
      <Container className="relative flex min-h-[730px] flex-col justify-between pb-8 pt-24 sm:pt-28 lg:min-h-[800px] lg:pt-32">
        <div>
          <Reveal>
            <SectionLabel number="05">Have a project?</SectionLabel>
            <h2 className="mt-9 max-w-[1150px] font-display text-[clamp(54px,10vw,158px)] font-semibold uppercase leading-[0.96] tracking-[-0.05em]">
              LET'S
              <span className="hidden sm:inline"> </span>
              <br className="sm:hidden" />
              MAKE
              <br />
              IT REAL<span className="text-cream">.</span>
            </h2>
          </Reveal>

          <Reveal delay={0.14} className="mt-12 flex flex-col gap-7 sm:mt-14 lg:flex-row lg:items-end lg:justify-between">
            <p className="max-w-[360px] text-[17px] leading-[1.55] text-ink">
              Bring the ambitious idea, the messy problem, or the early sketch. I'll bring curiosity and a plan.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={onOpenBooking}
                className="group inline-flex h-14 items-center justify-center gap-3 rounded-full bg-ink px-7 text-[15px] font-semibold text-cream transition-[background-color,color,transform] hover:bg-cream hover:text-ink active:scale-[0.98]"
              >
                <CalendarClock size={19} /> Book a call
                <ArrowUpRight
                  size={17}
                  className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </button>
              <a
                href={`mailto:${profile.email}?subject=${encodeURIComponent("Let's make something great")}`}
                className="inline-flex h-14 items-center justify-center rounded-full border border-ink px-7 text-[15px] font-semibold text-ink transition-colors hover:bg-ink hover:text-cream"
              >
                Email instead
              </a>
            </div>
          </Reveal>
        </div>

        <div data-signoff className="mt-24 border-t border-ink/25 pt-6 sm:mt-32">
          <div className="grid gap-7 sm:grid-cols-2 sm:items-start lg:grid-cols-3">
            <div>
              <p className={LABEL}>Email</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <a href={`mailto:${profile.email}`} className="link-line inline-flex min-h-11 items-center text-[16px] font-semibold sm:text-[18px]">
                  {profile.email}
                </a>
                <Tip side="top" label={copied === "done" ? "Copied" : copied === "failed" ? "Select and copy" : "Copy email"}>
                  <button
                    type="button"
                    onClick={copyAddress}
                    aria-label={copied === "done" ? "Email address copied" : "Copy email address"}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-ink/50 transition-[background-color,color,border-color] duration-200 hover:bg-ink hover:text-cream active:scale-95"
                  >
                    {copied === "done" ? <Check size={15} /> : <Copy size={15} />}
                  </button>
                </Tip>
                <span aria-live="polite" className="sr-only">
                  {copied === "done" ? "Email address copied" : copied === "failed" ? "Copying failed" : ""}
                </span>
              </div>
            </div>

            <div>
              <p className={LABEL}>Local time</p>
              <p className="mt-3 text-[16px] font-medium">
                {profile.location} <span className="font-normal">/</span> <Clock />
              </p>
            </div>

            <div>
              <p className={LABEL}>Calls</p>
              <p className="mt-3 text-[16px] font-medium">
                {scheduleLabel()} <span className="font-normal">{booking.timeZoneLabel}</span>
              </p>
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-ink/20 pt-5 text-[13px] text-ink">
            <span>
              Copyright {new Date().getFullYear()} {profile.name}
            </span>
            <div className="flex items-center gap-3">
              <ShareMenu side="top" />
              <button
                type="button"
                onClick={scrollToTop}
                className="group flex min-h-11 items-center gap-2 text-[14px] font-semibold"
              >
                Back to top
                <MoveUpRight
                  size={17}
                  className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </button>
            </div>
            <span className="font-display text-[19px] font-bold tracking-[-0.1em]">{profile.initials}.</span>
          </div>
        </div>
      </Container>
    </footer>
  );
}
