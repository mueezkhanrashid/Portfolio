import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUp,
  ArrowUpRight,
  CalendarClock,
  Layers,
  Mail,
  RotateCcw,
  Sparkles,
  X,
  type LucideIcon,
} from "lucide-react";
import { booking, profile, projects, type Project } from "../data/site";
import { loadBookings, longDay, nextAvailableDay, scheduleLabel, slotsFor, today, utcLabel } from "../lib/booking";
import { askMilo, INITIAL_CONTEXT, type BotAction, type BotContext } from "../lib/miloEngine";
import { scrollToId } from "../lib/scroll";
import { createRateLimiter, isAllowedUrl, openSafeExternal, sanitizeSingleLine } from "../lib/security";
import { useDialogFocus } from "../lib/useDialog";
import { useScrollLock } from "../lib/useScrollLock";
import { ease } from "./Primitives";
import { Kbd, Tip } from "./Tip";
import ResponsiveImage from "./ResponsiveImage";

interface Message {
  id: number;
  from: "guide" | "visitor";
  text: string;
  action?: BotAction;
  card?: "booking";
  projectCard?: Project;
  suggestions?: string[];
}

interface Shortcut {
  label: string;
  hint: string;
  icon: LucideIcon;
  tint: string;
  /** Question to ask, or null to open the booking dialog directly. */
  question: string | null;
}

const SHORTCUTS: Shortcut[] = [
  { label: "The work", hint: `${projects.length} case studies`, icon: Layers, tint: "bg-lilac text-ink", question: "Show me the work" },
  {
    label: "Skills",
    hint: "Stack & craft",
    icon: Sparkles,
    tint: "bg-coral/25 text-[#b8402a]",
    question: "What are Mueez's skills?",
  },
  {
    label: "Book a call",
    hint: `${booking.durationMinutes} min · ${booking.timeZoneLabel}`,
    icon: CalendarClock,
    tint: "bg-ink text-cream",
    question: null,
  },
  {
    label: "Next free slot",
    hint: "Live PKT schedule",
    icon: Mail,
    tint: "bg-cream-deep text-ink",
    question: "When is the next available slot?",
  },
];

const INITIAL_MESSAGE = (): Message => ({
  id: 0,
  from: "guide",
  text: `Hi, I'm Milo — ${profile.firstName}'s on-page assistant. Ask me anything about ${profile.firstName}'s projects, tech stack, experience, live ${profile.city} time, or the next open slot for a call.`,
});

/** Milo's face: a coral tile with eyes that blink, and bob while thinking. */
function MiloAvatar({ size, thinking = false }: { size: number; thinking?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      className={`shrink-0 ${thinking ? "milo-thinking" : ""}`}
    >
      <rect x="2" y="2" width="44" height="44" rx="16" fill="#ff7254" />
      <path
        d="M11 12c3-4 8-6 13-6"
        stroke="rgba(255,255,255,0.6)"
        strokeWidth="2.6"
        strokeLinecap="round"
        fill="none"
      />
      <g className="milo-eyes">
        <rect x="15" y="18" width="5.5" height="10" rx="2.75" fill="#15192e" />
        <rect x="27.5" y="18" width="5.5" height="10" rx="2.75" fill="#15192e" />
      </g>
      <path d="M18.5 33c2.8 2.6 8.2 2.6 11 0" stroke="#15192e" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function BookingCard({ onPick }: { onPick: () => void }) {
  const nextSlot = useMemo(() => {
    const now = Date.now();
    const mine = loadBookings().map((item) => item.start);
    const day = nextAvailableDay(today(now), now, mine);
    if (!day) return null;
    const slot = slotsFor(day, now, mine)
      .flatMap((group) => group.slots)
      .find((item) => item.available);
    return slot ? `${longDay(day)} · ${slot.label} ${booking.timeZoneLabel}` : null;
  }, []);

  return (
    <div className="overflow-hidden rounded-[18px] border border-ink/10 bg-white shadow-[0_2px_10px_rgba(21,25,46,0.06)]">
      <div className="flex items-center gap-3 bg-lilac/70 px-4 py-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-cream">
          <CalendarClock size={19} />
        </span>
        <div className="min-w-0">
          <p className="font-display text-[16px] font-semibold leading-tight tracking-[-0.02em]">
            {booking.callTitle}
          </p>
          <p className="text-[12px] text-ink/70">
            {booking.durationMinutes} minutes · {booking.timeZoneLabel} ({utcLabel})
          </p>
        </div>
      </div>
      <div className="px-4 pb-4 pt-3">
        {nextSlot ? (
          <p className="text-[13px] leading-[1.45] text-ink/80">
            <span className="font-mono text-[12px] uppercase tracking-[0.1em] text-[#5141d4]">Next open</span>
            <span className="mt-0.5 block font-semibold text-ink">{nextSlot}</span>
          </p>
        ) : (
          <p className="text-[13px] leading-[1.5] text-ink/70">
            {scheduleLabel()} · {profile.city} time
          </p>
        )}
        <button
          type="button"
          onClick={onPick}
          className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-coral text-[14px] font-semibold text-ink transition-[background-color,color,transform] hover:bg-ink hover:text-cream active:scale-[0.98]"
        >
          Choose a time <ArrowUpRight size={16} />
        </button>
      </div>
    </div>
  );
}

function ProjectCard({ project, onOpen }: { project: Project; onOpen: () => void }) {
  return (
    <div className="overflow-hidden rounded-[18px] border border-ink/10 bg-white shadow-[0_2px_10px_rgba(21,25,46,0.06)]">
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-night">
        <ResponsiveImage
          src={project.image}
          alt={project.imageAlt}
          loading="lazy"
          sizes="320px"
          decoding="async"
          className="h-full w-full object-cover"
        />
        <span className="absolute right-2.5 top-2.5 rounded-full bg-night/85 px-2.5 py-1 font-mono text-[12px] font-medium text-cream">
          {project.impact} {project.impactLabel}
        </span>
      </div>
      <div className="p-3.5">
        <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-muted">
          {project.category} · {project.year}
        </p>
        <p className="mt-0.5 font-display text-[17px] font-semibold tracking-[-0.03em] text-ink">
          {project.title}
          <span className="text-coral">.</span>
        </p>
        <div className="mt-2 flex flex-wrap gap-1">
          {project.tools.map((tool) => (
            <span key={tool} className="rounded-full bg-cream px-2 py-0.5 text-[12px] font-medium text-ink/75">
              {tool}
            </span>
          ))}
        </div>
        <button
          type="button"
          onClick={onOpen}
          className="mt-3 inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full bg-ink text-[13px] font-semibold text-cream transition-colors hover:bg-coral hover:text-ink"
        >
          Open case study <ArrowUpRight size={15} />
        </button>
      </div>
    </div>
  );
}

export default function GuideBot({
  open,
  onOpen,
  onClose,
  onOpenProject,
  onOpenBooking,
}: {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onOpenProject: (id: string) => void;
  onOpenBooking: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const nextId = useRef(1);
  const timer = useRef<number | null>(null);
  const contextRef = useRef<BotContext>(INITIAL_CONTEXT);
  const limiter = useRef(createRateLimiter(350, 25, 60_000));

  const [launcher, setLauncher] = useState(false);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const [messages, setMessages] = useState<Message[]>(() => [INITIAL_MESSAGE()]);

  useScrollLock(open);
  useDialogFocus(panelRef, open, onClose, (root) => root.querySelector<HTMLInputElement>("input")?.focus());

  // The launcher appears once the visitor is past the first screen, and steps aside at the footer.
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const contact = document.getElementById("contact");
      const atFooter = contact ? contact.getBoundingClientRect().top < window.innerHeight * 0.8 : false;
      // Step aside for a section marker (or the footer link row) so nothing overlaps.
      const overMarker = [...document.querySelectorAll("[data-section-marker], #contact [data-signoff]")].some((element) => {
        const bounds = element.getBoundingClientRect();
        return bounds.bottom > 0 && bounds.top < window.innerHeight;
      });
      setLauncher(window.scrollY > window.innerHeight * 0.72 && !atFooter && !overMarker);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [open]);

  useEffect(() => {
    const area = scrollRef.current;
    if (area) area.scrollTo({ top: area.scrollHeight, behavior: "smooth" });
  }, [messages, typing, open]);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    []
  );

  const resetChat = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    setTyping(false);
    contextRef.current = INITIAL_CONTEXT;
    setMessages([INITIAL_MESSAGE()]);
    inputRef.current?.focus();
  };

  const send = (value: string) => {
    const question = sanitizeSingleLine(value, 220);
    if (!question || typing) return;
    if (!limiter.current.allow()) return;

    const visitorId = nextId.current++;
    const guideId = nextId.current++;
    setMessages((previous) => [...previous, { id: visitorId, from: "visitor", text: question }]);
    setText("");
    setTyping(true);

    timer.current = window.setTimeout(() => {
      const response = askMilo(question, contextRef.current);
      contextRef.current = response.nextContext;
      setMessages((previous) => [
        ...previous,
        {
          id: guideId,
          from: "guide",
          text: response.text,
          action: response.action,
          card: response.card,
          projectCard: response.projectCard,
          suggestions: response.suggestions,
        },
      ]);
      setTyping(false);
      timer.current = null;
    }, 320);
  };

  const run = (action: BotAction) => {
    if (action.kind === "email") {
      const href = `mailto:${action.target}?subject=${encodeURIComponent(`Hello ${profile.firstName}`)}`;
      if (isAllowedUrl(href, ["mailto:"])) window.location.href = href;
      return;
    }
    if (action.kind === "cv") {
      openSafeExternal(`${window.location.origin}${action.target}`);
      return;
    }
    onClose();
    if (action.kind === "booking") onOpenBooking();
    else if (action.kind === "project") window.setTimeout(() => onOpenProject(action.target), 180);
    else window.setTimeout(() => scrollToId(action.target), 180);
  };

  const useShortcut = (shortcut: Shortcut) => {
    if (shortcut.question) send(shortcut.question);
    else onOpenBooking();
  };

  const latestMessage = messages[messages.length - 1];
  const latestSuggestions =
    !typing && latestMessage?.from === "guide" && messages.length > 1 ? latestMessage.suggestions : undefined;

  return (
    <>
      {/* launcher */}
      <AnimatePresence>
        {!open && launcher && (
          <motion.button
            type="button"
            onClick={onOpen}
            initial={{ opacity: 0, y: 24, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.9 }}
            transition={{ duration: 0.4, ease }}
            aria-label="Ask Milo, portfolio guide"
            className="fixed bottom-[84px] right-5 z-[75] sm:bottom-7 flex h-14 w-14 items-center justify-center rounded-full bg-night pl-2 text-cream shadow-[0_14px_40px_rgba(13,19,43,0.3)] transition-colors hover:bg-ink sm:bottom-7 sm:right-7 sm:w-auto sm:gap-3 sm:pr-5"
          >
            <span className="relative flex shrink-0">
              <MiloAvatar size={40} />
              <span className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full border-2 border-night bg-[#3ecf8e]" />
            </span>
            <span className="hidden text-left leading-tight sm:block">
              <span className="block text-[14px] font-semibold">Ask Milo</span>
              <span className="block text-[12px] text-cream/65">Instant assistant</span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* conversation */}
      <AnimatePresence>
        {open && (
          <>
            <motion.button
              type="button"
              aria-label="Close portfolio guide"
              onClick={onClose}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="fixed inset-0 z-[79] cursor-default bg-night/55 sm:bg-night/25"
            />
            <motion.div
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-label="Milo, portfolio guide"
              initial={{ opacity: 0, y: 36, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.97 }}
              transition={{ duration: 0.42, ease }}
              className="fixed inset-x-0 bottom-0 z-[80] flex h-[min(740px,calc(100dvh-72px))] flex-col overflow-hidden rounded-t-[26px] bg-cream text-ink shadow-[0_24px_80px_rgba(13,19,43,0.34)] sm:inset-x-auto sm:bottom-7 sm:right-7 sm:h-[min(650px,calc(100dvh-110px))] sm:w-[410px] sm:rounded-[26px]"
            >
              <div className="flex shrink-0 items-center justify-between bg-night px-5 py-4 text-cream">
                <div className="flex items-center gap-3">
                  <MiloAvatar size={44} thinking={typing} />
                  <div>
                    <p className="font-display text-[17px] font-semibold leading-tight tracking-[-0.02em]">Milo</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-cream/70">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#3ecf8e]" /> On-device assistant
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {messages.length > 1 && (
                    <Tip side="left" label="Start over">
                      <button
                        type="button"
                        onClick={resetChat}
                        aria-label="Reset conversation"
                        className="flex h-11 w-11 items-center justify-center rounded-full text-cream/70 transition-colors hover:bg-white/10 hover:text-cream"
                      >
                        <RotateCcw size={17} />
                      </button>
                    </Tip>
                  )}
                  <Tip side="left" label={<>Close <Kbd>Esc</Kbd></>}>
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Close guide"
                      className="flex h-11 w-11 items-center justify-center rounded-full text-cream/75 transition-colors hover:bg-white/10 hover:text-cream"
                    >
                      <X size={20} />
                    </button>
                  </Tip>
                </div>
              </div>
              <div className="h-[3px] shrink-0 bg-coral" />

              <div
                ref={scrollRef}
                role="log"
                aria-live="polite"
                aria-relevant="additions"
                data-lenis-prevent
                className="fancy-scroll min-h-0 flex-1 space-y-3.5 overflow-y-auto px-4 py-5"
              >
                {messages.map((message) => {
                  const action = message.action;
                  return message.from === "visitor" ? (
                    <motion.div
                      key={message.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, ease }}
                      className="flex justify-end"
                    >
                      <p className="max-w-[82%] rounded-[18px] rounded-br-[6px] bg-ink px-4 py-3 text-[14px] leading-[1.55] text-cream">
                        {message.text}
                      </p>
                    </motion.div>
                  ) : (
                    <motion.div
                      key={message.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, ease }}
                      className="flex items-end gap-2"
                    >
                      <MiloAvatar size={26} />
                      <div className="min-w-0 max-w-[84%]">
                        <div className="rounded-[18px] rounded-bl-[6px] bg-white px-4 py-3 text-[14px] leading-[1.55] text-ink shadow-[0_1px_2px_rgba(21,25,46,0.08)]">
                          {message.text}
                          {action && (
                            <button
                              type="button"
                              onClick={() => run(action)}
                              className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 text-[13px] font-semibold text-cream transition-colors hover:bg-[#5141d4]"
                            >
                              {action.label} <ArrowUpRight size={14} />
                            </button>
                          )}
                        </div>
                        {message.projectCard && (
                          <div className="mt-2">
                            <ProjectCard
                              project={message.projectCard}
                              onOpen={() => {
                                onClose();
                                window.setTimeout(() => onOpenProject(message.projectCard!.id), 180);
                              }}
                            />
                          </div>
                        )}
                        {message.card === "booking" && (
                          <div className="mt-2">
                            <BookingCard onPick={onOpenBooking} />
                          </div>
                        )}
                      </div>
                    </motion.div>
                  );
                })}

                {messages.length === 1 && (
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    {SHORTCUTS.map((shortcut) => (
                      <button
                        key={shortcut.label}
                        type="button"
                        onClick={() => useShortcut(shortcut)}
                        className="group flex items-center gap-3 rounded-[16px] border border-ink/10 bg-white p-3 text-left transition-[border-color,transform] hover:-translate-y-0.5 hover:border-ink/45 active:translate-y-0"
                      >
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${shortcut.tint}`}
                        >
                          <shortcut.icon size={17} strokeWidth={1.9} />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[14px] font-semibold leading-tight">
                            {shortcut.label}
                          </span>
                          <span className="block truncate text-[12px] text-muted">{shortcut.hint}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {latestSuggestions && latestSuggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pl-8 pt-1">
                    {latestSuggestions.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => (chip === "Book a call" ? onOpenBooking() : send(chip))}
                        className="inline-flex min-h-9 items-center rounded-full border border-ink/15 bg-white px-3 py-1.5 text-[12px] font-medium text-ink transition-colors hover:border-ink hover:bg-ink hover:text-cream"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}

                {typing && (
                  <div className="flex items-end gap-2" role="status" aria-label="Milo is typing">
                    <MiloAvatar size={26} thinking />
                    <div className="flex items-center gap-1.5 rounded-[18px] rounded-bl-[6px] bg-white px-4 py-4">
                      {[0, 1, 2].map((dot) => (
                        <span
                          key={dot}
                          className="milo-dot h-1.5 w-1.5 rounded-full bg-ink/70"
                          style={{ animationDelay: `${dot * 0.16}s` }}
                        />
                      ))}
                    </div>
                  </div>
                )}
                <div className="h-1" aria-hidden="true" />
              </div>

              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  send(text);
                }}
                className="shrink-0 border-t border-ink/10 bg-cream px-4 pb-4 pt-3"
              >
                <div className="flex items-center gap-2 rounded-full border border-ink/15 bg-white py-1.5 pl-4 pr-1.5 transition-colors focus-within:border-ink/60">
                  <input
                    ref={inputRef}
                    type="text"
                    value={text}
                    maxLength={220}
                    onChange={(event) => setText(event.target.value)}
                    placeholder="Ask about projects, skills, slots…"
                    aria-label="Your question for Milo"
                    autoComplete="off"
                    className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-muted"
                  />
                  <button
                    type="submit"
                    disabled={!text.trim() || typing}
                    aria-label="Send question"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-cream transition-colors hover:bg-coral hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <ArrowUp size={17} strokeWidth={2.2} />
                  </button>
                </div>
                <p className="mt-2 text-center text-[12px] text-muted">
                  Runs locally from this site's data — no API keys, downloads or tracking.
                </p>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
