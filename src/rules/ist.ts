/**
 * IST helpers (UTC+05:30, no daylight saving). "Today" is always the IST date,
 * whatever the phone's time zone setting (section 1).
 */

export const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
export const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
export const DATE_TIME_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})\+05:30$/;

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

export interface IstParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function istParts(d: Date): IstParts {
  const t = new Date(d.getTime() + IST_OFFSET_MS);
  return {
    year: t.getUTCFullYear(),
    month: t.getUTCMonth() + 1,
    day: t.getUTCDate(),
    hour: t.getUTCHours(),
    minute: t.getUTCMinutes(),
    second: t.getUTCSeconds(),
  };
}

/** IST calendar date "YYYY-MM-DD" of an instant. */
export function istDate(d: Date): string {
  const p = istParts(d);
  return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}`;
}

/** "YYYY-MM-DDTHH:mm:ss+05:30" for an instant (section 6.1). */
export function istDateTime(d: Date): string {
  const p = istParts(d);
  return `${istDate(d)}T${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}+05:30`;
}

/** Builds the contract date-time string from an IST date and clock time. */
export function makeIstDateTime(date: string, hour: number, minute: number, second = 0): string {
  return `${date}T${pad(hour)}:${pad(minute)}:${pad(second)}+05:30`;
}

/** Epoch ms of an IST wall-clock time on an IST date. */
export function istToEpoch(date: string, hour: number, minute: number, second = 0): number {
  const m = DATE_RE.exec(date);
  if (!m) throw new Error('invalid date');
  return Date.UTC(+m[1], +m[2] - 1, +m[3], hour, minute, second) - IST_OFFSET_MS;
}

/** True when `s` is a real calendar date in "YYYY-MM-DD" form. */
export function isValidDate(s: unknown): s is string {
  if (typeof s !== 'string') return false;
  const m = DATE_RE.exec(s);
  if (!m) return false;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

export interface ParsedDateTime {
  date: string;
  hour: number;
  minute: number;
  second: number;
  epochMs: number;
}

/** Parses the strict contract form; returns null for anything else (incl. other offsets). */
export function parseIstDateTime(s: unknown): ParsedDateTime | null {
  if (typeof s !== 'string') return null;
  const m = DATE_TIME_RE.exec(s);
  if (!m) return null;
  const date = `${m[1]}-${m[2]}-${m[3]}`;
  const [hour, minute, second] = [+m[4], +m[5], +m[6]];
  if (!isValidDate(date) || hour > 23 || minute > 59 || second > 59) return null;
  return { date, hour, minute, second, epochMs: istToEpoch(date, hour, minute, second) };
}

export function addDays(date: string, n: number): string {
  const m = DATE_RE.exec(date);
  if (!m) throw new Error('invalid date');
  const t = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]) + n * DAY_MS);
  return `${pad(t.getUTCFullYear(), 4)}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Number of days from `from` to `to`, inclusive (from == to -> 1). */
export function daysInclusive(from: string, to: string): number {
  const a = DATE_RE.exec(from);
  const b = DATE_RE.exec(to);
  if (!a || !b) throw new Error('invalid date');
  const ms = Date.UTC(+b[1], +b[2] - 1, +b[3]) - Date.UTC(+a[1], +a[2] - 1, +a[3]);
  return Math.round(ms / DAY_MS) + 1;
}

/** All dates from `from` to `to`, inclusive, oldest first. */
export function datesInRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

function weekday(date: string): string {
  const m = DATE_RE.exec(date)!;
  return WEEKDAYS[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()];
}

/** "5 Dec" (D MMM). */
export function formatDMMM(date: string): string {
  const m = DATE_RE.exec(date)!;
  return `${+m[3]} ${MONTHS[+m[2] - 1]}`;
}

/** "Mon 30 Nov" (EEE d MMM). */
export function formatDayLabel(date: string): string {
  return `${weekday(date)} ${formatDMMM(date)}`;
}

/** "08:15" from a contract date-time string. */
export function formatTime(takenAt: string): string {
  return takenAt.slice(11, 16);
}

/** "HH:mm" -> minutes after midnight, or null when malformed. */
export function parseClock(hhmm: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return +m[1] * 60 + +m[2];
}

export function formatClock(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}
