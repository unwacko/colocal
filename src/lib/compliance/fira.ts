import type { Client, Invoice } from "../types";
import { daysBetween } from "../dates";
import { isForeignClient } from "./gst";

/**
 * Rule 96A (CGST Rules): when exporting services under LUT, payment must be
 * received in convertible foreign exchange within one year of the invoice,
 * otherwise IGST becomes payable with interest.
 */
export const LUT_REALISATION_DAYS = 365;
export const LUT_REALISATION_WARN_DAYS = 270;
/** Banks usually issue the FIRA / e-FIRA within a few days of credit. */
export const FIRA_EXPECTED_WITHIN_DAYS = 15;

export type FiraState =
  | "not-applicable"
  | "complete"
  | "missing"
  | "awaiting-payment"
  | "realisation-warning"
  | "realisation-breach";

export interface FiraStatus {
  state: FiraState;
  severity: "ok" | "info" | "warning" | "critical";
  message: string;
  days: number;
}

export function firaStatus(
  invoice: Pick<Invoice, "status" | "issueDate" | "paidOn" | "firaNumber">,
  client: Pick<Client, "country">,
  today: string,
): FiraStatus {
  if (!isForeignClient(client) || invoice.status === "void" || invoice.status === "draft") {
    return { state: "not-applicable", severity: "ok", message: "No FIRA needed", days: 0 };
  }
  if (invoice.status === "paid") {
    if (invoice.firaNumber?.trim()) {
      return { state: "complete", severity: "ok", message: "FIRA on file", days: 0 };
    }
    const days = invoice.paidOn ? Math.max(0, daysBetween(invoice.paidOn, today)) : 0;
    const overdue = days > FIRA_EXPECTED_WITHIN_DAYS;
    return {
      state: "missing",
      severity: overdue ? "critical" : "warning",
      message: overdue
        ? `Paid ${days} days ago and still no FIRA: ask your bank or payout platform for it.`
        : `Paid ${days} days ago: download the FIRA once your bank issues it.`,
      days,
    };
  }
  const age = Math.max(0, daysBetween(invoice.issueDate, today));
  if (age > LUT_REALISATION_DAYS) {
    return {
      state: "realisation-breach",
      severity: "critical",
      message: `Unpaid for ${age} days: past the 1-year limit for LUT exports, so IGST may now be payable.`,
      days: age,
    };
  }
  if (age > LUT_REALISATION_WARN_DAYS) {
    return {
      state: "realisation-warning",
      severity: "warning",
      message: `Unpaid for ${age} days: ${LUT_REALISATION_DAYS - age} days left before the 1-year LUT limit.`,
      days: age,
    };
  }
  return {
    state: "awaiting-payment",
    severity: "info",
    message: `Awaiting payment (${age} days old)`,
    days: age,
  };
}
