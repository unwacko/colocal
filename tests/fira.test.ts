import { describe, expect, it } from "vitest";
import { firaStatus } from "@/lib/compliance/fira";

const foreign = { country: "Germany" };
const today = "2026-12-08";

describe("FIRA status", () => {
  it("is not applicable for domestic clients and drafts", () => {
    expect(firaStatus({ status: "paid", issueDate: "2026-11-01" }, { country: "India" }, today).state).toBe(
      "not-applicable",
    );
    expect(firaStatus({ status: "draft", issueDate: "2026-11-01" }, foreign, today).state).toBe(
      "not-applicable",
    );
  });

  it("is complete when a FIRA number is recorded", () => {
    expect(
      firaStatus(
        { status: "paid", issueDate: "2026-11-01", paidOn: "2026-11-10", firaNumber: "F-1" },
        foreign,
        today,
      ).state,
    ).toBe("complete");
  });

  it("escalates a missing FIRA from warning to critical after 15 days", () => {
    const recent = firaStatus(
      { status: "paid", issueDate: "2026-11-01", paidOn: "2026-12-01" },
      foreign,
      today,
    );
    expect(recent).toMatchObject({ state: "missing", severity: "warning", days: 7 });
    const old = firaStatus(
      { status: "paid", issueDate: "2026-10-01", paidOn: "2026-11-01", firaNumber: "  " },
      foreign,
      today,
    );
    expect(old).toMatchObject({ state: "missing", severity: "critical" });
  });

  it("warns as the one-year realisation limit approaches and flags breaches", () => {
    expect(firaStatus({ status: "sent", issueDate: "2026-11-20" }, foreign, today).state).toBe(
      "awaiting-payment",
    );
    expect(firaStatus({ status: "sent", issueDate: "2026-02-01" }, foreign, today).state).toBe(
      "realisation-warning",
    );
    expect(firaStatus({ status: "sent", issueDate: "2025-11-01" }, foreign, today)).toMatchObject({
      state: "realisation-breach",
      severity: "critical",
    });
  });
});
