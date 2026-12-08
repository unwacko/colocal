import { describe, expect, it } from "vitest";
import { createSeedData } from "@/lib/seed";
import { workspaceSchema, invoiceSchema, clientSchema, meetingSchema, fieldErrors } from "@/lib/schemas";
import { complianceHealth } from "@/lib/compliance/health";
import { runAutomations } from "@/lib/automations";
import { buildInsights } from "@/lib/summary";
import { istToClient } from "@/lib/timezone";
import { redactSensitive } from "@/lib/redact";
import { csvCell, toCsv } from "@/lib/csv";

const today = "2026-12-08";

describe("schemas", () => {
  it("accepts the seed workspace", () => {
    expect(workspaceSchema.safeParse(createSeedData(today)).success).toBe(true);
  });

  it("rejects invalid invoices with field-level messages", () => {
    const inv = {
      ...createSeedData(today).invoices[0],
      lines: [],
      dueDate: "2020-01-01",
      fxRateAtInvoice: -1,
    };
    const r = invoiceSchema.safeParse(inv);
    expect(r.success).toBe(false);
    if (!r.success) {
      const errs = fieldErrors(r.error);
      expect(errs.lines).toMatch(/at least one/i);
      expect(errs.fxRateAtInvoice).toBeDefined();
    }
  });

  it("rejects bad emails, unsafe links and oversized fields", () => {
    const c = createSeedData(today).clients[0];
    expect(clientSchema.safeParse({ ...c, email: "nope" }).success).toBe(false);
    expect(clientSchema.safeParse({ ...c, name: "x".repeat(500) }).success).toBe(false);
    const m = createSeedData(today).meetings[0];
    expect(meetingSchema.safeParse({ ...m, link: "javascript:alert(1)" }).success).toBe(false);
    expect(meetingSchema.safeParse({ ...m, time: "25:00" }).success).toBe(false);
  });
});

describe("compliance health & automations on the demo workspace", () => {
  const data = createSeedData(today);

  it("deducts for the missing FIRA and the expiring LUT", () => {
    const h = complianceHealth(data, today);
    const ids = h.issues.map((i) => i.id);
    expect(ids).toContain("fira-i2");
    expect(ids).toContain("lut-expiring");
    expect(h.score).toBe(100 - h.issues.reduce((s, i) => s + i.penalty, 0));
  });

  it("penalises an expired LUT and a missing LUT", () => {
    expect(
      complianceHealth(
        { ...data, profile: { ...data.profile, lutValidUntil: "2026-01-01" } },
        today,
      ).issues.some((i) => i.id === "lut-expired"),
    ).toBe(true);
    expect(
      complianceHealth({ ...data, profile: { ...data.profile, lutNumber: "" } }, today).issues.some(
        (i) => i.id === "lut-missing",
      ),
    ).toBe(true);
  });

  it("fires enabled rules only", () => {
    const alerts = runAutomations(data, today);
    expect(alerts.some((a) => a.ruleId === "a1")).toBe(true);
    const disabled = runAutomations(
      { ...data, automations: data.automations.map((a) => ({ ...a, enabled: false })) },
      today,
    );
    expect(disabled).toHaveLength(0);
  });

  it("builds an AI summary with aggregates only (no client names or emails)", () => {
    const { summary } = buildInsights(data, today);
    const json = JSON.stringify(summary);
    for (const c of data.clients) {
      expect(json).not.toContain(c.email);
      expect(json).not.toContain(c.name);
    }
    expect(summary.overdueCount).toBeGreaterThan(0);
  });
});

describe("utilities", () => {
  it("converts IST meeting times to the client's timezone", () => {
    const slot = istToClient("2026-12-09", "20:30", "America/New_York");
    expect(slot?.clientHour).toBe(10);
    expect(slot?.withinBusinessHours).toBe(true);
    expect(istToClient("2026-12-09", "09:00", "America/Los_Angeles")?.withinBusinessHours).toBe(false);
    expect(istToClient("2026-12-09", "9am", "America/New_York")).toBeNull();
    expect(istToClient("2026-12-09", "10:00", "Mars/Base")).toBeNull();
  });

  it("redacts emails, phone numbers and tax IDs", () => {
    const out = redactSensitive(
      "Mail emily@corp.com or call +1 (415) 555-0199. GSTIN 27ABCDE1234F1Z5, PAN ABCDE1234F. Bill 40 hours at $50",
    );
    expect(out).not.toMatch(/emily@|555-0199|27ABCDE1234F1Z5|ABCDE1234F\b/);
    expect(out).toContain("40 hours at $50");
  });

  it("escapes CSV and neutralises spreadsheet formulas", () => {
    expect(csvCell('a "quoted", value')).toBe('"a ""quoted"", value"');
    expect(csvCell('=HYPERLINK("x")')).toMatch(/^"'=/);
    expect(csvCell(-42)).toBe("-42");
    expect(toCsv(["a", "b"], [[1, 2]])).toBe("a,b\r\n1,2");
  });
});
