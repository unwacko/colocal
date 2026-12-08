import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { APP_CONFIG, AI_LIMITS } from "@/lib/config";
import { blankInvoice } from "@/lib/invoicing";
import { complianceHealth, PENALTIES } from "@/lib/compliance/health";
import { createSeedData } from "@/lib/seed";
import { fromFormValues, toFormValues, type FieldDef } from "@/components/entity/types";

const TODAY = "2026-12-08";

describe("blankInvoice", () => {
  const data = createSeedData(TODAY);

  it("defaults to the first client, its currency and the configured payment terms", () => {
    const inv = blankInvoice(data, TODAY, "new1");
    expect(inv.clientId).toBe(data.clients[0].id);
    expect(inv.currency).toBe(data.clients[0].currency);
    expect(inv.dueDate).toBe("2026-12-23");
    expect(inv.status).toBe("draft");
    expect(inv.number).toMatch(/^CL\/26-27\/\d{4}$/);
  });

  it("uses a fixed rate of 1 for INR clients and applies patches", () => {
    const inr = data.clients.find((c) => c.currency === "INR");
    if (!inr) throw new Error("seed has an INR client");
    const inv = blankInvoice(data, TODAY, "new2", { clientId: inr.id });
    expect(inv.fxRateAtInvoice).toBe(1);
  });
});

describe("complianceHealth scoring", () => {
  it("deducts exactly the named penalties and grades the result", () => {
    const report = complianceHealth(createSeedData(TODAY), TODAY);
    const total = report.issues.reduce((s, i) => s + i.penalty, 0);
    expect(report.score).toBe(Math.max(0, 100 - total));
    const allowed = new Set<number>(Object.values(PENALTIES));
    expect(report.issues.every((i) => allowed.has(i.penalty))).toBe(true);
  });

  it("flags a missing LUT for an exporter as critical", () => {
    const data = createSeedData(TODAY);
    data.profile.lutNumber = "";
    const issue = complianceHealth(data, TODAY).issues.find((i) => i.id === "lut-missing");
    expect(issue?.penalty).toBe(PENALTIES.lutMissing);
  });
});

describe("configuration", () => {
  it("keeps limits positive and consistent", () => {
    for (const v of [...Object.values(APP_CONFIG), ...Object.values(AI_LIMITS)]) expect(v).toBeGreaterThan(0);
    expect(AI_LIMITS.maxBodyBytes).toBeGreaterThan(AI_LIMITS.maxTextChars * 4);
  });
});

describe("entity form values", () => {
  const fields: FieldDef[] = [
    { name: "name", label: "Name", kind: "text" },
    { name: "rate", label: "Rate", kind: "number" },
    { name: "notes", label: "Notes", kind: "textarea", optional: true },
    { name: "billable", label: "Billable", kind: "checkbox" },
  ];

  it("round-trips a record through the form, coercing types", () => {
    const item = { id: "x", name: "A", rate: 10, billable: true, extra: "kept" };
    const values = toFormValues(item, fields);
    expect(values).toEqual({ name: "A", rate: 10, notes: "", billable: true });
    const saved = fromFormValues(item, { ...values, rate: "12.5" }, fields);
    expect(saved).toEqual({
      id: "x",
      name: "A",
      rate: 12.5,
      notes: undefined,
      billable: true,
      extra: "kept",
    });
  });

  it("turns an empty number into NaN so validation rejects it", () => {
    expect(Number.isNaN(fromFormValues({}, { rate: "" }, fields).rate)).toBe(true);
  });
});

/** WCAG 2.2 relative luminance and contrast ratio. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("design tokens meet WCAG AA contrast", () => {
  const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
  const token = (name: string) => {
    const m = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`));
    if (!m) throw new Error(`token ${name} missing`);
    return m[1];
  };

  it.each([
    ["ink", "paper"],
    ["muted", "paper"],
    ["accent", "paper"],
    ["ink", "accent-soft"],
    ["paper", "ink"],
  ])("%s on %s ≥ 4.5:1", (fg, bg) => {
    expect(contrast(token(fg), token(bg))).toBeGreaterThanOrEqual(4.5);
  });

  it("muted text on white ≥ 4.5:1", () => {
    expect(contrast(token("muted"), "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });
});
