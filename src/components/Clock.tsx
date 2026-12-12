import { useSyncExternalStore } from "react";
import { booking } from "../data/site";

/*
 * One shared clock formatter and one background-aware timer for every <Clock />
 * on the page, instead of running separate timers per component.
 */

const formatter = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: booking.timeZone,
});

const readNow = () => formatter.format(new Date());

let current = readNow();
const listeners = new Set<() => void>();
let alignTimer: number | undefined;
let tickTimer: number | undefined;

function emit() {
  const next = readNow();
  if (next === current) return;
  current = next;
  listeners.forEach((listener) => listener());
}

function stopTimers() {
  window.clearTimeout(alignTimer);
  window.clearInterval(tickTimer);
  alignTimer = undefined;
  tickTimer = undefined;
}

function startTimers() {
  stopTimers();
  if (document.hidden) return;
  emit();
  alignTimer = window.setTimeout(() => {
    emit();
    tickTimer = window.setInterval(emit, 30_000);
  }, 30_000 - (Date.now() % 30_000));
}

function onVisibility() {
  if (document.hidden) stopTimers();
  else startTimers();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0 && typeof window !== "undefined") {
    startTimers();
    document.addEventListener("visibilitychange", onVisibility);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof window !== "undefined") {
      stopTimers();
      document.removeEventListener("visibilitychange", onVisibility);
    }
  };
}

/** Current time in the booking time zone, shared across the page. */
export default function Clock({ withZone = true }: { withZone?: boolean }) {
  const time = useSyncExternalStore(subscribe, () => current, () => current);

  return (
    <span className="tabular-nums">
      {time}
      {withZone ? ` ${booking.timeZoneLabel}` : ""}
    </span>
  );
}
