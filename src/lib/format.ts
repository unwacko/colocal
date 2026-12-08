import type { Currency } from "./types";

const formatters = new Map<string, Intl.NumberFormat>();

/** Cached Intl formatter: creating one per render is surprisingly costly. */
export function formatMoney(amount: number, currency: Currency | string = "INR", compact = false): string {
  const key = `${currency}-${compact}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: compact ? 1 : 2,
      notation: compact ? "compact" : "standard",
    });
    formatters.set(key, f);
  }
  return f.format(Number.isFinite(amount) ? amount : 0);
}

export function formatINR(amount: number, compact = false): string {
  return formatMoney(amount, "INR", compact);
}

export function formatDate(iso: string | undefined): string {
  if (!iso) return "—";
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function titleCase(s: string): string {
  return s.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatMinutes(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h ${m.toString().padStart(2, "0")}m` : `${m}m`;
}
