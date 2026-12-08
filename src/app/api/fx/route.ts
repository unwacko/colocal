import { CURRENCIES } from "@/lib/types";
import { clientKey, rateLimit } from "@/lib/server/rateLimit";
import { FX_REQUESTS_PER_MINUTE } from "@/lib/config";
import { json, jsonError } from "@/lib/server/http";

const FX_CACHE_SECONDS = 3600;
const FX_TIMEOUT_MS = 5000;

/**
 * GET /api/fx?base=USD → { base, rate, date } with INR per 1 unit of `base`.
 * Uses the ECB reference rates from Frankfurter (fixed host, no user-supplied
 * URLs, so no SSRF surface) and caches upstream responses for an hour.
 */
export async function GET(request: Request) {
  if (!rateLimit(`fx:${clientKey(request.headers)}`, FX_REQUESTS_PER_MINUTE).ok) {
    return jsonError(429, "Too many requests");
  }
  const base = new URL(request.url).searchParams.get("base")?.toUpperCase() ?? "";
  if (!(CURRENCIES as readonly string[]).includes(base) || base === "INR") {
    return jsonError(400, "Unsupported currency");
  }
  try {
    const res = await fetch(`https://api.frankfurter.dev/v1/latest?base=${base}&symbols=INR`, {
      next: { revalidate: FX_CACHE_SECONDS },
      signal: AbortSignal.timeout(FX_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`upstream ${res.status}`);
    const body = (await res.json()) as { date?: string; rates?: { INR?: number } };
    const rate = body.rates?.INR;
    if (typeof rate !== "number" || !(rate > 0)) throw new Error("bad payload");
    return json({ base, rate, date: body.date ?? null, source: "ECB via Frankfurter" }, 200, {
      "Cache-Control": `public, s-maxage=${FX_CACHE_SECONDS}, stale-while-revalidate=86400`,
    });
  } catch {
    return jsonError(502, "Live rate unavailable: enter the rate manually.");
  }
}
