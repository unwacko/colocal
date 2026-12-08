import { describe, expect, it } from "vitest";
import { clientAverageDelay, draftReminder, prioritiseFollowUps, reminderTone } from "@/lib/collections";
import { createSeedData } from "@/lib/seed";
import type { Invoice } from "@/lib/types";

const today = "2026-12-08";

describe("collections", () => {
  it("picks reminder tone by lateness and reminders already sent", () => {
    expect(reminderTone(2, 0)).toBe("gentle");
    expect(reminderTone(10, 0)).toBe("firm");
    expect(reminderTone(2, 1)).toBe("firm");
    expect(reminderTone(45, 0)).toBe("final");
    expect(reminderTone(0, 2)).toBe("final");
  });

  it("computes a client's average payment delay from paid invoices", () => {
    const inv = (due: string, paid: string): Invoice => ({
      ...createSeedData(today).invoices[0],
      clientId: "x",
      status: "paid",
      dueDate: due,
      paidOn: paid,
    });
    expect(clientAverageDelay("x", [inv("2026-11-01", "2026-11-11"), inv("2026-10-01", "2026-09-28")])).toBe(
      5,
    );
    expect(clientAverageDelay("nobody", [])).toBe(0);
  });

  it("ranks the seed workspace's overdue invoices and skips paid/not-yet-due ones", () => {
    const data = createSeedData(today);
    const list = prioritiseFollowUps(data.invoices, data.clients, () => 100000, today);
    const numbers = list.map((f) => f.invoice.number);
    expect(numbers).toContain("CL/26-27/0003");
    expect(numbers).not.toContain("CL/26-27/0001"); // paid
    expect(numbers).not.toContain("CL/26-27/0004"); // due in 10 days
    expect(list[0].daysOverdue).toBeGreaterThanOrEqual(list[list.length - 1].daysOverdue);
  });

  it("drafts a reminder that names the invoice and amount", () => {
    const data = createSeedData(today);
    const [first] = prioritiseFollowUps(data.invoices, data.clients, () => 1, today);
    const text = draftReminder(first, "Piyush", "$4,050.00");
    expect(text).toContain(first.invoice.number);
    expect(text).toContain("$4,050.00");
  });
});
