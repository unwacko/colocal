import { describe, expect, it } from "vitest";
import {
  computeInvoiceTotals,
  determineTreatment,
  isLutValid,
  isValidGstinFormat,
  LUT_DECLARATION,
} from "@/lib/compliance/gst";
import { createSeedData } from "@/lib/seed";

const profile = createSeedData("2026-12-08").profile; // Maharashtra, LUT valid until 2026-12-28
const usClient = { country: "United States", state: "" };
const base = {
  lines: [{ description: "Dev", quantity: 10, rate: 50 }],
  currency: "USD" as const,
  fxRateAtInvoice: 90,
  issueDate: "2026-12-08",
};

describe("GST treatment", () => {
  it("zero-rates exports when the LUT is valid on the invoice date", () => {
    const t = computeInvoiceTotals(base, profile, usClient);
    expect(t.treatment).toBe("export-lut");
    expect(t.tax).toBe(0);
    expect(t.total).toBe(500);
    expect(t.totalInr).toBe(45000);
    expect(t.declaration).toContain(LUT_DECLARATION);
  });

  it("charges 18% IGST on exports once the LUT has expired", () => {
    const t = computeInvoiceTotals({ ...base, issueDate: "2027-01-15" }, profile, usClient);
    expect(t.treatment).toBe("export-igst");
    expect(t.tax).toBe(90);
    expect(t.warnings.join(" ")).toMatch(/LUT/);
  });

  it("splits CGST/SGST for same-state and IGST for other-state domestic clients", () => {
    const inr = { ...base, currency: "INR" as const, fxRateAtInvoice: 1 };
    const same = computeInvoiceTotals(inr, profile, { country: "India", state: "maharashtra" });
    expect(same.treatment).toBe("domestic-intra");
    expect(same.taxLines.map((l) => l.label)).toEqual(["CGST", "SGST"]);
    expect(same.tax).toBe(90);
    const other = computeInvoiceTotals(inr, profile, { country: "India", state: "Karnataka" });
    expect(other.treatment).toBe("domestic-inter");
    expect(other.taxLines).toHaveLength(1);
  });

  it("charges no GST when the supplier has no GSTIN", () => {
    expect(determineTreatment({ ...profile, gstin: "" }, usClient, "2026-12-08")).toBe("unregistered");
  });

  it("warns when an export invoice is billed in INR", () => {
    const t = computeInvoiceTotals({ ...base, currency: "INR", fxRateAtInvoice: 1 }, profile, usClient);
    expect(t.warnings.some((w) => /RBI/.test(w))).toBe(true);
  });

  it("ignores negative quantities and rates instead of producing negative totals", () => {
    const t = computeInvoiceTotals(
      { ...base, lines: [{ description: "x", quantity: -5, rate: 100 }] },
      profile,
      usClient,
    );
    expect(t.subtotal).toBe(0);
  });

  it("flags a missing exchange rate", () => {
    const t = computeInvoiceTotals({ ...base, fxRateAtInvoice: Number.NaN }, profile, usClient);
    expect(t.totalInr).toBe(0);
    expect(t.warnings.join(" ")).toMatch(/Exchange rate/);
  });

  it("validates LUT and GSTIN formats", () => {
    expect(isLutValid({ ...profile, lutNumber: "" }, "2026-12-08")).toBe(false);
    expect(isLutValid({ ...profile, lutValidUntil: "not-a-date" }, "2026-12-08")).toBe(false);
    expect(isValidGstinFormat("27ABCDE1234F1Z5")).toBe(true);
    expect(isValidGstinFormat("27ABCDE1234F1X5")).toBe(false);
    expect(isValidGstinFormat("")).toBe(false);
  });
});
