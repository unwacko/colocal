import { NextResponse } from "next/server";
import { CURRENCIES } from "@/lib/types";
import { clientKey, rateLimit } from "@/lib/server/rateLimit";

/**
 * GET /api/fx?base=USD → { base, rate, date } with INR per 1 unit of `base`.
 * Uses the ECB reference rates from Frankfurter (fixed host, no user-supplied
 * URLs, so no SSRF surface) and caches upstream responses for an hour.
 */
export async function GET(request: Request) {
  if (!rateLimit(`fx:${clientKey(request.headers)}`, 60).ok) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const base = new URL(request.url).searchParams.get("base")?.toUpperCase() ?? "";
  if (!(CURRENCIES as readonly string[]).includes(base) || base === "INR") {
    return NextResponse.json({ error: "Unsupported currency" }, { status: 400 });
  }
  try {
    const res = await fetch(`https://api.frankfurter.dev/v1/latest?base=${base}&symbols=INR`, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`upstream ${res.status}`);
    const json = (await res.json()) as { date?: string; rates?: { INR?: number } };
    const rate = json.rates?.INR;
    if (typeof rate !== "number" || !(rate > 0)) throw new Error("bad payload");
    return NextResponse.json(
      { base, rate, date: json.date ?? null, source: "ECB via Frankfurter" },
      { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
    );
  } catch {
    return NextResponse.json({ error: "Live rate unavailable: enter the rate manually." }, { status: 502 });
  }
}
