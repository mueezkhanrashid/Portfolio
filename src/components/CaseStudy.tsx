import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useMotionValue, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, CalendarClock, X } from "lucide-react";
import { projects, type Project } from "../data/site";
import { useDialogFocus } from "../lib/useDialog";
import { useScrollLock } from "../lib/useScrollLock";
import { ease } from "./Primitives";
import ResponsiveImage from "./ResponsiveImage";

export default function CaseStudy({
  project,
  onClose,
  onNavigate,
  onBookCall,
}: {
  project: Project | null;
  onClose: () => void;
  onNavigate: (project: Project) => void;
  onBookCall: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const progress = useMotionValue(0);
  const reduced = useReducedMotion();
  const open = Boolean(project);
  const index = projects.findIndex((item) => item.id === project?.id);
  const next = projects[(index + 1) % projects.length];
  const previous = projects[(index - 1 + projects.length) % projects.length];

  useScrollLock(open);
  useDialogFocus(dialogRef, open, onClose, () => closeRef.current?.focus());

  useEffect(() => {
    if (contentRef.current) contentRef.current.scrollTop = 0;
    progress.set(0);
  }, [project?.id, progress]);

  const jumpToStory = () => {
    const container = contentRef.current;
    const story = container?.querySelector<HTMLElement>("[data-case-story]");
    if (!container || !story) return;
    const top = story.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop - 24;
    container.scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
  };

  return createPortal(
    <AnimatePresence>
      {project && (
        <motion.div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-night/80 sm:p-5"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
          onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
        >
          <motion.div
            ref={dialogRef}
            role="dialog" aria-modal="true" aria-labelledby="case-title" tabIndex={-1}
            className="relative flex h-[100dvh] w-full max-w-[1160px] flex-col overflow-hidden bg-cream text-ink outline-none sm:h-[min(94dvh,1000px)] sm:rounded-[22px]"
            initial={{ opacity: 0, y: reduced ? 0 : 32 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduced ? 0 : 24 }} transition={{ duration: 0.4, ease }}
          >
            <header className="relative z-10 flex h-[72px] shrink-0 items-center justify-between gap-4 border-b border-ink/12 bg-cream px-5 sm:px-9">
              <div className="flex min-w-0 items-center gap-3 text-[13px]">
                <button type="button" onClick={onClose} aria-label="Back to selected work" className="inline-flex min-h-11 min-w-11 items-center gap-2 text-muted transition-colors hover:text-ink"><ArrowLeft size={16} /><span className="hidden sm:inline">All work</span></button>
                <span className="hidden text-ink/25 sm:inline">/</span>
                <span className="truncate font-semibold">{project.title}</span>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="font-mono text-[12px] tabular-nums text-muted">{String(index + 1).padStart(2, "0")} / {String(projects.length).padStart(2, "0")}</span>
                <button ref={closeRef} type="button" onClick={onClose} aria-label="Close case study" className="flex h-11 w-11 items-center justify-center rounded-full bg-ink text-cream transition-colors hover:bg-coral hover:text-ink"><X size={18} /></button>
              </div>
              <motion.div aria-hidden="true" style={{ scaleX: progress }} className="absolute bottom-0 left-0 h-[2px] w-full origin-left bg-coral" />
            </header>

            <div
              ref={contentRef} data-lenis-prevent className="fancy-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain"
              onScroll={(event) => { const el = event.currentTarget; progress.set(el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight)); }}
            >
              <div className="px-5 pb-8 pt-8 sm:px-10 sm:pb-10 sm:pt-12">
                <div className="flex items-center gap-3 font-mono text-[12px] uppercase tracking-[0.12em] text-muted">
                  <span>{project.category}</span><span className="opacity-35">/</span><span>{project.year}</span>
                </div>
                <div className="mt-5 grid gap-6 sm:grid-cols-12 sm:items-end">
                  <div className="sm:col-span-8">
                    <h2 id="case-title" className="font-display text-[clamp(56px,8.5vw,112px)] font-semibold leading-[0.95] tracking-[-0.075em]">{project.title}<span className="text-coral">.</span></h2>
                    <p className="mt-5 max-w-[590px] text-[clamp(18px,2.2vw,25px)] leading-[1.45] text-ink/75">{project.summary}</p>
                  </div>
                  <div className="sm:col-span-4 sm:text-right">
                    <button type="button" onClick={jumpToStory} className="group inline-flex min-h-11 items-center gap-2 text-[13px] font-semibold"><span className="link-line">Behind the build</span><ArrowDown size={16} className="transition-transform group-hover:translate-y-1" /></button>
                  </div>
                </div>
              </div>

              <ResponsiveImage src={project.image} alt={project.imageAlt} sizes="(min-width: 1160px) 1160px, 100vw" className="aspect-[1.5] w-full bg-night object-cover sm:aspect-[2.05]" />

              <div className="px-5 pb-8 sm:px-10 sm:pb-12">
                <div data-case-story className="grid gap-7 border-b border-ink/15 py-9 sm:grid-cols-12 sm:gap-10 sm:py-12">
                  <div className="sm:col-span-4">
                    <p className="font-mono text-[12px] uppercase tracking-[0.12em] text-muted">The result</p>
                    <p className="mt-4 font-display text-[58px] font-semibold leading-none tracking-[-0.075em] text-[#d74e33]">{project.impact}</p>
                    <p className="mt-2 text-[14px] text-ink/65">{project.impactLabel}</p>
                  </div>
                  <div className="sm:col-span-8">
                    <p className="font-mono text-[12px] uppercase tracking-[0.12em] text-muted">Built with</p>
                    <p className="mt-4 max-w-[540px] font-display text-[24px] font-medium leading-[1.4] tracking-[-0.035em]">{project.tools.join(" / ")}</p>
                  </div>
                </div>

                <div className="py-3 sm:py-4">
                  {[["01", "The challenge", project.challenge], ["02", "The approach", project.approach], ["03", "The outcome", project.outcome]].map(([number, label, copy]) => (
                    <section key={label} className="grid gap-3 border-b border-ink/12 py-7 sm:grid-cols-12 sm:gap-10 sm:py-8">
                      <h3 className="flex items-baseline gap-3 text-[16px] font-semibold sm:col-span-4"><span className="font-mono text-[12px] font-normal text-muted">{number}</span>{label}</h3>
                      <p className="max-w-[620px] text-[16px] leading-[1.75] text-ink/70 sm:col-span-8">{copy}</p>
                    </section>
                  ))}
                </div>

                <div className="flex flex-col gap-5 py-8 sm:flex-row sm:items-center sm:justify-between">
                  <div><p className="font-display text-[27px] font-medium leading-tight tracking-[-0.045em]">Your idea could be next.</p><p className="mt-1 text-[14px] text-muted">A short conversation is a good place to start.</p></div>
                  <button type="button" onClick={onBookCall} className="group inline-flex h-12 w-fit items-center gap-3 rounded-full bg-ink px-6 text-[14px] font-semibold text-cream transition-colors hover:bg-coral hover:text-ink"><CalendarClock size={17} />Book an intro call<ArrowUpRight size={17} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></button>
                </div>

                <nav aria-label="Case study navigation" className="grid grid-cols-2 gap-4 border-t border-ink/20 pt-6 sm:gap-8">
                  <button type="button" onClick={() => onNavigate(previous)} className="group flex min-h-[86px] items-center gap-3 rounded-[14px] px-1 py-2 text-left transition-colors hover:text-[#5141d4] sm:gap-4">
                    <ArrowLeft size={20} className="shrink-0 transition-transform group-hover:-translate-x-1" />
                    <span><span className="block text-[12px] text-muted">Previous project</span><span className="mt-1 block font-display text-[23px] font-medium tracking-[-0.045em]">{previous.title}</span></span>
                  </button>
                  <button type="button" onClick={() => onNavigate(next)} className="group flex min-h-[86px] items-center justify-end gap-3 rounded-[14px] px-1 py-2 text-right transition-colors hover:text-[#5141d4] sm:gap-4">
                    <span><span className="block text-[12px] text-muted">Next project</span><span className="mt-1 block font-display text-[23px] font-medium tracking-[-0.045em]">{next.title}</span></span>
                    <div className="hidden h-16 w-[90px] overflow-hidden rounded-[9px] sm:block"><ResponsiveImage src={next.image} alt="" sizes="100px" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" /></div>
                    <ArrowRight size={20} className="shrink-0 transition-transform group-hover:translate-x-1" />
                  </button>
                </nav>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}