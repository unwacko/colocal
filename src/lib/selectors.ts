import type { Invoice, WorkspaceData } from "./types";
import { computeInvoiceTotals, type InvoiceTotals } from "./compliance/gst";

/** Derived-data helpers shared by pages. Pure functions of WorkspaceData. */

export function clientName(data: WorkspaceData, id: string | undefined): string {
  const c = data.clients.find((x) => x.id === id);
  return c ? c.company || c.name : "Unknown client";
}

export function projectName(data: WorkspaceData, id: string | undefined): string {
  return data.projects.find((p) => p.id === id)?.name ?? "—";
}

export function invoiceTotals(data: WorkspaceData, inv: Invoice): InvoiceTotals {
  const client = data.clients.find((c) => c.id === inv.clientId) ?? {
    country: "India",
    state: data.profile.state,
  };
  return computeInvoiceTotals(inv, data.profile, client);
}

/** INR value of an invoice: actual credit if paid, otherwise booked at invoice-date rate. */
export function invoiceInr(data: WorkspaceData, inv: Invoice): number {
  if (inv.status === "paid" && inv.inrReceived !== undefined) return inv.inrReceived;
  return invoiceTotals(data, inv).totalInr;
}

export function receivablesInr(data: WorkspaceData): number {
  return data.invoices.filter((i) => i.status === "sent").reduce((s, i) => s + invoiceInr(data, i), 0);
}
