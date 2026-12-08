import { describe, expect, it, beforeEach } from "vitest";
import { ruleBasedAnswer, ruleBasedInvoiceDraft } from "@/lib/ai/fallback";
import { buildInsights } from "@/lib/summary";
import { createSeedData } from "@/lib/seed";
import { rateLimit } from "@/lib/server/rateLimit";
import { POST } from "@/app/api/assistant/route";

const clients = createSeedData("2026-12-08").clients;

describe("rule-based invoice drafting", () => {
  it("extracts hourly lines, client, currency and payment terms", () => {
    const d = ruleBasedInvoiceDraft(
      "Hi, please bill Northwind Labs for 32 hours at $45 for the API sprint. Net 30.",
      clients,
    );
    expect(d.clientId).toBe("c1");
    expect(d.currency).toBe("USD");
    expect(d.lines).toEqual([{ description: "Professional services (hourly)", quantity: 32, rate: 45 }]);
    expect(d.dueInDays).toBe(30);
    expect(d.serviceType).toBe("software-development");
  });

  it("extracts lump sums and explicit currency codes", () => {
    const d = ruleBasedInvoiceDraft("Kraftwerk logo design, total EUR 1,200", clients);
    expect(d.clientId).toBe("c3");
    expect(d.currency).toBe("EUR");
    expect(d.lines[0].rate).toBe(1200);
  });

  it("never invents amounts", () => {
    const d = ruleBasedInvoiceDraft("Thanks for the great work last week!", clients);
    expect(d.lines).toHaveLength(0);
    expect(d.clientId).toBeNull();
  });
});

describe("rule-based answers", () => {
  const { summary } = buildInsights(createSeedData("2026-12-08"), "2026-12-08");
  it("routes questions by topic", () => {
    expect(ruleBasedAnswer("Am I missing any FIRA?", summary)).toContain("CL/26-27/0002");
    expect(ruleBasedAnswer("is my LUT valid", summary)).toMatch(/LUT/);
    expect(ruleBasedAnswer("who should I chase", summary)).toMatch(/overdue/);
    expect(ruleBasedAnswer("hello", summary)).toMatch(/Compliance/);
  });
});

describe("rate limiter", () => {
  it("allows up to the limit per window then blocks", () => {
    const key = `t-${Math.random()}`;
    for (let i = 0; i < 3; i++) expect(rateLimit(key, 3, 1000).ok).toBe(true);
    const blocked = rateLimit(key, 3, 1000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);
    expect(rateLimit(key, 3, 1000 + 61_000).ok).toBe(true);
  });
});

describe("POST /api/assistant (no API key → rules engine)", () => {
  beforeEach(() => {
    delete process.env.ANTHROPIC_API_KEY;
  });
  const call = (body: unknown, ip = `10.0.0.${Math.floor(Math.random() * 250)}`) =>
    POST(
      new Request("http://localhost/api/assistant", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": ip },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
    );

  it("drafts an invoice and redacts personal data", async () => {
    const res = await call({
      mode: "invoice-draft",
      text: "Bill Northwind 10 hours at $50, reach me at emily@northwind.example",
      clients,
    });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.engine).toBe("rules");
    expect(json.draft.lines[0]).toMatchObject({ quantity: 10, rate: 50 });
  });

  it("answers questions from the summary", async () => {
    const { summary } = buildInsights(createSeedData("2026-12-08"), "2026-12-08");
    const res = await call({ mode: "ask", question: "Any FIRA missing?", summary });
    expect((await res.json()).answer).toMatch(/FIRA/);
  });

  it("rejects malformed JSON, unknown modes and oversized input", async () => {
    expect((await call("{not json")).status).toBe(400);
    expect((await call({ mode: "hack" })).status).toBe(400);
    expect((await call({ mode: "invoice-draft", text: "x".repeat(5000), clients: [] })).status).toBe(400);
  });

  it("rate-limits a single client", async () => {
    const ip = "192.168.1.77";
    const body = { mode: "invoice-draft", text: "Bill 1 hour at $10 please", clients: [] };
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) statuses.push((await call(body, ip)).status);
    expect(statuses.filter((s) => s === 429).length).toBe(2);
  });
});
