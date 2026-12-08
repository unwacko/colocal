import type { BusinessProfile, Client, Invoice } from "../types";
import { parseISODate } from "../dates";

/** Standard GST rate for most professional / IT services in India. */
export const SERVICE_GST_RATE = 0.18;

export type TaxTreatment =
  | "unregistered" // supplier has no GSTIN: no GST charged
  | "export-lut" // export of services, zero-rated under LUT, no IGST
  | "export-igst" // export of services with IGST paid (refund claimable)
  | "domestic-intra" // CGST + SGST
  | "domestic-inter"; // IGST

export interface TaxLine {
  label: string;
  rate: number;
  amount: number;
}

export interface InvoiceTotals {
  subtotal: number;
  taxLines: TaxLine[];
  tax: number;
  total: number;
  /** Total converted to INR at the invoice-date exchange rate. */
  totalInr: number;
  treatment: TaxTreatment;
  declaration: string | null;
  warnings: string[];
}

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function isForeignClient(client: Pick<Client, "country">): boolean {
  return client.country.trim().toLowerCase() !== "india";
}

export function isLutValid(profile: BusinessProfile, onDate: string): boolean {
  if (!profile.lutNumber.trim() || !profile.lutValidUntil) return false;
  try {
    return parseISODate(onDate).getTime() <= parseISODate(profile.lutValidUntil).getTime();
  } catch {
    return false;
  }
}

export function determineTreatment(
  profile: BusinessProfile,
  client: Pick<Client, "country" | "state">,
  issueDate: string,
): TaxTreatment {
  if (!profile.gstin.trim()) return "unregistered";
  if (isForeignClient(client)) return isLutValid(profile, issueDate) ? "export-lut" : "export-igst";
  return client.state.trim().toLowerCase() === profile.state.trim().toLowerCase()
    ? "domestic-intra"
    : "domestic-inter";
}

export const LUT_DECLARATION =
  "Supply meant for export of services under Letter of Undertaking without payment of integrated tax (IGST).";

export function computeInvoiceTotals(
  invoice: Pick<Invoice, "lines" | "currency" | "fxRateAtInvoice" | "issueDate">,
  profile: BusinessProfile,
  client: Pick<Client, "country" | "state">,
): InvoiceTotals {
  const subtotal = round2(
    invoice.lines.reduce((sum, l) => sum + Math.max(0, l.quantity) * Math.max(0, l.rate), 0),
  );
  const treatment = determineTreatment(profile, client, invoice.issueDate);
  const warnings: string[] = [];
  let taxLines: TaxLine[] = [];
  let declaration: string | null = null;

  switch (treatment) {
    case "export-lut":
      declaration = `${LUT_DECLARATION} LUT ARN: ${profile.lutNumber}.`;
      break;
    case "export-igst":
      taxLines = [{ label: "IGST", rate: SERVICE_GST_RATE, amount: round2(subtotal * SERVICE_GST_RATE) }];
      declaration = "Supply meant for export of services on payment of integrated tax (IGST).";
      warnings.push(
        "No valid LUT on the invoice date: IGST is charged. File or renew your LUT (GST RFD-11) to export without tax.",
      );
      break;
    case "domestic-intra": {
      const half = SERVICE_GST_RATE / 2;
      taxLines = [
        { label: "CGST", rate: half, amount: round2(subtotal * half) },
        { label: "SGST", rate: half, amount: round2(subtotal * half) },
      ];
      break;
    }
    case "domestic-inter":
      taxLines = [{ label: "IGST", rate: SERVICE_GST_RATE, amount: round2(subtotal * SERVICE_GST_RATE) }];
      break;
    case "unregistered":
      break;
  }

  if (isForeignClient(client) && invoice.currency === "INR") {
    warnings.push(
      "Export invoices are normally billed in convertible foreign currency. INR billing qualifies as export only where RBI permits it.",
    );
  }
  if (!isForeignClient(client) && invoice.currency !== "INR") {
    warnings.push("Domestic clients are normally invoiced in INR.");
  }
  if (!(invoice.fxRateAtInvoice > 0)) {
    warnings.push("Exchange rate on the invoice date is missing, so the INR value cannot be computed.");
  }

  const tax = round2(taxLines.reduce((s, t) => s + t.amount, 0));
  const total = round2(subtotal + tax);
  const fx = invoice.currency === "INR" ? 1 : invoice.fxRateAtInvoice;
  return {
    subtotal,
    taxLines,
    tax,
    total,
    totalInr: fx > 0 ? round2(total * fx) : 0,
    treatment,
    declaration,
    warnings,
  };
}

/** GSTIN format: 2-digit state code, 10-char PAN, entity digit, 'Z', checksum char. */
export const GSTIN_PATTERN = /^[0-3][0-9][A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export function isValidGstinFormat(gstin: string): boolean {
  return GSTIN_PATTERN.test(gstin.trim().toUpperCase());
}
