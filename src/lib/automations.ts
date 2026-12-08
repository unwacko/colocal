import type { AutomationRule, WorkspaceData } from "./types";
import { daysBetween } from "./dates";
import { firaStatus } from "./compliance/fira";

export interface AutomationAlert {
  ruleId: string;
  ruleName: string;
  severity: "info" | "warning" | "critical";
  message: string;
  href: string;
}

/** Evaluates every enabled rule against the workspace and returns the alerts it fires. */
export function runAutomations(data: WorkspaceData, today: string): AutomationAlert[] {
  const alerts: AutomationAlert[] = [];
  const clients = new Map(data.clients.map((c) => [c.id, c]));
  for (const rule of data.automations) {
    if (!rule.enabled) continue;
    alerts.push(...evaluate(rule, data, clients, today));
  }
  const rank = { critical: 0, warning: 1, info: 2 } as const;
  return alerts.sort((a, b) => rank[a.severity] - rank[b.severity]);
}

function evaluate(
  rule: AutomationRule,
  data: WorkspaceData,
  clients: Map<string, WorkspaceData["clients"][number]>,
  today: string,
): AutomationAlert[] {
  const base = { ruleId: rule.id, ruleName: rule.name };
  const t = Math.max(0, rule.thresholdDays);
  switch (rule.trigger) {
    case "invoice-overdue":
      return data.invoices
        .filter((i) => i.status === "sent" && daysBetween(i.dueDate, today) >= t)
        .map((i) => ({
          ...base,
          severity: daysBetween(i.dueDate, today) > 30 ? "critical" : "warning",
          message: `${i.number} is ${daysBetween(i.dueDate, today)} days overdue: send a reminder.`,
          href: "/workspace/invoices",
        }));
    case "fira-missing":
      return data.invoices.flatMap((i) => {
        const c = clients.get(i.clientId);
        if (!c) return [];
        const s = firaStatus(i, c, today);
        return s.state === "missing" && s.days >= t
          ? [
              {
                ...base,
                severity: "warning" as const,
                message: `FIRA pending for ${i.number} (${s.days} days since payment).`,
                href: "/workspace/compliance",
              },
            ]
          : [];
      });
    case "lut-expiring": {
      const { lutValidUntil, lutNumber } = data.profile;
      if (!lutNumber || !lutValidUntil) return [];
      const left = daysBetween(today, lutValidUntil);
      return left <= t
        ? [
            {
              ...base,
              severity: left < 0 ? "critical" : "warning",
              message: left < 0 ? "Your LUT has expired." : `Your LUT expires in ${left} days.`,
              href: "/workspace/settings",
            },
          ]
        : [];
    }
    case "task-overdue":
      return data.tasks
        .filter((k) => k.status !== "done" && daysBetween(k.dueDate, today) >= t)
        .map((k) => ({
          ...base,
          severity: "info" as const,
          message: `Task "${k.title}" is past due.`,
          href: "/workspace/tasks",
        }));
    case "proposal-expiring":
      return data.proposals
        .filter(
          (p) =>
            p.status === "sent" &&
            daysBetween(today, p.validUntil) <= t &&
            daysBetween(today, p.validUntil) >= 0,
        )
        .map((p) => ({
          ...base,
          severity: "info" as const,
          message: `Proposal "${p.title}" expires on ${p.validUntil}: follow up.`,
          href: "/workspace/proposals",
        }));
  }
}
