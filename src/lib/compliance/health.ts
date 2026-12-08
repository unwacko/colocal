import type { WorkspaceData } from "../types";
import { daysBetween } from "../dates";
import { computeInvoiceTotals, isForeignClient, isValidGstinFormat } from "./gst";
import { firaStatus } from "./fira";

/** Points deducted per rule. Critical issues risk tax or FEMA exposure; warnings are hygiene. */
export const PENALTIES = {
  gstinInvalid: 15,
  lutMissing: 20,
  lutExpired: 20,
  lutExpiring: 5,
  firaOverdue: 8,
  firaPending: 3,
  realisationBreach: 12,
  realisationWarning: 4,
  billedInInr: 3,
} as const;

/** LUT renewal warning window, in days. */
export const LUT_EXPIRY_WARNING_DAYS = 30;

const GRADE_THRESHOLDS = [
  { min: 90, grade: "A" },
  { min: 75, grade: "B" },
  { min: 50, grade: "C" },
] as const;

export interface HealthIssue {
  id: string;
  severity: "warning" | "critical";
  title: string;
  detail: string;
  penalty: number;
}

export interface HealthReport {
  score: number;
  grade: "A" | "B" | "C" | "D";
  issues: HealthIssue[];
}

/**
 * Export-compliance health score (0–100). Every point deducted is traceable to
 * one rule so the user can see exactly what to fix.
 */
export function complianceHealth(data: WorkspaceData, today: string): HealthReport {
  const issues: HealthIssue[] = [];
  const { profile } = data;
  const clientById = new Map(data.clients.map((c) => [c.id, c]));
  const hasExports = data.invoices.some((inv) => {
    const c = clientById.get(inv.clientId);
    return c && isForeignClient(c) && inv.status !== "void";
  });

  if (profile.gstin && !isValidGstinFormat(profile.gstin)) {
    issues.push({
      id: "gstin-format",
      severity: "critical",
      title: "GSTIN looks invalid",
      detail: "Check the 15-character GSTIN in Settings.",
      penalty: PENALTIES.gstinInvalid,
    });
  }

  if (hasExports && profile.gstin) {
    if (!profile.lutNumber) {
      issues.push({
        id: "lut-missing",
        severity: "critical",
        title: "No LUT on file",
        detail:
          "Without an LUT, every export invoice must charge IGST. File GST RFD-11 for this financial year.",
        penalty: PENALTIES.lutMissing,
      });
    } else if (profile.lutValidUntil) {
      const left = daysBetween(today, profile.lutValidUntil);
      if (left < 0) {
        issues.push({
          id: "lut-expired",
          severity: "critical",
          title: "LUT expired",
          detail: `Expired ${-left} days ago. Renew it before issuing more export invoices.`,
          penalty: PENALTIES.lutExpired,
        });
      } else if (left <= LUT_EXPIRY_WARNING_DAYS) {
        issues.push({
          id: "lut-expiring",
          severity: "warning",
          title: "LUT expiring soon",
          detail: `${left} days left. LUTs are filed once per financial year.`,
          penalty: PENALTIES.lutExpiring,
        });
      }
    }
  }

  for (const inv of data.invoices) {
    const client = clientById.get(inv.clientId);
    if (!client) continue;
    const fira = firaStatus(inv, client, today);
    if (fira.state === "missing") {
      issues.push({
        id: `fira-${inv.id}`,
        severity: fira.severity === "critical" ? "critical" : "warning",
        title: `FIRA missing for ${inv.number}`,
        detail: fira.message,
        penalty: fira.severity === "critical" ? PENALTIES.firaOverdue : PENALTIES.firaPending,
      });
    } else if (fira.state === "realisation-breach" || fira.state === "realisation-warning") {
      issues.push({
        id: `real-${inv.id}`,
        severity: fira.state === "realisation-breach" ? "critical" : "warning",
        title: `${inv.number} unpaid for a long time`,
        detail: fira.message,
        penalty:
          fira.state === "realisation-breach" ? PENALTIES.realisationBreach : PENALTIES.realisationWarning,
      });
    }
    if (inv.status !== "draft" && inv.status !== "void") {
      const totals = computeInvoiceTotals(inv, profile, client);
      if (isForeignClient(client) && inv.currency === "INR") {
        issues.push({
          id: `cur-${inv.id}`,
          severity: "warning",
          title: `${inv.number} billed in INR`,
          detail: totals.warnings[totals.warnings.length - 1] ?? "",
          penalty: PENALTIES.billedInInr,
        });
      }
    }
  }

  const penalty = issues.reduce((s, i) => s + i.penalty, 0);
  const score = Math.max(0, 100 - penalty);
  const grade = GRADE_THRESHOLDS.find((t) => score >= t.min)?.grade ?? "D";
  issues.sort((a, b) => b.penalty - a.penalty);
  return { score, grade, issues };
}
