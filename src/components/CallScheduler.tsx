import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, CalendarClock, CalendarPlus, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, Copy, Globe2, Mail, Pencil, X } from "lucide-react";
import { booking, profile } from "../data/site";
import {
  addDays, calendarFile, cancelBooking, dayShiftInZone, dayStatus, deviceZone,
  downloadFile, emailLink, labelInZone, loadBookings, longDay, longDayInZone, makeDay,
  monthGrid, monthTitle, nextAvailableDay, offsetInZone, openEmail, resolveZone, saveBooking,
  shortDayInZone, slotsFor, today, WEEKDAY_INITIALS, zones,
  type Booking, type CallRequest, type Day, type Slot,
} from "../lib/booking";
import { createRateLimiter, isSafeEmail, sanitizeMultiline, sanitizeSingleLine } from "../lib/security";
import { useDialogFocus } from "../lib/useDialog";
import { useScrollLock } from "../lib/useScrollLock";
import { copyText } from "../lib/clipboard";
import { DropdownMenu } from "./Menu";
import { ease } from "./Primitives";

const fieldClass = "mt-2 min-h-12 w-full rounded-[12px] border border-ink/20 bg-white px-4 text-[16px] outline-none transition-[border-color,box-shadow] placeholder:text-muted/70 focus:border-ink focus:ring-4 focus:ring-ink/5";
const actionClass = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-[14px] font-semibold transition-[color,background-color,transform] active:scale-[0.98]";

export default function CallScheduler({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const trapRef = useRef<HTMLInputElement>(null);
  const dayRefs = useRef(new Map<number, HTMLButtonElement>());
  const timesRef = useRef<HTMLElement>(null);
  const limiter = useRef(createRateLimiter(1500, 6, 120_000));
  const reduce = useReducedMotion();
  const [now, setNow] = useState(Date.now);
  const [mine, setMine] = useState<Booking[]>([]);
  const [day, setDay] = useState<Day | null>(null);
  const [month, setMonth] = useState(() => today(Date.now()));
  const [slot, setSlot] = useState<Slot | null>(null);
  const [step, setStep] = useState<"time" | "details">("time");
  const [zoneId, setZoneId] = useState(deviceZone === booking.timeZone ? "karachi" : "device");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState(booking.topics[0]);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});
  const [notice, setNotice] = useState("");
  const [sent, setSent] = useState<{ request: CallRequest; id: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useScrollLock(open);
  useDialogFocus(dialogRef, open, onClose);

  useEffect(() => {
    if (!open) return;
    const current = Date.now();
    const existing = loadBookings();
    const first = nextAvailableDay(today(current), current, existing.map((item) => item.start)) ?? today(current);
    setNow(current); setMine(existing); setDay(first); setMonth(first); setSlot(null);
    setStep("time"); setSent(null); setErrors({}); setNotice(""); setCopied(false);
    const interval = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(interval);
  }, [open]);

  const startAtTop = useCallback((node: HTMLElement | null) => {
    if (node && bodyRef.current) bodyRef.current.scrollTop = 0;
  }, []);
  const starts = useMemo(() => mine.map((item) => item.start), [mine]);
  const days = useMemo(() => monthGrid(month.y, month.m), [month.y, month.m]);
  const groups = useMemo(() => day ? slotsFor(day, now, starts) : [], [day, now, starts]);
  const zone = resolveZone(zoneId);
  const reference = slot?.instant ?? now;
  const zoneOptions = useMemo(() => zones.map((item) => ({ id: item.id, label: item.label, hint: offsetInZone(reference, item.tz) })), [reference]);
  const firstMonth = makeDay(today(now).y, today(now).m, 1).key;
  const horizon = addDays(today(now), booking.maxDaysAhead);
  const finalMonth = makeDay(horizon.y, horizon.m, 1).key;
  const thisMonth = makeDay(month.y, month.m, 1).key;
  const selectedDate = slot ? shortDayInZone(slot.instant, zone.tz) : day ? longDay(day) : "Choose your day";
  const mail = sent ? emailLink(sent.request) : null;

  const pickDay = (date: Day, focus = false) => {
    setDay(date); setMonth(date); setSlot(null); setNotice("");
    if (focus) requestAnimationFrame(() => dayRefs.current.get(date.key)?.focus({ preventScroll: true }));
    else if (window.innerWidth < 768) {
      window.setTimeout(() => timesRef.current?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" }), 40);
    }
  };

  const changeMonth = (direction: -1 | 1) => {
    const date = new Date(Date.UTC(month.y, month.m - 1 + direction, 1));
    const next = makeDay(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
    if (next.key < firstMonth || next.key > finalMonth) return;
    setMonth(next);
    const available = monthGrid(next.y, next.m).find((item) => item.m === next.m && dayStatus(item, now, starts) === "open");
    if (available) { setDay(available); setSlot(null); }
  };

  const moveCalendar = (event: KeyboardEvent<HTMLButtonElement>, date: Day) => {
    let target: Day;
    const movement: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    const amount = movement[event.key];
    if (amount) {
      target = addDays(date, amount);
      for (let index = 0; index < 14 && dayStatus(target, now, starts) !== "open"; index += 1) {
        target = addDays(target, Math.sign(amount));
      }
    } else if (event.key === "PageUp" || event.key === "PageDown") {
      const next = new Date(Date.UTC(date.y, date.m - 1 + (event.key === "PageDown" ? 1 : -1), 1));
      target = makeDay(next.getUTCFullYear(), next.getUTCMonth() + 1, Math.min(date.d, new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate()));
      for (let index = 0; index < 7 && dayStatus(target, now, starts) !== "open"; index += 1) target = addDays(target, 1);
    } else return;
    event.preventDefault();
    if (dayStatus(target, now, starts) === "open") pickDay(target, true);
  };

  const continueToDetails = () => {
    if (!slot) return;
    setStep("details"); setNotice("");
    window.setTimeout(() => nameRef.current?.focus({ preventScroll: true }), reduce ? 30 : 280);
  };

  const prepareRequest = () => {
    if (!day || !slot || trapRef.current?.value) return;
    const safeName = sanitizeSingleLine(name, 80);
    const safeEmail = sanitizeSingleLine(email, 254);
    const found = {
      name: safeName.length < 2 ? "Please add your name." : undefined,
      email: !isSafeEmail(safeEmail) ? "Enter a valid email address so Mueez can reply." : undefined,
    };
    setErrors(found);
    if (found.name || found.email) {
      const field = found.name ? nameRef.current : emailRef.current;
      field?.focus(); return;
    }
    const fresh = loadBookings();
    const available = slotsFor(day, Date.now(), fresh.map((item) => item.start)).flatMap((group) => group.slots).some((item) => item.instant === slot.instant && item.available);
    if (!available) { setNotice("That time is no longer available. Please choose another."); setMine(fresh); setNow(Date.now()); setSlot(null); setStep("time"); return; }
    if (!limiter.current.allow()) { setNotice("Please wait a moment before preparing another request."); return; }
    const request: CallRequest = { day, slot, name: safeName, email: safeEmail, topic, message: sanitizeMultiline(message, 400) };
    const id = `${slot.instant}-${Date.now().toString(36)}`;
    setMine(saveBooking({ id, start: slot.instant, name: request.name, email: request.email, topic, message: request.message, createdAt: Date.now() }));
    setSent({ request, id }); setNotice("");
    openEmail(emailLink(request).href);
  };

  const copyRequest = async () => {
    if (!mail) return;
    const success = await copyText(`${mail.subject}\n\n${mail.body}`);
    setCopied(success);
    if (!success) setNotice("Your browser blocked copying. You can still open the email draft below.");
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[100] flex items-center justify-center bg-night/80 sm:p-5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
          <motion.div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="booking-title" tabIndex={-1} className="scheduler-dialog flex h-[100dvh] w-full max-w-[1100px] flex-col overflow-hidden bg-cream text-ink outline-none sm:h-[min(840px,94dvh)] sm:rounded-[24px]" initial={{ opacity: 0, y: reduce ? 0 : 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduce ? 0 : 24 }} transition={{ duration: 0.35, ease }}>
            <header className="flex shrink-0 items-center justify-between gap-4 border-b border-ink/12 px-5 py-4 sm:px-8 sm:py-5">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-night font-display text-[16px] font-semibold tracking-[-0.08em] text-cream">{profile.initials}<span className="text-coral">.</span></span>
                <div><p className="text-[12px] text-muted">A conversation with {profile.firstName}</p><h2 id="booking-title" className="font-display text-[21px] font-semibold leading-tight tracking-[-0.045em] sm:text-[25px]">Let's find a time.</h2></div>
              </div>
              <button type="button" onClick={onClose} aria-label="Close booking" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ink/15 transition-colors hover:border-ink hover:bg-ink hover:text-cream"><X size={19} /></button>
            </header>

            {!sent && (
              <nav aria-label="Booking steps" className="flex shrink-0 items-center gap-4 border-b border-ink/10 bg-white/40 px-5 py-3 text-[13px] sm:gap-6 sm:px-8">
                <button type="button" onClick={() => setStep("time")} aria-current={step === "time" ? "step" : undefined} className={`inline-flex min-h-9 items-center gap-2.5 font-medium ${step === "time" ? "text-ink" : "text-muted"}`}><span className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] ${step === "time" ? "bg-ink text-cream" : "bg-coral/20 text-ink"}`}>{step === "details" ? <Check size={13} /> : "1"}</span>Choose a time</button>
                <span className="h-px w-8 bg-ink/20" aria-hidden="true" />
                <button type="button" onClick={continueToDetails} disabled={!slot} aria-current={step === "details" ? "step" : undefined} className={`inline-flex min-h-9 items-center gap-2.5 font-medium disabled:cursor-not-allowed ${step === "details" ? "text-ink" : "text-muted"}`}><span className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] ${step === "details" ? "bg-ink text-cream" : "border border-ink/20"}`}>2</span>Your details</button>
              </nav>
            )}

            <div ref={bodyRef} className="fancy-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain" data-lenis-prevent>
              {notice && <p role="alert" className="mx-5 mt-5 rounded-[12px] border border-coral/40 bg-coral/10 px-4 py-3 text-[14px] text-ink sm:mx-8">{notice}</p>}
              <AnimatePresence mode="wait" initial={false}>
                {sent && mail ? (
                  <motion.div key="ready" ref={startAtTop} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mx-auto max-w-[570px] px-5 py-9 text-center sm:px-8 sm:py-12">
                    <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-[22px] bg-lilac"><Mail size={28} strokeWidth={1.5} /></span>
                    <p className="mt-6 font-mono text-[12px] uppercase tracking-[0.14em] text-muted">Request prepared</p>
                    <h3 className="mt-3 font-display text-[38px] font-semibold leading-[1.05] tracking-[-0.065em]">One email away.</h3>
                    <p className="mt-4 text-[15px] leading-[1.65] text-ink/65">Send the prefilled email to request this time. Nothing is sent automatically; Mueez will confirm the call by reply.</p>
                    <div className="mt-7 rounded-[18px] bg-night p-6 text-left text-cream">
                      <p className="text-[13px] text-cream/60">{booking.durationMinutes}-minute {booking.callTitle.toLowerCase()}</p>
                      <p className="mt-3 font-display text-[23px] font-medium leading-tight tracking-[-0.045em]">{longDayInZone(sent.request.slot.instant, zone.tz)}</p>
                      <p className="mt-2 text-[16px] text-cream/85">{labelInZone(sent.request.slot.instant, zone.tz)} - {labelInZone(sent.request.slot.instant + booking.durationMinutes * 60_000, zone.tz)} <span className="text-cream/55">{offsetInZone(sent.request.slot.instant, zone.tz)}</span></p>
                      <div className="mt-5 border-t border-white/15 pt-4 text-[14px]"><p className="font-medium">{sent.request.name}</p><p className="mt-1 break-all text-cream/60">{sent.request.email}</p></div>
                    </div>
                    <div className="mt-6 grid gap-3 sm:grid-cols-2">
                      <button type="button" onClick={() => openEmail(mail.href)} className={`${actionClass} bg-coral text-ink hover:bg-ink hover:text-cream sm:col-span-2`}><Mail size={17} />Open email draft<ArrowRight size={17} /></button>
                      <a href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(profile.email)}&su=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body)}`} target="_blank" rel="noopener noreferrer" className={`${actionClass} border border-ink/20 hover:border-ink`}>Use Gmail</a>
                      <button type="button" onClick={copyRequest} className={`${actionClass} border border-ink/20 hover:border-ink`}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? "Details copied" : "Copy details"}</button>
                      <button type="button" onClick={() => { const file = calendarFile(sent.request); downloadFile(file.name, file.content); }} className={`${actionClass} border border-ink/20 hover:border-ink sm:col-span-2`}><CalendarPlus size={17} />Save a tentative calendar hold</button>
                    </div>
                    <button type="button" onClick={() => { setMine(cancelBooking(sent.id)); setSent(null); setSlot(null); setStep("time"); }} className="mt-5 min-h-11 text-[14px] font-semibold underline underline-offset-4">Pick a different time</button>
                  </motion.div>
                ) : (
                  <motion.div key={step} ref={startAtTop} initial={{ opacity: 0, x: reduce ? 0 : 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.22, ease }} className="grid lg:min-h-[480px] lg:grid-cols-[240px_1fr]">
                    <aside className="hidden border-r border-ink/12 bg-white/30 px-7 py-8 lg:block">
                      <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-lilac"><CalendarClock size={22} strokeWidth={1.6} /></div>
                      <h3 className="mt-5 font-display text-[26px] font-medium leading-tight tracking-[-0.05em]">A good first conversation.</h3>
                      <p className="mt-4 text-[14px] leading-[1.65] text-muted">Your idea, a few questions, and a sense of what we could make together.</p>
                      <p className="mt-7 flex items-center gap-2 text-[13px]"><Clock3 size={16} />{booking.durationMinutes} minutes</p>
                      <p className="mt-3 flex items-center gap-2 text-[13px]"><Globe2 size={16} />{profile.city}, {booking.timeZoneLabel}</p>
                      <p className="mt-8 border-t border-ink/15 pt-5 text-[12px] leading-[1.7] text-muted">Times follow Mueez's availability settings. Requests are confirmed personally by email.</p>
                    </aside>

                    {step === "time" ? (
                      <div className="grid min-w-0 gap-8 px-5 py-6 sm:px-8 sm:py-8 md:grid-cols-2 md:gap-7 lg:gap-6 lg:px-7">
                        <section aria-label="Choose a day" className="min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display text-[19px] font-semibold tracking-[-0.045em]">{monthTitle(month.y, month.m)}</h3>
                            <div className="flex gap-1">
                              <button type="button" aria-label="Previous month" disabled={thisMonth <= firstMonth} onClick={() => changeMonth(-1)} className="flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-ink/5 disabled:opacity-25"><ChevronLeft size={18} /></button>
                              <button type="button" aria-label="Next month" disabled={thisMonth >= finalMonth} onClick={() => changeMonth(1)} className="flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-ink/5 disabled:opacity-25"><ChevronRight size={18} /></button>
                            </div>
                          </div>
                          <div aria-hidden="true" className="mt-4 grid grid-cols-7 text-center font-mono text-[12px] text-muted">{WEEKDAY_INITIALS.map((label) => <span key={label} className="py-2">{label.slice(0, 1)}</span>)}</div>
                          <div role="group" aria-label="Available days" data-days className="mt-1 grid grid-cols-7 gap-y-1">
                            {days.map((date) => {
                              const available = dayStatus(date, now, starts) === "open";
                              const selected = day?.key === date.key;
                              return (
                                <button
                                  key={date.key} type="button" ref={(node) => { if (node) dayRefs.current.set(date.key, node); else dayRefs.current.delete(date.key); }} disabled={!available}
                                  aria-pressed={selected} aria-current={date.key === today(now).key ? "date" : undefined} aria-label={`${longDay(date)}${!available ? ", unavailable" : ""}${selected ? ", selected" : ""}`} tabIndex={selected ? 0 : -1}
                                  onClick={() => pickDay(date)} onKeyDown={(event) => moveCalendar(event, date)}
                                  className={`relative mx-auto flex h-10 w-full max-w-10 items-center justify-center rounded-full text-[14px] tabular-nums transition-colors sm:h-11 sm:max-w-11 ${selected ? "bg-ink font-semibold text-cream" : available ? "hover:bg-lilac" : "text-ink/20"} ${date.m !== month.m ? "opacity-35" : ""}`}
                                >{date.d}{available && !selected && <span aria-hidden="true" className="absolute bottom-1 h-[3px] w-[3px] rounded-full bg-[#6252d8]" />}</button>
                              );
                            })}
                          </div>
                          <p className="mt-5 flex items-center gap-2 text-[12px] text-muted"><span className="h-1 w-1 rounded-full bg-[#6252d8]" />Dates with openings</p>
                          <p className="mt-2 text-[12px] leading-[1.6] text-muted">Calendar dates are in Pakistan time. Choose a time zone to see local slot times.</p>
                          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                            <DropdownMenu menuLabel="Time zone" options={zoneOptions} activeId={zoneId} onSelect={setZoneId} align="start" button={({ open: expanded }) => <span className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-ink/20 px-3 text-[12px] font-medium"><Globe2 size={14} /><span className="max-w-[185px] truncate">{zone.label}</span><ChevronDown size={14} className={`transition-transform ${expanded ? "rotate-180" : ""}`} /></span>} />
                            <button type="button" onClick={() => timesRef.current?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" })} className="inline-flex min-h-11 items-center gap-2 text-[13px] font-semibold text-[#5141d4] md:hidden">See times<ArrowRight size={15} /></button>
                          </div>
                        </section>

                        <section ref={timesRef} aria-label="Choose a time" className="min-w-0 scroll-mt-6 border-t border-ink/12 pt-6 md:border-l md:border-t-0 md:pl-6 md:pt-0">
                          <h3 className="font-display text-[19px] font-semibold tracking-[-0.04em]">{day ? longDay(day) : "Select a day"}</h3>
                          <p className="mt-1 text-[12px] text-muted">{groups.flatMap((group) => group.slots).filter((item) => item.available).length} openings <span className="px-1 opacity-40">/</span>{zone.id === "device" ? "Your local time" : zone.short}</p>
                          {groups.length === 0 ? (
                            <div className="mt-7 text-[14px] leading-[1.6] text-muted"><p>No openings on this day. Try the next available date.</p><button type="button" onClick={() => { const next = nextAvailableDay(addDays(day ?? today(now), 1), now, starts); if (next) pickDay(next); }} className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-ink">Find next opening<ArrowRight size={15} /></button></div>
                          ) : groups.map((group) => (
                            <div key={group.label} className="mt-5">
                              <p className="font-mono text-[12px] text-muted">{group.label} <span className="text-ink/30">PKT</span></p>
                              <div className="mt-2 grid grid-cols-2 gap-2 min-[375px]:grid-cols-3 md:grid-cols-2">
                                {group.slots.filter((item) => item.available || item.mine).map((item) => {
                                  const selected = item.instant === slot?.instant;
                                  const shift = dayShiftInZone(item.instant, zone.tz);
                                  return <button key={item.instant} data-slot={item.mine ? "mine" : "open"} type="button" disabled={item.mine} aria-pressed={selected} onClick={() => { setSlot(item); setNotice(""); }} className={`flex min-h-11 items-center justify-center gap-1 rounded-[10px] border px-1 text-[13px] font-medium tabular-nums transition-[border-color,background-color] ${selected ? "border-[#6252d8] bg-lilac text-ink" : item.mine ? "border-ink/10 bg-ink/5 text-muted line-through" : "border-ink/15 bg-white hover:border-ink"}`}>{labelInZone(item.instant, zone.tz)}{selected && <Check size={13} />}{shift !== 0 && <sup className="text-[12px]">{shift > 0 ? "+1" : "-1"}</sup>}</button>;
                                })}
                              </div>
                            </div>
                          ))}
                        </section>
                      </div>
                    ) : (
                      <form id="call-details" noValidate onSubmit={(event) => { event.preventDefault(); prepareRequest(); }} className="min-w-0 px-5 py-7 sm:px-8 sm:py-8">
                        <div className="mb-7 flex items-start justify-between gap-3 rounded-[14px] bg-lilac/60 p-4">
                          <div><p className="text-[12px] text-ink/55">Your selected time</p><p className="mt-1 text-[15px] font-semibold">{selectedDate}{slot && ` / ${labelInZone(slot.instant, zone.tz)}`}</p><p className="mt-1 text-[12px] text-muted">{booking.durationMinutes} minutes / {offsetInZone(reference, zone.tz)}</p></div>
                          <button type="button" onClick={() => setStep("time")} aria-label="Change selected time" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ink/15 transition-colors hover:bg-white"><Pencil size={16} /></button>
                        </div>
                        <h3 className="font-display text-[24px] font-semibold tracking-[-0.045em]">A little about you.</h3>
                        <p className="mt-1 text-[14px] text-muted">So we can start in the right place.</p>
                        <input ref={trapRef} type="text" name="website" autoComplete="off" tabIndex={-1} aria-hidden="true" className="hidden" />
                        <div className="mt-6 grid gap-5 sm:grid-cols-2">
                          <div><label htmlFor="booking-name" className="text-[13px] font-medium">Your name <span className="text-muted">*</span></label><input ref={nameRef} id="booking-name" name="name" autoComplete="name" value={name} maxLength={80} onChange={(event) => { setName(event.target.value); setErrors((previous) => ({ ...previous, name: undefined })); }} placeholder="Jane Smith" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "name-error" : undefined} className={`${fieldClass} ${errors.name ? "border-[#bd3b28]" : ""}`} />{errors.name && <p id="name-error" className="mt-2 text-[12px] text-[#ab3524]">{errors.name}</p>}</div>
                          <div><label htmlFor="booking-email" className="text-[13px] font-medium">Email address <span className="text-muted">*</span></label><input ref={emailRef} id="booking-email" name="email" type="email" autoComplete="email" value={email} maxLength={254} onChange={(event) => { setEmail(event.target.value); setErrors((previous) => ({ ...previous, email: undefined })); }} placeholder="jane@company.com" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined} className={`${fieldClass} ${errors.email ? "border-[#bd3b28]" : ""}`} />{errors.email && <p id="email-error" className="mt-2 text-[12px] text-[#ab3524]">{errors.email}</p>}</div>
                        </div>
                        <fieldset className="mt-5"><legend className="text-[13px] font-medium">What would you like to talk about?</legend><div className="mt-3 flex flex-wrap gap-2">{booking.topics.map((item) => <label key={item} className={`inline-flex min-h-10 cursor-pointer items-center rounded-full border px-3.5 text-[13px] font-medium transition-colors ${topic === item ? "border-ink bg-ink text-cream" : "border-ink/20 bg-white hover:border-ink"}`}><input type="radio" name="topic" value={item} checked={topic === item} onChange={() => setTopic(item)} className="sr-only" />{item}</label>)}</div></fieldset>
                        <label htmlFor="booking-message" className="mt-5 block text-[13px] font-medium">Anything to add? <span className="font-normal text-muted">Optional</span></label>
                        <textarea id="booking-message" name="message" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={400} rows={3} placeholder="A line about what you have in mind..." className={`${fieldClass} resize-y py-3`} />
                        <p className="mt-3 text-[12px] leading-[1.65] text-muted">This opens a draft in your email app. Nothing is sent automatically. Contact details stay in this tab; only the requested time is saved on this device.</p>
                      </form>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <footer className="safe-footer flex shrink-0 items-center justify-between gap-3 border-t border-ink/12 bg-cream px-5 py-4 sm:px-8">
              {sent ? <p className="text-[13px] text-muted">Waiting for you to send.</p> : step === "details" ? <button type="button" onClick={() => setStep("time")} className="inline-flex min-h-11 items-center gap-2 text-[13px] font-semibold"><ArrowLeft size={16} />Back</button> : <div className="min-w-0"><p className="truncate text-[13px] font-semibold">{slot ? selectedDate : "Choose a time to continue"}</p><p className="mt-0.5 text-[12px] text-muted">{slot ? `${labelInZone(slot.instant, zone.tz)} / ${offsetInZone(slot.instant, zone.tz)}` : `${booking.durationMinutes} minutes / Online`}</p></div>}
              {sent ? <button type="button" onClick={onClose} className={`${actionClass} bg-ink text-cream hover:bg-coral hover:text-ink`}>Done</button> : step === "time" ? <button type="button" disabled={!slot} onClick={continueToDetails} className={`${actionClass} shrink-0 bg-ink text-cream hover:bg-coral hover:text-ink disabled:cursor-not-allowed disabled:bg-ink/10 disabled:text-muted`}>Continue<ArrowRight size={17} /></button> : <button type="submit" form="call-details" className={`${actionClass} bg-coral text-ink hover:bg-ink hover:text-cream`}>Prepare request<ArrowRight size={17} /></button>}
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}