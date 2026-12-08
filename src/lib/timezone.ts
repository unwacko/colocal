/** Convert a meeting slot entered in India Standard Time into the client's local time. */

const IST_OFFSET_MINUTES = 330;

export interface ClientSlot {
  clientLocal: string; // e.g. "Tue, 8 Dec, 09:30"
  clientHour: number;
  withinBusinessHours: boolean;
  utc: Date;
}

export function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function istToClient(dateISO: string, timeHHmm: string, clientTz: string): ClientSlot | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateISO);
  const t = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeHHmm);
  if (!d || !t || !isValidTimezone(clientTz)) return null;
  const utcMs =
    Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2])) -
    IST_OFFSET_MINUTES * 60_000;
  const utc = new Date(utcMs);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: clientTz,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(utc);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const clientHour = Number(get("hour"));
  return {
    clientLocal: `${get("weekday")}, ${get("day")} ${get("month")}, ${get("hour")}:${get("minute")}`,
    clientHour,
    withinBusinessHours: clientHour >= 9 && clientHour < 18,
    utc,
  };
}

export const COMMON_TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "America/Toronto",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Amsterdam",
  "Asia/Dubai",
  "Asia/Singapore",
  "Australia/Sydney",
  "Asia/Kolkata",
] as const;
