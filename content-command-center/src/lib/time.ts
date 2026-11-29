import { TIMEZONE } from "./types";

export { TIMEZONE };

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  /** 0 Sunday … 6 Saturday */
  weekday: number;
  weekdayShort: string;
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function zonedParts(date: Date): ZonedParts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  });
  const bag = Object.fromEntries(fmt.formatToParts(date).map((part) => [part.type, part.value]));
  let hour = Number(bag.hour);
  if (hour === 24) hour = 0;
  const weekdayShort = bag.weekday ?? "Sun";
  return {
    year: Number(bag.year),
    month: Number(bag.month),
    day: Number(bag.day),
    hour,
    minute: Number(bag.minute),
    weekday: WEEKDAY_INDEX[weekdayShort] ?? 0,
    weekdayShort,
  };
}

/** Calendar date in America/New_York for an instant. */
export function zonedKey(date: Date): string {
  const z = zonedParts(date);
  return `${z.year}-${pad(z.month)}-${pad(z.day)}`;
}

/**
 * Turn a stored value into an ET calendar date.
 * Date-only strings (YYYY-MM-DD) stay as written. Instants convert to ET.
 */
export function isoToKey(value: string | null | undefined): string | null {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return zonedKey(date);
}

export function addDaysKey(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function weekdayOfKey(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Monday of the ET week that contains this instant, as YYYY-MM-DD. */
export function weekStartKey(date: Date): string {
  const key = zonedKey(date);
  const mondayOffset = (weekdayOfKey(key) + 6) % 7;
  return addDaysKey(key, -mondayOffset);
}

export function weekStartKeyFromKey(key: string): string {
  const mondayOffset = (weekdayOfKey(key) + 6) % 7;
  return addDaysKey(key, -mondayOffset);
}

export function formatKey(key: string, options: Intl.DateTimeFormatOptions): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options }).format(dt);
}

export function formatShortDate(key: string | null): string {
  if (!key) return "No date";
  return formatKey(key, { month: "short", day: "numeric" });
}

export function formatLongDate(key: string | null): string {
  if (!key) return "No date";
  return formatKey(key, { weekday: "short", month: "short", day: "numeric" });
}

export function formatRange(start: string, end: string): string {
  return `${formatShortDate(start)} to ${formatShortDate(end)}`;
}

export function formatTimeEt(iso: string | null): string | null {
  if (!iso || /^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const z = zonedParts(date);
  const hour12 = z.hour % 12 === 0 ? 12 : z.hour % 12;
  const suffix = z.hour < 12 ? "AM" : "PM";
  return `${hour12}:${pad(z.minute)} ${suffix} ET`;
}

export function formatDateTimeEt(iso: string | null): string {
  const key = isoToKey(iso);
  const time = formatTimeEt(iso);
  if (!key) return "No date";
  return time ? `${formatLongDate(key)}, ${time}` : formatLongDate(key);
}

export function calendarDaysBetween(fromKey: string, toKey: string): number {
  const [fy, fm, fd] = fromKey.split("-").map(Number);
  const [ty, tm, td] = toKey.split("-").map(Number);
  const a = Date.UTC(fy, fm - 1, fd);
  const b = Date.UTC(ty, tm - 1, td);
  return Math.round((b - a) / 86_400_000);
}

export function daysSince(iso: string, now: Date): number {
  const from = isoToKey(iso);
  const to = zonedKey(now);
  if (!from) return 0;
  return calendarDaysBetween(from, to);
}

export function monthKeyFromDate(date: Date): string {
  const z = zonedParts(date);
  return `${z.year}-${pad(z.month)}`;
}

export function monthKeyFromKey(key: string): string {
  return key.slice(0, 7);
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  return dt.toISOString().slice(0, 7);
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function monthGrid(month: string): { key: string; inMonth: boolean }[] {
  const start = `${month}-01`;
  const end = `${month}-${pad(daysInMonth(month))}`;
  const gridStart = weekStartKeyFromKey(start);
  const gridEnd = addDaysKey(weekStartKeyFromKey(end), 6);
  const cells: { key: string; inMonth: boolean }[] = [];
  for (let key = gridStart; key <= gridEnd; key = addDaysKey(key, 1)) {
    cells.push({ key, inMonth: key.startsWith(month) });
  }
  return cells;
}

/** Offset of America/New_York from UTC, in minutes, at this instant. EST is -300. */
export function offsetMinutes(date: Date): number {
  const z = zonedParts(date);
  const asUtc = Date.UTC(z.year, z.month - 1, z.day, z.hour, z.minute);
  return Math.round((asUtc - date.getTime()) / 60_000);
}

/** Interpret a calendar date and clock time as America/New_York, return UTC ISO. */
export function etLocalToIso(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (!/^\d{2}:\d{2}$/.test(time)) return null;
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, hh, mm));
  const offset = offsetMinutes(guess);
  return new Date(guess.getTime() - offset * 60_000).toISOString();
}

export function isoToEtInput(iso: string | null): { date: string; time: string } {
  if (!iso) return { date: "", time: "" };
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return { date: iso, time: "09:00" };
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { date: "", time: "" };
  const z = zonedParts(date);
  return { date: zonedKey(date), time: `${pad(z.hour)}:${pad(z.minute)}` };
}

export const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function weekdayLabelFromIndex(sundayZero: number): string {
  const mondayZero = (sundayZero + 6) % 7;
  return WEEKDAY_LABELS[mondayZero] ?? "Mon";
}
