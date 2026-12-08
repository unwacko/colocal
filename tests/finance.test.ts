import { describe, expect, it } from "vitest";
import { cashflowForecast, monthlySeries, projectHealth } from "@/lib/finance";
import { nextInvoiceNumber, realisation } from "@/lib/invoicing";
import { addDays, daysBetween, financialYearLabel, isValidISODate, lastMonths } from "@/lib/dates";

describe("dates", () => {
  it("handles Indian financial years and day arithmetic", () => {
    expect(financialYearLabel("2026-12-08")).toBe("26-27");
    expect(financialYearLabel("2027-03-31")).toBe("26-27");
    expect(financialYearLabel("2027-04-01")).toBe("27-28");
    expect(daysBetween("2026-12-01", "2026-12-08")).toBe(7);
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(isValidISODate("2026-02-30")).toBe(false);
    expect(lastMonths("2026-02-15", 3)).toEqual(["2025-12", "2026-01", "2026-02"]);
  });
});

describe("invoice numbering", () => {
  it("continues the sequence within a financial year and restarts in the next", () => {
    const existing = [{ number: "CL/26-27/0001" }, { number: "CL/26-27/0009" }, { number: "CL/25-26/0040" }];
    expect(nextInvoiceNumber(existing, "2026-12-08")).toBe("CL/26-27/0010");
    expect(nextInvoiceNumber(existing, "2027-04-02")).toBe("CL/27-28/0001");
    expect(nextInvoiceNumber([], "2026-12-08").length).toBeLessThanOrEqual(16);
  });
});

describe("FX realisation", () => {
  it("reports gain, loss or none", () => {
    expect(realisation(100000, 98000)).toMatchObject({ kind: "loss", difference: -2000, differencePct: -2 });
    expect(realisation(100000, 101000)?.kind).toBe("gain");
    expect(realisation(100000, 100000)?.kind).toBe("none");
    expect(realisation(100000, undefined)).toBeNull();
    expect(realisation(0, 10)).toBeNull();
  });
});

describe("cash-flow forecast", () => {
  it("adds inflows on their day and burns expenses daily", () => {
    const f = cashflowForecast(
      10000,
      [{ expectedDate: "2026-12-18", amount: 5000, label: "A" }],
      3000,
      "2026-12-08",
      30,
    );
    expect(f.points).toHaveLength(31);
    expect(f.points[10].balance).toBeCloseTo(10000 + 5000 - 1000, 5);
    expect(f.endBalance).toBeCloseTo(12000, 5);
    expect(f.firstNegative).toBeNull();
  });

  it("detects the first negative day and treats overdue receivables as tomorrow", () => {
    const f = cashflowForecast(
      100,
      [{ expectedDate: "2026-01-01", amount: 50, label: "late" }],
      3000,
      "2026-12-08",
      10,
    );
    expect(f.points[1].balance).toBeCloseTo(50, 5);
    expect(f.firstNegative).toBe("2026-12-10");
    expect(f.lowest.balance).toBeLessThan(0);
  });

  it("clamps the horizon and ignores non-positive receivables", () => {
    const f = cashflowForecast(
      0,
      [{ expectedDate: "2026-12-10", amount: -100, label: "bad" }],
      0,
      "2026-12-08",
      9999,
    );
    expect(f.points).toHaveLength(366);
    expect(f.expectedInflow).toBe(0);
  });
});

describe("monthly series & project health", () => {
  it("buckets revenue and expenses by month", () => {
    const s = monthlySeries(
      [
        { date: "2026-12-01", amount: 1000 },
        { date: "2026-11-15", amount: 500 },
      ],
      [{ date: "2026-12-05", amount: 300 }],
      "2026-12-08",
      2,
    );
    expect(s).toEqual([
      { month: "2026-11", revenue: 500, expenses: 0, profit: 500 },
      { month: "2026-12", revenue: 1000, expenses: 300, profit: 700 },
    ]);
  });

  it("flags at-risk and over-budget projects", () => {
    expect(projectHealth(1000, 50, 60 * 10, 60 * 10).status).toBe("on-track");
    expect(projectHealth(1000, 50, 60 * 18, 60 * 18).status).toBe("at-risk");
    expect(projectHealth(1000, 50, 60 * 30, 60 * 30).status).toBe("over-budget");
    expect(projectHealth(0, 50, 0, 0).budgetUsedPct).toBe(0);
  });
});
