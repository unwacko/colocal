/** Date helpers working on ISO "YYYY-MM-DD" strings in UTC to avoid timezone drift. */

const DAY_MS = 86_400_000;

export function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function todayISO(now: Date = new Date()): string {
  return toISODate(now);
}

export function parseISODate(iso: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) throw new RangeError(`Invalid ISO date: ${iso}`);
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

export function isValidISODate(iso: string): boolean {
  try {
    const d = parseISODate(iso);
    return toISODate(d) === iso;
  } catch {
    return false;
  }
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseISODate(to).getTime() - parseISODate(from).getTime()) / DAY_MS);
}

export function addDays(iso: string, days: number): string {
  return toISODate(new Date(parseISODate(iso).getTime() + days * DAY_MS));
}

/** Indian financial year label (April–March), e.g. "26-27" for 2026-12-08. */
export function financialYearLabel(iso: string): string {
  const d = parseISODate(iso);
  const year = d.getUTCFullYear();
  const start = d.getUTCMonth() >= 3 ? year : year - 1;
  const two = (n: number) => String(n % 100).padStart(2, "0");
  return `${two(start)}-${two(start + 1)}`;
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

/** Last `count` month keys ending at the month of `iso`, oldest first. */
export function lastMonths(iso: string, count: number): string[] {
  const d = parseISODate(iso);
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1));
    out.push(toISODate(m).slice(0, 7));
  }
  return out;
}
