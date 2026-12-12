import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import { ArrowUpRight, CalendarClock, Menu, MessageCircleMore, X } from "lucide-react";
import { booking, profile } from "../data/site";
import { scrollToId, scrollToTop } from "../lib/scroll";
import { useScrollLock } from "../lib/useScrollLock";
import Clock from "./Clock";
import { Container, ease } from "./Primitives";

const links = [
  { label: "Work", id: "work" },
  { label: "About", id: "about" },
  { label: "Expertise", id: "expertise" },
];

type Theme = "dark" | "light" | "lilac" | "coral";

export default function Shell({
  onOpenGuide,
  onOpenBooking,
}: {
  onOpenGuide: () => void;
  onOpenBooking: () => void;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [theme, setTheme] = useState<Theme>("dark");
  const [active, setActive] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.35 });

  useScrollLock(menuOpen);

  // The bar takes the colour of the section it is sitting over and marks the current section.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      const offset = 36;
      const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-nav]"));
      const under = sections.find((section) => {
        const bounds = section.getBoundingClientRect();
        return bounds.top <= offset && bounds.bottom > offset;
      });
      const current = under?.dataset.nav;
      setTheme(current === "lilac" || current === "coral" || current === "light" ? current : "dark");
      setScrolled(window.scrollY > 40);

      const probe = window.innerHeight * 0.4;
      const passed = sections.filter((section) => section.getBoundingClientRect().top <= probe);
      setActive(passed[passed.length - 1]?.id ?? "home");
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // While the mobile menu is open: Escape closes it, Tab stays inside, focus returns afterwards.
  useEffect(() => {
    if (!menuOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const focusTimer = window.setTimeout(() => menuRef.current?.querySelector("button")?.focus(), 60);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
      if (event.key !== "Tab") return;
      const items = [
        menuToggleRef.current,
        ...Array.from(menuRef.current?.querySelectorAll<HTMLElement>("button, a[href]") ?? []),
      ].filter((item): item is HTMLElement => Boolean(item));
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus();
    };
  }, [menuOpen]);

  const navigate = (id: string) => {
    if (menuOpen) {
      setMenuOpen(false);
      window.setTimeout(() => scrollToId(id), 180);
    } else {
      scrollToId(id);
    }
  };

  const book = () => {
    setMenuOpen(false);
    onOpenBooking();
  };

  const isLight = !menuOpen && theme !== "dark";
  const lightBackground = theme === "lilac" ? "bg-lilac/95" : theme === "coral" ? "bg-coral/95" : "bg-cream/95";

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-5 focus:top-4 focus:z-[120] focus:rounded-full focus:bg-coral focus:px-5 focus:py-3 focus:text-sm focus:font-semibold focus:text-ink"
      >
        Skip to content
      </a>

      <motion.div
        aria-hidden="true"
        style={{ scaleX: progress }}
        className={`fixed inset-x-0 top-0 z-[90] h-[2px] origin-left ${theme === "coral" && !menuOpen ? "bg-ink" : "bg-coral"}`}
      />

      <header
        className={`fixed inset-x-0 top-0 z-[70] transition-[background-color,color,border-color] duration-500 ${
          menuOpen
            ? "border-b border-white/10 bg-night text-cream"
            : isLight
              ? scrolled
                ? `border-b border-ink/10 ${lightBackground} text-ink`
                : "text-ink"
              : scrolled
                ? "border-b border-white/10 bg-night/90 text-cream"
                : "text-cream"
        }`}
      >
        <Container className="flex h-[76px] items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              scrollToTop();
            }}
            className="flex min-h-11 shrink-0 items-center gap-3 text-left"
            aria-label={`Back to top, ${profile.name}`}
          >
            <span className="inline-flex h-11 items-center font-display text-[25px] font-bold leading-none tracking-[-0.1em]">
              {profile.initials}
              <span className={theme === "coral" && !menuOpen ? "text-cream" : "text-coral"}>.</span>
            </span>
            <span className="hidden border-l border-current/25 pl-3 text-[12px] font-semibold uppercase tracking-[0.16em] sm:block">
              {profile.name}
            </span>
          </button>

          <nav aria-label="Main navigation" className="hidden items-center gap-8 lg:flex">
            {links.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => navigate(link.id)}
                aria-current={active === link.id ? "true" : undefined}
                className={`link-line inline-flex min-h-11 items-center text-[14px] font-medium transition-opacity hover:opacity-70 ${
                  active === link.id ? "is-active" : ""
                }`}
              >
                {link.label}
              </button>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onOpenGuide();
              }}
              aria-label="Open portfolio guide"
              className="flex h-11 w-11 items-center justify-center gap-2 rounded-full border border-current/30 transition-colors hover:border-coral hover:text-coral sm:w-auto sm:px-4"
            >
              <MessageCircleMore size={17} strokeWidth={1.8} />
              <span className="hidden text-[13px] font-semibold sm:block">Ask Milo</span>
            </button>

            <button
              type="button"
              onClick={book}
              className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-[13px] font-bold transition-[background-color,color,transform] active:scale-[0.97] ${
                isLight ? "bg-ink text-cream hover:bg-coral hover:text-ink" : "bg-coral text-ink hover:bg-cream"
              }`}
            >
              <CalendarClock size={15} className="hidden sm:block" />
              Book a call
            </button>

            <button
              ref={menuToggleRef}
              type="button"
              onClick={() => setMenuOpen((value) => !value)}
              className="flex h-11 w-11 items-center justify-center lg:hidden"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
            >
              {menuOpen ? <X size={23} /> : <Menu size={23} />}
            </button>
          </div>
        </Container>
      </header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            ref={menuRef}
            id="mobile-menu"
            initial={{ clipPath: "inset(0 0 100% 0)" }}
            animate={{ clipPath: "inset(0 0 0 0)" }}
            exit={{ clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.55, ease }}
            className="fancy-scroll fancy-scroll--dark fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-night px-5 pb-8 pt-24 text-cream sm:px-8 lg:hidden"
            data-lenis-prevent
          >
            <nav aria-label="Mobile navigation" className="flex flex-col">
              {[...links, { label: "Contact", id: "contact" }].map((link, index) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => navigate(link.id)}
                  className="flex items-center justify-between border-b border-white/15 py-3.5 text-left font-display text-[clamp(30px,7.5vw,50px)] font-semibold tracking-[-0.05em]"
                >
                  <span className="flex items-center gap-3">{link.label}{active === link.id && <span className="h-1.5 w-1.5 rounded-full bg-coral" aria-label="Current section" />}</span>
                  <span className="font-mono text-[12px] tracking-normal text-coral">0{index + 1}</span>
                </button>
              ))}
            </nav>

            <div className="mt-8 flex flex-col gap-3">
              <button
                type="button"
                onClick={book}
                className="group flex w-full items-center justify-between gap-4 rounded-[22px] bg-coral px-6 py-5 text-left text-ink transition-[background-color,transform] hover:bg-cream active:scale-[0.98]"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ink text-cream">
                    <CalendarClock size={22} strokeWidth={1.9} />
                  </span>
                  <div className="min-w-0">
                    <span className="block font-display text-[21px] font-bold leading-tight tracking-[-0.03em]">
                      Book a call
                    </span>
                    <span className="mt-0.5 block text-[13px] font-medium text-ink/75">
                      {booking.durationMinutes}-min intro · {booking.timeZoneLabel}
                    </span>
                  </div>
                </div>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink/10 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight size={20} strokeWidth={2.2} />
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenGuide();
                }}
                className="flex h-14 w-full items-center justify-center gap-2.5 rounded-full border border-white/25 text-[15px] font-semibold text-cream transition-colors hover:border-cream hover:bg-white/10"
              >
                <MessageCircleMore size={18} strokeWidth={1.9} /> Ask Milo anything
              </button>
            </div>

            <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-10 text-[14px] text-cream/75">
              <a className="link-line text-[16px]" href={`mailto:${profile.email}`}>
                {profile.email}
              </a>
              <span className="font-mono text-[12px] uppercase tracking-[0.12em] text-cream/60">
                {profile.city} · <Clock />
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
