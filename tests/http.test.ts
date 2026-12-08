import { describe, expect, it } from "vitest";
import { isSameOrigin, json, jsonError } from "@/lib/server/http";
import { POST } from "@/app/api/assistant/route";
import { GET } from "@/app/api/fx/route";

const headers = (init: Record<string, string>) => new Headers(init);

describe("isSameOrigin (CSRF guard)", () => {
  it("allows same-origin browser requests", () => {
    expect(isSameOrigin(headers({ origin: "https://colocal.app", host: "colocal.app" }))).toBe(true);
  });
  it("prefers the proxy's forwarded host", () => {
    expect(
      isSameOrigin(headers({ origin: "https://a.app", host: "internal:3000", "x-forwarded-host": "a.app" })),
    ).toBe(true);
  });
  it("rejects cross-site origins", () => {
    expect(isSameOrigin(headers({ origin: "https://evil.example", host: "colocal.app" }))).toBe(false);
  });
  it("rejects malformed origins", () => {
    expect(isSameOrigin(headers({ origin: "not a url", host: "colocal.app" }))).toBe(false);
  });
  it("allows non-browser clients that send no Origin", () => {
    expect(isSameOrigin(headers({ host: "colocal.app" }))).toBe(true);
  });
});

describe("JSON helpers", () => {
  it("mark responses as non-cacheable by default", async () => {
    const res = json({ a: 1 });
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ a: 1 });
  });
  it("shape errors uniformly and keep extra headers", async () => {
    const res = jsonError(429, "slow down", { "Retry-After": "5" });
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("5");
    expect(await res.json()).toEqual({ error: "slow down" });
  });
});

describe("API route guards", () => {
  it("POST /api/assistant rejects cross-origin requests with 403", async () => {
    const res = await POST(
      new Request("http://colocal.app/api/assistant", {
        method: "POST",
        headers: { host: "colocal.app", origin: "https://evil.example", "x-forwarded-for": "9.9.9.1" },
        body: JSON.stringify({ mode: "ask", question: "hello?" }),
      }),
    );
    expect(res.status).toBe(403);
  });

  it("POST /api/assistant responses are never cached", async () => {
    const res = await POST(
      new Request("http://localhost/api/assistant", {
        method: "POST",
        headers: { "x-forwarded-for": "9.9.9.2" },
        body: "{bad json",
      }),
    );
    expect(res.status).toBe(400);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("GET /api/fx rejects unsupported currencies without calling upstream", async () => {
    for (const base of ["INR", "XYZ", "", "USD&symbols=EUR"]) {
      const res = await GET(
        new Request(`http://localhost/api/fx?base=${encodeURIComponent(base)}`, {
          headers: { "x-forwarded-for": "9.9.9.3" },
        }),
      );
      expect(res.status).toBe(400);
    }
  });
});
