import { memo, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, LayoutGrid, List } from "lucide-react";
import { projects, type Project } from "../data/site";
import { Container, Reveal, SectionLabel, ease } from "./Primitives";
import SectionMarker from "./SectionMarker";
import ResponsiveImage from "./ResponsiveImage";

const filters = [
  { id: "all", label: "All work" },
  { id: "product", label: "Products" },
  { id: "tools", label: "Developer tools" },
] as const;
type Filter = (typeof filters)[number]["id"];

function GalleryProject({ project, onOpen, featured }: { project: Project; onOpen: () => void; featured: boolean }) {
  return (
    <article id={`project-${project.id}`}>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`View ${project.title} case study`}
        className={`project-media group relative block w-full overflow-hidden rounded-[18px] bg-night text-left ${featured ? "aspect-[1.45] sm:aspect-[1.85] lg:aspect-[2.2]" : "aspect-[1.5]"}`}
      >
        <ResponsiveImage
          src={project.image}
          alt={project.imageAlt}
          loading="lazy"
          sizes={featured ? "(min-width: 1560px) 1400px, 94vw" : "(min-width: 768px) 45vw, 94vw"}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] group-focus-visible:scale-[1.04]"
        />
        <span className="absolute bottom-5 right-5 flex h-12 w-12 items-center justify-center rounded-full bg-cream text-ink transition-all duration-300 group-hover:rotate-45 group-hover:bg-coral sm:bottom-6 sm:right-6">
          <ArrowUpRight size={23} strokeWidth={1.7} />
        </span>
      </button>
      <div className={`mt-5 flex items-start justify-between gap-5 ${featured ? "border-b border-ink/15 pb-10 sm:mt-7 lg:pb-12" : ""}`}>
        <div className="min-w-0">
          <p className="font-mono text-[12px] uppercase tracking-[0.12em] text-muted">
            {project.category} <span className="mx-1 opacity-45">/</span> {project.year}
          </p>
          <button type="button" onClick={onOpen} className="group mt-2 flex min-h-11 items-center gap-3 text-left">
            <h3 className={`font-display font-semibold leading-none tracking-[-0.065em] ${featured ? "text-[clamp(42px,5.4vw,78px)]" : "text-[clamp(36px,3.5vw,54px)]"}`}>
              {project.title}<span className="text-coral">.</span>
            </h3>
            <ArrowUpRight size={21} className="transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
          </button>
          <p className={`mt-3 max-w-[510px] text-[15px] leading-[1.6] text-ink/65 ${featured ? "sm:text-[17px]" : ""}`}>{project.summary}</p>
        </div>
        <div className="hidden shrink-0 pt-1 text-right sm:block">
          <p className="font-display text-[32px] font-medium leading-none tracking-[-0.065em]">{project.impact}</p>
          <p className="mt-2 max-w-[125px] text-[12px] text-muted">{project.impactLabel}</p>
        </div>
      </div>
    </article>
  );
}

function ProjectRow({ project, onOpen }: { project: Project; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="group grid w-full grid-cols-[72px_1fr_28px] items-center gap-4 border-b border-ink/15 py-5 text-left transition-colors hover:text-[#5141d4] sm:grid-cols-[110px_1fr_140px_32px] sm:gap-7 sm:py-6 lg:grid-cols-[140px_1fr_180px_80px_40px]">
      <div className="aspect-[1.4] overflow-hidden rounded-[9px] bg-night">
        <ResponsiveImage src={project.image} alt="" sizes="150px" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
      </div>
      <div>
        <span className="block font-display text-[26px] font-medium leading-tight tracking-[-0.05em] sm:text-[34px]">{project.title}<span className="text-coral">.</span></span>
        <span className="mt-1 block text-[12px] leading-snug text-muted sm:text-[14px]">{project.category}</span>
      </div>
      <span className="hidden text-[14px] text-ink/70 sm:block">{project.impact} {project.impactLabel}</span>
      <span className="hidden font-mono text-[12px] text-muted lg:block">{project.year}</span>
      <ArrowUpRight size={22} className="justify-self-end transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
    </button>
  );
}

const ProjectExplorer = memo(function ProjectExplorer({ onOpenProject }: { onOpenProject: (project: Project) => void }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<"gallery" | "list">("gallery");
  const filterRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const reduce = useReducedMotion();
  const visible = projects.filter((project) => filter === "all" || project.focus === filter);

  const navigateTabs = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % filters.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + filters.length) % filters.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = filters.length - 1;
    else if (event.key === "ArrowDown") {
      event.preventDefault();
      const firstProject = document.querySelector<HTMLButtonElement>("#project-results [aria-label^='View ']");
      firstProject?.focus();
      return;
    }
    else return;
    event.preventDefault();
    setFilter(filters[next].id);
    filterRefs.current[next]?.focus();
  };

  return (
    <section id="work" data-nav="light" className="bg-cream pb-2 pt-24 text-ink sm:pb-4 sm:pt-28 lg:pb-4 lg:pt-32">
      <Container>
        <div className="grid gap-7 md:grid-cols-12 md:items-end">
          <Reveal className="md:col-span-8">
            <div className="flex items-center justify-between gap-4">
              <SectionLabel number="01">Selected work</SectionLabel>
              <button type="button" onClick={() => setView((current) => current === "gallery" ? "list" : "gallery")} aria-label={view === "gallery" ? "Switch to list view" : "Switch to gallery view"} className="flex h-11 w-11 items-center justify-center rounded-full border border-ink/20 transition-colors hover:bg-ink hover:text-cream sm:hidden">
                {view === "gallery" ? <List size={18} /> : <LayoutGrid size={17} />}
              </button>
            </div>
            <h2 className="mt-6 font-display text-[clamp(46px,6.7vw,102px)] font-semibold leading-[0.98] tracking-[-0.075em]">
              Built to <span className="text-coral">matter.</span>
            </h2>
          </Reveal>
          <Reveal delay={0.08} className="md:col-span-4 md:pb-2">
            <p className="max-w-[350px] text-[16px] leading-[1.65] text-ink/65 md:ml-auto">Engineering meets visual craft. Explore the work, then go behind the build.</p>
          </Reveal>
        </div>

        <div className="mt-10 flex items-end justify-between gap-3 border-b border-ink/20 sm:mt-14">
          <div role="tablist" aria-label="Filter projects" className="flex min-w-0 gap-4 sm:gap-8">
            {filters.map((item, index) => {
              const count = projects.filter((project) => item.id === "all" || project.focus === item.id).length;
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  ref={(node) => { filterRefs.current[index] = node; }}
                  type="button"
                  role="tab"
                  id={`filter-${item.id}`}
                  aria-selected={active}
                  aria-controls="project-results"
                  tabIndex={active ? 0 : -1}
                  onClick={() => setFilter(item.id)}
                  onKeyDown={(event) => navigateTabs(event, index)}
                  className={`relative inline-flex min-h-[56px] items-center gap-1.5 whitespace-nowrap text-[12px] font-medium transition-colors sm:gap-2 sm:text-[14px] ${active ? "text-ink" : "text-muted hover:text-ink"}`}
                >
                  {item.label}<sup className="text-[12px] opacity-60">{String(count).padStart(2, "0")}</sup>
                  {active && <motion.span layoutId="work-tab" className="absolute inset-x-0 -bottom-px h-[2px] bg-coral" transition={{ duration: reduce ? 0 : 0.3, ease }} />}
                </button>
              );
            })}
          </div>
          <div role="group" aria-label="Project layout" className="mb-2 hidden shrink-0 rounded-full border border-ink/15 p-1 sm:flex">
            {(["gallery", "list"] as const).map((layout) => (
              <button key={layout} type="button" onClick={() => setView(layout)} aria-pressed={view === layout} aria-label={`${layout === "gallery" ? "Gallery" : "List"} view`} className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${view === layout ? "bg-ink text-cream" : "text-muted hover:bg-ink/5"}`}>
                {layout === "gallery" ? <LayoutGrid size={15} /> : <List size={17} />}
              </button>
            ))}
          </div>
        </div>

        <div id="project-results" role="tabpanel" aria-labelledby={`filter-${filter}`} className="pt-7 outline-none sm:pt-9" tabIndex={0} aria-live="polite">
          <p className="sr-only" role="status">{visible.length} {visible.length === 1 ? "project" : "projects"} shown.</p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={`${filter}-${view}`} initial={{ opacity: 0, y: reduce ? 0 : 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduce ? 0 : -8 }} transition={{ duration: reduce ? 0 : 0.3, ease }}>
              {view === "list" ? (
                <div>{visible.map((project) => <ProjectRow key={project.id} project={project} onOpen={() => onOpenProject(project)} />)}</div>
              ) : (
                <div className="grid grid-cols-1 gap-x-8 gap-y-11 md:grid-cols-2 lg:gap-x-12 lg:gap-y-14">
                  {visible.map((project, index) => {
                    const featured = visible.length % 2 !== 0 && index === 0;
                    return <div key={project.id} className={featured ? "md:col-span-2" : ""}><GalleryProject project={project} onOpen={() => onOpenProject(project)} featured={featured} /></div>;
                  })}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="mt-7 sm:mt-9">
          <SectionMarker label="02 / The person" target="about" />
        </div>
      </Container>
    </section>
  );
});

export default ProjectExplorer;