import { afterEach, describe, expect, it, vi } from "vitest";
import { askAssistant, fetchLiveRate, requestInvoiceDraft } from "@/lib/api";
import { createSeedData } from "@/lib/seed";
import { buildInsights } from "@/lib/summary";

const respond = (status: number, body: unknown) =>
  vi.fn(
    async () =>
      new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }),
  );

afterEach(() => vi.unstubAllGlobals());

describe("fetchLiveRate", () => {
  it("short-circuits INR without a network call", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchLiveRate("INR")).toEqual({ ok: true, value: { rate: 1, date: null } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns the rate on success", async () => {
    vi.stubGlobal("fetch", respond(200, { rate: 92.4, date: "2026-12-07" }));
    expect(await fetchLiveRate("USD")).toEqual({ ok: true, value: { rate: 92.4, date: "2026-12-07" } });
  });

  it("surfaces the server's error message", async () => {
    vi.stubGlobal("fetch", respond(502, { error: "Live rate unavailable: enter the rate manually." }));
    const result = await fetchLiveRate("EUR");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/manually/);
  });

  it("turns network failures into a Result instead of throwing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new TypeError("offline"))),
    );
    expect((await fetchLiveRate("GBP")).ok).toBe(false);
  });
});

describe("assistant client", () => {
  it("sends only the client fields the server needs (data minimisation)", async () => {
    const fetchMock = respond(200, { engine: "rules", draft: { lines: [] } });
    vi.stubGlobal("fetch", fetchMock);
    const clients = createSeedData("2026-12-08").clients;
    await requestInvoiceDraft("Bill Northwind for 10 hours at $40", clients);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const sent = JSON.parse(String(init.body)) as { clients: Record<string, unknown>[] };
    expect(Object.keys(sent.clients[0]).sort()).toEqual(["company", "country", "currency", "id", "name"]);
  });

  it("maps HTTP errors to a failed Result", async () => {
    vi.stubGlobal("fetch", respond(429, { error: "Too many requests. Try again shortly." }));
    const summary = buildInsights(createSeedData("2026-12-08"), "2026-12-08").summary;
    const result = await askAssistant("What is overdue?", summary);
    expect(result).toEqual({ ok: false, error: "Too many requests. Try again shortly." });
  });
});
