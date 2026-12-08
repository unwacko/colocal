import { NextResponse } from "next/server";

/** API responses carry user data, so they are never stored by shared caches. */
export const NO_STORE = { "Cache-Control": "no-store" } as const;

/** JSON response with `no-store` caching unless headers say otherwise. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { ...NO_STORE, ...headers } });
}

/** Uniform `{ error }` response. */
export function jsonError(status: number, error: string, headers: Record<string, string> = {}) {
  return json({ error }, status, headers);
}

/**
 * CSRF defence for state-changing endpoints: browsers always send `Origin` on
 * cross-site POSTs, so reject any request whose Origin host differs from the
 * Host it was sent to. Non-browser clients without `Origin` are allowed; they
 * cannot ride a user's session because the app has no cookies.
 */
export function isSameOrigin(headers: Headers): boolean {
  const origin = headers.get("origin");
  if (!origin) return true;
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
