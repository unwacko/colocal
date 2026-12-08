import type { WorkspaceData } from "../types";
import { daysBetween } from "../dates";
import { computeInvoiceTotals, isForeignClient, isValidGstinFormat } from "./gst";
import { firaStatus } from "./fira";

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
    issues.push({ id: "gstin-format", severity: "critical", title: "GSTIN looks invalid", detail: "Check the 15-character GSTIN in Settings.", penalty: 15 });
  }

  if (hasExports && profile.gstin) {
    if (!profile.lutNumber) {
      issues.push({ id: "lut-missing", severity: "critical", title: "No LUT on file", detail: "Without an LUT, every export invoice must charge IGST. File GST RFD-11 for this financial year.", penalty: 20 });
    } else if (profile.lutValidUntil) {
      const left = daysBetween(today, profile.lutValidUntil);
      if (left < 0) {
        issues.push({ id: "lut-expired", severity: "critical", title: "LUT expired", detail: `Expired ${-left} days ago. Renew it before issuing more export invoices.`, penalty: 20 });
      } else if (left <= 30) {
        issues.push({ id: "lut-expiring", severity: "warning", title: "LUT expiring soon", detail: `${left} days left. LUTs are filed once per financial year.`, penalty: 5 });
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
        penalty: fira.severity === "critical" ? 8 : 3,
      });
    } else if (fira.state === "realisation-breach" || fira.state === "realisation-warning") {
      issues.push({
        id: `real-${inv.id}`,
        severity: fira.state === "realisation-breach" ? "critical" : "warning",
        title: `${inv.number} unpaid for a long time`,
        detail: fira.message,
        penalty: fira.state === "realisation-breach" ? 12 : 4,
      });
    }
    if (inv.status !== "draft" && inv.status !== "void") {
      const totals = computeInvoiceTotals(inv, profile, client);
      if (isForeignClient(client) && inv.currency === "INR") {
        issues.push({ id: `cur-${inv.id}`, severity: "warning", title: `${inv.number} billed in INR`, detail: totals.warnings[totals.warnings.length - 1] ?? "", penalty: 3 });
      }
    }
  }

  const penalty = issues.reduce((s, i) => s + i.penalty, 0);
  const score = Math.max(0, 100 - penalty);
  const grade = score >= 90 ? "A" : score >= 75 ? "B" : score >= 50 ? "C" : "D";
  issues.sort((a, b) => b.penalty - a.penalty);
  return { score, grade, issues };
}
