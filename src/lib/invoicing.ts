import type { Invoice, WorkspaceData } from "./types";
import { addDays, financialYearLabel } from "./dates";
import { APP_CONFIG } from "./config";
import { round2 } from "./compliance/gst";

/**
 * Next sequential invoice number for the financial year of `issueDate`,
 * e.g. "CL/26-27/0007". GST rules require numbers to be unique per FY and at
 * most 16 characters.
 */
export function nextInvoiceNumber(
  existing: Pick<Invoice, "number">[],
  issueDate: string,
  prefix = "CL",
): string {
  const fy = financialYearLabel(issueDate);
  const head = `${prefix}/${fy}/`;
  const max = existing.reduce((m, inv) => {
    if (!inv.number.startsWith(head)) return m;
    const n = Number.parseInt(inv.number.slice(head.length), 10);
    return Number.isFinite(n) ? Math.max(m, n) : m;
  }, 0);
  return `${head}${String(max + 1).padStart(4, "0")}`;
}

export interface Realisation {
  bookedInr: number;
  receivedInr: number;
  difference: number;
  differencePct: number;
  kind: "gain" | "loss" | "none";
}

/**
 * Compares the INR value booked at the invoice-date rate with the INR that
 * actually reached the bank. The gap mixes exchange-rate movement and
 * platform/bank charges, which is what a freelancer needs for their books.
 */
export function realisation(bookedInr: number, receivedInr: number | undefined): Realisation | null {
  if (receivedInr === undefined || !(bookedInr > 0)) return null;
  const difference = round2(receivedInr - bookedInr);
  return {
    bookedInr,
    receivedInr,
    difference,
    differencePct: round2((difference / bookedInr) * 100),
    kind: Math.abs(difference) < 0.01 ? "none" : difference > 0 ? "gain" : "loss",
  };
}

/** A new draft invoice for the first (or given) client, with sensible defaults. */
export function blankInvoice(
  data: Pick<WorkspaceData, "clients" | "invoices" | "profile">,
  today: string,
  id: string,
  patch: Partial<Invoice> = {},
): Invoice {
  const client = data.clients.find((c) => c.id === patch.clientId) ?? data.clients[0];
  return {
    id,
    number: nextInvoiceNumber(data.invoices, today),
    clientId: client?.id ?? "",
    issueDate: today,
    dueDate: addDays(today, APP_CONFIG.defaultPaymentTermsDays),
    currency: client?.currency ?? "USD",
    lines: [{ description: "", quantity: 1, rate: 0 }],
    serviceType: data.profile.defaultServiceType,
    fxRateAtInvoice: client?.currency === "INR" ? 1 : Number.NaN,
    status: "draft",
    remindersSent: 0,
    ...patch,
  };
}
