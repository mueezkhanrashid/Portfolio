import { booking, profile } from "../data/site";
import { isAllowedUrl, safeJsonParse, sanitizeMultiline, sanitizeSingleLine } from "./security";

/*
 * Call booking helpers.
 * Every slot is defined by wall-clock time in the booking time zone (data/site.ts)
 * and converted to a real instant, so visitors anywhere see the same availability.
 */

const MINUTE = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Monday-first order, as drawn in the calendar grid. */
export const WEEKDAY_INITIALS = [...WEEKDAYS_SHORT.slice(1), WEEKDAYS_SHORT[0]];

const two = (value: number) => String(value).padStart(2, "0");

/** A calendar date in the booking time zone. `key` is that date at UTC midnight. */
export interface Day {
  y: number;
  m: number;
  d: number;
  key: number;
}
export interface Slot {
  minutes: number;
  instant: number;
  label: string;
  available: boolean;
  mine: boolean;
}
export interface SlotGroup {
  label: string;
  slots: Slot[];
}
export interface Booking {
  id: string;
  start: number;
  name: string;
  email: string;
  topic: string;
  message: string;
  createdAt: number;
}
export interface CallRequest {
  day: Day;
  slot: Slot;
  name: string;
  email: string;
  topic: string;
  message: string;
}

/* ---------------------------------------------------------------- time zone */

const partsCache = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(tz: string): Intl.DateTimeFormat {
  const cached = partsCache.get(tz);
  if (cached) return cached;
  const options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  };
  let format: Intl.DateTimeFormat;
  try {
    format = new Intl.DateTimeFormat("en-US", { ...options, timeZone: tz });
  } catch {
    // An unsupported zone (older engines) should not break the calendar.
    format = new Intl.DateTimeFormat("en-US", options);
  }
  partsCache.set(tz, format);
  return format;
}

/** Wall-clock reading of an instant in a time zone. */
function partsIn(tz: string, instant: number) {
  const parts: Record<string, number> = {};
  for (const part of partsFormatter(tz).formatToParts(new Date(instant))) {
    if (part.type !== "literal") parts[part.type] = Number(part.value);
  }
  return { y: parts.year, m: parts.month, d: parts.day, h: parts.hour, min: parts.minute };
}

const zoneParts = (instant: number) => {
  const parts = partsIn(booking.timeZone, instant);
  return { ...parts, h: parts.h % 24 };
};

/** Offset of the booking time zone from UTC (in ms) at the given instant. */
function zoneOffset(instant: number): number {
  const { y, m, d, h, min } = zoneParts(instant);
  return Date.UTC(y, m - 1, d, h, min) - Math.floor(instant / MINUTE) * MINUTE;
}

/** The instant at which `minutes` past midnight occurs on `day` in the booking time zone. */
export function wallToInstant(day: Day, minutes: number): number {
  const projected = Date.UTC(day.y, day.m - 1, day.d, 0, minutes);
  return projected - zoneOffset(projected - zoneOffset(projected));
}

export function makeDay(y: number, m: number, d: number): Day {
  return { y, m, d, key: Date.UTC(y, m - 1, d) };
}
export function dayFromInstant(instant: number): Day {
  const parts = zoneParts(instant);
  return makeDay(parts.y, parts.m, parts.d);
}
export const today = (now: number): Day => dayFromInstant(now);
export function addDays(day: Day, count: number): Day {
  const date = new Date(day.key + count * DAY);
  return makeDay(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}
export const weekday = (day: Day): number => new Date(day.key).getUTCDay();

export const utcLabel = (() => {
  const offset = Math.round(zoneOffset(Date.now()) / MINUTE);
  const absolute = Math.abs(offset);
  const hours = Math.floor(absolute / 60);
  const minutes = absolute % 60;
  return `UTC${offset < 0 ? "-" : "+"}${hours}${minutes ? `:${two(minutes)}` : ""}`;
})();

/* ------------------------------------------------------------------- labels */

export function timeLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const period = hours >= 12 ? "PM" : "AM";
  return `${hours % 12 === 0 ? 12 : hours % 12}:${two(minutes % 60)} ${period}`;
}

export const longDay = (day: Day): string => `${WEEKDAYS[weekday(day)]} ${day.d} ${MONTHS[day.m - 1]}`;
export const shortDay = (day: Day): string =>
  `${WEEKDAYS_SHORT[weekday(day)]} ${day.d} ${MONTHS_SHORT[day.m - 1]}`;
export const monthTitle = (year: number, month: number): string => `${MONTHS[month - 1]} ${year}`;

/* -------------------------------------------------------------------- slots */

const toMinutes = (hhmm: string): number => {
  const [hours, minutes] = hhmm.split(":").map(Number);
  return hours * 60 + minutes;
};

const firstSlot = Math.min(...booking.windows.map((window) => toMinutes(window.start)));
const lastEnd = Math.max(...booking.windows.map((window) => toMinutes(window.end)));

const slotGroups: { label: string; slots: { minutes: number; label: string }[] }[] = booking.windows.map(
  (window) => {
    const slots: { minutes: number; label: string }[] = [];
    const end = toMinutes(window.end);
    for (let t = toMinutes(window.start); t + booking.durationMinutes <= end; t += booking.slotMinutes) {
      slots.push({ minutes: t, label: timeLabel(t) });
    }
    return { label: window.label, slots };
  }
);

const isWorkingDay = (day: Day): boolean => booking.workingDays.includes(weekday(day));

/** Every bookable slot on a day, grouped by window. Windows with nothing left are omitted. */
export function slotsFor(day: Day, now: number, mine: readonly number[]): SlotGroup[] {
  const earliest = now + booking.leadTimeHours * HOUR;
  const horizon = dayFromInstant(now + booking.maxDaysAhead * DAY).key;
  const open = isWorkingDay(day) && day.key <= horizon;

  return slotGroups
    .map((group): SlotGroup => ({
      label: group.label,
      slots: group.slots.map((slot): Slot => {
        const instant = wallToInstant(day, slot.minutes);
        const own = mine.includes(instant);
        return {
          minutes: slot.minutes,
          instant,
          label: slot.label,
          mine: own,
          available: open && instant >= earliest && !own,
        };
      }),
    }))
    .filter((group) => group.slots.some((slot) => slot.available));
}

export type DayStatus = "past" | "closed" | "open";

export function dayStatus(day: Day, now: number, mine: readonly number[]): DayStatus {
  const current = today(now);
  if (day.key < current.key) return "past";
  if (day.key > dayFromInstant(now + booking.maxDaysAhead * DAY).key || !isWorkingDay(day)) return "closed";
  if (day.key > current.key && mine.length === 0) return "open";
  return slotsFor(day, now, mine).length > 0 ? "open" : "closed";
}

export function nextAvailableDay(from: Day, now: number, mine: readonly number[]): Day | null {
  for (let index = 0; index <= booking.maxDaysAhead; index += 1) {
    const day = addDays(from, index);
    if (dayStatus(day, now, mine) === "open") return day;
  }
  return null;
}

/** A Monday-first month grid. May include leading/trailing days from neighbouring months. */
export function monthGrid(year: number, month: number): Day[] {
  const first = makeDay(year, month, 1);
  const lead = (weekday(first) + 6) % 7;
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells = Math.ceil((lead + count) / 7) * 7;
  return Array.from({ length: cells }, (_, index) => addDays(first, index - lead));
}

/** e.g. "Mon–Fri, 10:00 AM–7:30 PM" */
export function scheduleLabel(): string {
  const days = [...booking.workingDays].sort((a, b) => a - b);
  const consecutive = days.length > 1 && days.every((value, index) => index === 0 || value === days[index - 1] + 1);
  const span = consecutive
    ? `${WEEKDAYS_SHORT[days[0]]}–${WEEKDAYS_SHORT[days[days.length - 1]]}`
    : days.map((value) => WEEKDAYS_SHORT[value]).join(", ");
  return `${span}, ${timeLabel(firstSlot)}–${timeLabel(lastEnd)}`;
}

/* ------------------------------------------------------------------- zones
 * Availability is defined on the wall clock in the booking zone, so the same
 * slot has to be re-read for whatever zone the visitor chooses to view in.
 */

export interface Zone {
  id: string;
  label: string;
  short: string;
  tz: string;
}

export const deviceZone = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
})();

export const zones: Zone[] = [
  { id: "device", label: "My device time", short: "my time", tz: deviceZone },
  { id: "karachi", label: `Pakistan (${booking.timeZoneLabel})`, short: booking.timeZoneLabel, tz: booking.timeZone },
  { id: "dubai", label: "Dubai", short: "Dubai", tz: "Asia/Dubai" },
  { id: "london", label: "London", short: "London", tz: "Europe/London" },
  { id: "newyork", label: "New York", short: "New York", tz: "America/New_York" },
  { id: "losangeles", label: "Los Angeles", short: "Los Angeles", tz: "America/Los_Angeles" },
  { id: "utc", label: "Universal time (UTC)", short: "UTC", tz: "UTC" },
];

export function resolveZone(id: string): Zone {
  return zones.find((zone) => zone.id === id) ?? zones[0];
}

export const isBookingZone = (zone: Zone): boolean => zone.tz === booking.timeZone;

/** A time of day as it reads in the given zone, e.g. "7:00 PM". */
export function labelInZone(instant: number, tz: string): string {
  const parts = partsIn(tz, instant);
  const hours = parts.h % 24;
  return `${hours % 12 === 0 ? 12 : hours % 12}:${two(parts.min)} ${hours >= 12 ? "PM" : "AM"}`;
}

/** "UTC+5:30" for the given instant, so daylight-saving offsets stay honest. */
export function offsetInZone(instant: number, tz: string): string {
  const parts = partsIn(tz, instant);
  const projected = Date.UTC(parts.y, parts.m - 1, parts.d, parts.h, parts.min);
  const total = Math.round((projected - Math.floor(instant / MINUTE) * MINUTE) / MINUTE);
  const absolute = Math.abs(total);
  const minutes = absolute % 60;
  return `UTC${total < 0 ? "-" : "+"}${Math.floor(absolute / 60)}${minutes ? `:${two(minutes)}` : ""}`;
}

/** The calendar date an instant falls on when read in a zone, e.g. "Monday 30 November". */
export function longDayInZone(instant: number, tz: string): string {
  const parts = partsIn(tz, instant);
  const day = makeDay(parts.y, parts.m, parts.d);
  return `${WEEKDAYS[weekday(day)]} ${day.d} ${MONTHS[day.m - 1]}`;
}

export function shortDayInZone(instant: number, tz: string): string {
  const parts = partsIn(tz, instant);
  const day = makeDay(parts.y, parts.m, parts.d);
  return `${WEEKDAYS_SHORT[weekday(day)]} ${day.d} ${MONTHS_SHORT[day.m - 1]}`;
}

/** Does the slot land on the day before / after the booking-zone day when read here? */
export function dayShiftInZone(instant: number, tz: string): number {
  const here = partsIn(tz, instant);
  const there = partsIn(booking.timeZone, instant);
  const shift = Math.round((Date.UTC(here.y, here.m - 1, here.d) - Date.UTC(there.y, there.m - 1, there.d)) / DAY);
  return shift === 0 ? 0 : shift > 0 ? 1 : -1;
}

/* ------------------------------------------------------------- this device */

const STORAGE_KEY = "mueez-rashid:call-requests";
const MAX_STORED_BOOKINGS = 20;

function isBooking(value: unknown): value is Booking {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    ["id", "name", "email", "topic", "message"].every((key) => typeof item[key] === "string") &&
    typeof item.start === "number" &&
    Number.isFinite(item.start) &&
    typeof item.createdAt === "number" &&
    Number.isFinite(item.createdAt)
  );
}

function store(items: Booking[]): Booking[] {
  // Keep requested times, not a permanent address book of visitor contact details.
  const capped = items.filter((item) => item.start > Date.now()).slice(-MAX_STORED_BOOKINGS)
    .map((item) => ({ ...item, name: "", email: "", topic: "", message: "" }));
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(capped));
  } catch {
    // Storage can be unavailable (private mode); the request still works for this visit.
  }
  return capped;
}

/** Calls this visitor has already requested on this device. */
export function loadBookings(): Booking[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw || raw.length > 32_768) return [];
    const parsed: unknown = safeJsonParse(raw);
    return Array.isArray(parsed) ? store(parsed.filter(isBooking)) : [];
  } catch {
    return [];
  }
}

export function saveBooking(item: Booking): Booking[] {
  return store([...loadBookings(), item]);
}

export function cancelBooking(id: string): Booking[] {
  return store(loadBookings().filter((item) => item.id !== id));
}

/* ------------------------------------------------------------- hand-off */

export function emailLink(request: CallRequest): { subject: string; body: string; href: string } {
  const safeName = sanitizeSingleLine(request.name, 80);
  const safeEmail = sanitizeSingleLine(request.email, 254);
  const safeTopic = sanitizeSingleLine(request.topic, 80);
  const safeMessage = sanitizeMultiline(request.message, 400);
  const when = `${longDay(request.day)} ${request.day.y} at ${request.slot.label} ${booking.timeZoneLabel} (${utcLabel})`;
  const subject = sanitizeSingleLine(
    `Call request: ${safeName} - ${shortDay(request.day)} at ${request.slot.label} ${booking.timeZoneLabel}`,
    160
  );
  const body = [
    `Hi ${profile.firstName},`,
    "",
    "I'd like to request a call through your portfolio.",
    "",
    `When: ${when}`,
    `Length: ${booking.durationMinutes} minutes`,
    `Name: ${safeName}`,
    `Email: ${safeEmail}`,
    `About: ${safeTopic}`,
    ...(safeMessage ? ["", safeMessage] : []),
    "",
    "Reply to this email to confirm the time.",
    "",
  ].join("\r\n");

  return {
    subject,
    body,
    href: `mailto:${profile.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
  };
}

const escapeIcs = (text: string): string =>
  text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

const stamp = (instant: number): string =>
  new Date(instant).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

const fold = (line: string): string => line.match(/[\s\S]{1,73}/g)?.join("\r\n ") ?? line;

/** A calendar file for the requested slot, so the visitor can hold the time. */
export function calendarFile(request: CallRequest): { name: string; content: string } {
  const start = request.slot.instant;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Portfolio//Call Request//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${start}-${sanitizeSingleLine(request.email, 120).replace(/[^a-zA-Z0-9._-]/g, "")}@portfolio`,
    `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(start + booking.durationMinutes * MINUTE)}`,
    `SUMMARY:${escapeIcs(`${booking.callTitle} with ${profile.name} (requested)`)}`,
    `DESCRIPTION:${escapeIcs(
      `Call request from ${sanitizeSingleLine(request.name, 80)} <${sanitizeSingleLine(request.email, 254)}>. About: ${sanitizeSingleLine(request.topic, 80)}. Awaiting confirmation by email.`
    )}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return {
    name: `call-with-${profile.name.toLowerCase().replace(/\s+/g, "-")}.ics`,
    content: lines.map(fold).join("\r\n") + "\r\n",
  };
}

/** Opens the visitor's email app on a pre-filled message after protocol validation. */
export function openEmail(href: string): void {
  if (!isAllowedUrl(href, ["mailto:"])) return;
  const link = document.createElement("a");
  link.href = href;
  link.rel = "noopener noreferrer";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function downloadFile(name: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
