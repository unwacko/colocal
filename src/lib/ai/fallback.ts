import type { Currency, ServiceType } from "../types";
import { CURRENCIES } from "../types";

/**
 * Deterministic fallbacks for the AI features. The app stays fully usable
 * without an API key, during outages, or when the model declines a request.
 */

export interface DraftLine {
  description: string;
  quantity: number;
  rate: number;
}

export interface InvoiceDraft {
  clientId: string | null;
  currency: Currency;
  serviceType: ServiceType;
  dueInDays: number;
  lines: DraftLine[];
  notes: string;
}

const SYMBOLS: Record<string, Currency> = { $: "USD", "€": "EUR", "£": "GBP", "₹": "INR" };

function detectCurrency(text: string, fallback: Currency): Currency {
  const code = CURRENCIES.find((c) => new RegExp(`\\b${c}\\b`, "i").test(text));
  if (code) return code;
  for (const [sym, cur] of Object.entries(SYMBOLS)) if (text.includes(sym)) return cur;
  return fallback;
}

/** Matches full company/contact name, or the company's distinctive first word ("Kraftwerk" for "Kraftwerk GmbH"). */
function clientMentioned(lowerText: string, c: { name: string; company: string }): boolean {
  const company = c.company.trim().toLowerCase();
  const name = c.name.trim().toLowerCase();
  if ((company && lowerText.includes(company)) || (name && lowerText.includes(name))) return true;
  const firstWord = (company.split(/\s+/)[0] ?? "").replace(/[^a-z0-9]/g, "");
  return firstWord.length >= 4 && new RegExp(`\\b${firstWord}\\b`).test(lowerText);
}

const num = (s: string) => Number(s.replace(/,/g, ""));

const SERVICE_KEYWORDS: [RegExp, ServiceType][] = [
  [/\b(app|api|backend|frontend|develop|code|bug|feature|sprint|website|web)\b/i, "software-development"],
  [/\b(design|logo|ui|ux|figma|brand)\b/i, "design"],
  [/\b(seo|ads|campaign|marketing|social)\b/i, "marketing"],
  [/\b(data|etl|pipeline|analytics|dashboard)\b/i, "data-processing"],
  [/\b(consult|strategy|advisory|workshop)\b/i, "software-consulting"],
  [/\b(support|maintenance|hosting|server)\b/i, "it-support"],
];

export function ruleBasedInvoiceDraft(
  text: string,
  clients: { id: string; name: string; company: string; currency: Currency }[],
): InvoiceDraft {
  const lower = text.toLowerCase();
  const client = clients.find((c) => clientMentioned(lower, c)) ?? null;
  const currency = detectCurrency(text, client?.currency ?? "USD");
  const lines: DraftLine[] = [];

  // "40 hours at $50", "40 hrs @ 50/hr"
  const hourly =
    /(\d+(?:\.\d+)?)\s*(?:hours|hrs|hr|h)\b[^\d]{0,12}?(?:at|@|x|×)\s*[^\d\s]{0,3}\s*([\d,]+(?:\.\d+)?)/gi;
  for (const m of text.matchAll(hourly)) {
    lines.push({ description: "Professional services (hourly)", quantity: num(m[1]), rate: num(m[2]) });
  }
  if (lines.length === 0) {
    // "$4,500", "USD 1200", "1,200 EUR"
    const amount =
      /(?:[$€£₹]\s*|\b(?:USD|EUR|GBP|INR|AUD|CAD|SGD|AED)\s*)([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*(?:USD|EUR|GBP|INR|AUD|CAD|SGD|AED)\b/gi;
    for (const m of text.matchAll(amount)) {
      const value = num(m[1] ?? m[2] ?? "0");
      if (value > 0) lines.push({ description: "Professional services", quantity: 1, rate: value });
    }
  }
  const net = /net\s*(\d{1,3})/i.exec(text);
  const serviceType = SERVICE_KEYWORDS.find(([re]) => re.test(text))?.[1] ?? "other";
  return {
    clientId: client?.id ?? null,
    currency,
    serviceType,
    dueInDays: net ? Math.min(120, num(net[1])) : 15,
    lines: lines.slice(0, 10),
    notes: lines.length
      ? "Drafted with rule-based parsing. Please review the amounts."
      : "No amounts found: add line items manually.",
  };
}

export interface WorkspaceSummary {
  business: string;
  currencyNote: string;
  receivablesInr: number;
  overdueCount: number;
  overdueInr: number;
  firaMissing: string[];
  lutDaysLeft: number | null;
  complianceScore: number;
  topIssues: string[];
  cashLowestInr: number;
  cashLowestDate: string;
  monthRevenueInr: number;
  monthExpensesInr: number;
  openTasks: number;
  pipeline: string;
}

export function ruleBasedAnswer(question: string, s: WorkspaceSummary): string {
  const q = question.toLowerCase();
  const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
  if (/fira|firc|remittance/.test(q)) {
    return s.firaMissing.length
      ? `FIRA is still missing for ${s.firaMissing.join(", ")}. Download it from your bank or payout platform (Wise, Payoneer and Skydo issue them in-app), then record the number on the invoice.`
      : "Every paid export invoice has a FIRA on file.";
  }
  if (/lut|undertaking|igst|zero.?rated/.test(q)) {
    if (s.lutDaysLeft === null)
      return "No LUT is recorded. Without one, export invoices must charge 18% IGST. File GST RFD-11 on the GST portal and add the ARN in Settings.";
    return s.lutDaysLeft < 0
      ? `Your LUT expired ${-s.lutDaysLeft} days ago. Renew it before raising more export invoices, or they will need IGST.`
      : `Your LUT is valid for ${s.lutDaysLeft} more days. Export invoices are zero-rated with the LUT declaration printed automatically.`;
  }
  if (/overdue|chase|unpaid|owe|receivable/.test(q)) {
    return `${s.overdueCount} invoice(s) are overdue, worth ${inr(s.overdueInr)}. Total receivables are ${inr(s.receivablesInr)}. Open Invoices → Follow-ups for a ranked list with reminder drafts.`;
  }
  if (/cash|runway|balance|forecast/.test(q)) {
    return `Projected lowest balance is ${inr(s.cashLowestInr)} on ${s.cashLowestDate}. ${s.cashLowestInr < 0 ? "That's negative: chase overdue invoices or delay discretionary spend." : "You stay positive over the forecast window."}`;
  }
  if (/compliance|score|risk|gst/.test(q)) {
    return `Compliance score: ${s.complianceScore}/100. ${s.topIssues.length ? `Fix first: ${s.topIssues.join("; ")}.` : "No open issues."}`;
  }
  return `This month: revenue ${inr(s.monthRevenueInr)}, expenses ${inr(s.monthExpensesInr)}. Receivables ${inr(s.receivablesInr)} (${s.overdueCount} overdue). Compliance ${s.complianceScore}/100. ${s.openTasks} open tasks. Pipeline: ${s.pipeline}.`;
}
