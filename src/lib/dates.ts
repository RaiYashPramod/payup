import type { IsoDate } from "./types";

/** Today's date in the user's timezone. Call from effects or event handlers, never during server render. */
export function today(): IsoDate {
  return toIso(new Date());
}

export function toIso(d: Date): IsoDate {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function fromIso(iso: IsoDate): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: IsoDate, days: number): IsoDate {
  const d = fromIso(iso);
  d.setDate(d.getDate() + days);
  return toIso(d);
}

/** Whole days from a to b (b - a). */
export function daysBetween(a: IsoDate, b: IsoDate) {
  return Math.round((fromIso(b).getTime() - fromIso(a).getTime()) / 86_400_000);
}

const long = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const short = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

/** "18 Dec 2026" */
export function formatDate(iso: IsoDate) {
  return long.format(fromIso(iso));
}

/** "18 Dec", adding the year only when it isn't the current one. */
export function formatDateShort(iso: IsoDate, now: IsoDate) {
  return iso.slice(0, 4) === now.slice(0, 4) ? short.format(fromIso(iso)) : long.format(fromIso(iso));
}

const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
export function formatTimestamp(isoTimestamp: string) {
  const d = new Date(isoTimestamp);
  return `${long.format(d)}, ${time.format(d)}`;
}

/** "in 3 days", "today", "5 days ago" */
export function relativeDays(target: IsoDate, now: IsoDate) {
  const diff = daysBetween(now, target);
  if (diff === 0) return "today";
  if (diff === 1) return "tomorrow";
  if (diff === -1) return "yesterday";
  return diff > 0 ? `in ${diff} days` : `${-diff} days ago`;
}
