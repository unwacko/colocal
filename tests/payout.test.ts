import { describe, expect, it } from "vitest";
import { compareChannels, DEFAULT_CHANNELS, quoteChannel } from "@/lib/compliance/payout";
import { suggestPurposeCode } from "@/lib/compliance/purposeCode";

describe("payout comparator", () => {
  it("computes net INR after fixed fee, percent fee, FX markup and INR charges", () => {
    const q = quoteChannel(1000, 90, {
      id: "swift",
      name: "x",
      fixedFee: 20,
      percentFee: 0.01,
      fxMarkup: 0.02,
      inrCharges: 100,
      issuesFira: true,
    });
    // (1000-20)*0.99 = 970.2 → *90 = 87318 → *0.98 = 85571.64 → -100
    expect(q.netInr).toBeCloseTo(85471.64, 2);
    expect(q.costInr).toBeCloseTo(90000 - 85471.64, 2);
  });

  it("ranks channels best first and never returns negative amounts", () => {
    const quotes = compareChannels(5000, 92, DEFAULT_CHANNELS);
    for (let i = 1; i < quotes.length; i++)
      expect(quotes[i - 1].netInr).toBeGreaterThanOrEqual(quotes[i].netInr);
    expect(compareChannels(10, 92).every((q) => q.netInr >= 0)).toBe(true);
  });

  it("returns zeros for invalid input", () => {
    expect(quoteChannel(-5, 90, DEFAULT_CHANNELS[0]).netInr).toBe(0);
    expect(quoteChannel(100, Number.NaN, DEFAULT_CHANNELS[0]).netInr).toBe(0);
  });
});

describe("purpose codes", () => {
  it("maps services to RBI purpose codes", () => {
    expect(suggestPurposeCode("software-development").code).toBe("P0802");
    expect(suggestPurposeCode("business-consulting").code).toBe("P1006");
    expect(suggestPurposeCode("other").code).toBe("P1099");
  });
});
