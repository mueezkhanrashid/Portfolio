import { useCallback, useEffect, useState } from "react";
import Lenis from "lenis";
import { MotionConfig } from "framer-motion";
import Shell from "./components/Shell";
import Landing from "./components/Landing";
import ProjectExplorer from "./components/ProjectExplorer";
import Story from "./components/Story";
import Expertise from "./components/Expertise";
import ReachOut from "./components/ReachOut";
import GuideBot from "./components/GuideBot";
import CallScheduler from "./components/CallScheduler";
import CaseStudy from "./components/CaseStudy";
import ErrorBoundary from "./components/ErrorBoundary";
import { projects, type Project } from "./data/site";
import { scroller } from "./lib/scroll";

function CrashScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-night px-6 text-center text-cream">
      <p className="font-display text-[28px] font-semibold tracking-[-0.04em]">Something went wrong.</p>
      <p className="max-w-[36ch] text-[16px] leading-[1.6] text-cream/75">
        The page hit an unexpected error. Reloading usually fixes it.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="h-12 rounded-full bg-coral px-6 text-[14px] font-bold text-ink"
      >
        Reload the page
      </button>
    </div>
  );
}

export default function App() {
  const [guideOpen, setGuideOpen] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);

  // The guide, the booking dialog and the case studies never overlap: opening one closes the other.
  const openGuide = useCallback(() => {
    setBookingOpen(false);
    setSelectedProject(null);
    setGuideOpen(true);
  }, []);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const openBooking = useCallback(() => {
    setGuideOpen(false);
    setSelectedProject(null);
    setBookingOpen(true);
  }, []);
  const closeBooking = useCallback(() => setBookingOpen(false), []);
  const openProject = useCallback((project: Project) => {
    setGuideOpen(false);
    setBookingOpen(false);
    setSelectedProject(project);
  }, []);
  const openProjectById = useCallback(
    (id: string) => {
      const project = projects.find((item) => item.id === id);
      if (project) openProject(project);
    },
    [openProject]
  );
  const closeProject = useCallback(() => setSelectedProject(null), []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    scroller.lenis = lenis;
    let raf = 0;
    const loop = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (!raf && !document.hidden) raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      lenis.destroy();
      scroller.lenis = null;
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary fallback={<CrashScreen />}>
        <div className="bg-cream font-sans text-ink antialiased">
          <Shell onOpenGuide={openGuide} onOpenBooking={openBooking} />
          <main id="main" tabIndex={-1} className="outline-none">
            <Landing onOpenBooking={openBooking} />
            <ProjectExplorer onOpenProject={openProject} />
            <Story />
            <Expertise />
          </main>
          <ReachOut onOpenBooking={openBooking} />
          <GuideBot
            open={guideOpen}
            onOpen={openGuide}
            onClose={closeGuide}
            onOpenProject={openProjectById}
            onOpenBooking={openBooking}
          />
          <CallScheduler open={bookingOpen} onClose={closeBooking} />
          <CaseStudy project={selectedProject} onClose={closeProject} onNavigate={openProject} onBookCall={openBooking} />
        </div>
      </ErrorBoundary>
    </MotionConfig>
  );
}
