"use client";

import { EntityManager, clientOptions, enumOptions } from "@/components/EntityManager";
import { Badge } from "@/components/ui";
import { newId } from "@/lib/store";
import { CURRENCIES, PROJECT_STATUSES } from "@/lib/types";
import { addDays, todayISO } from "@/lib/dates";
import { formatMoney, titleCase } from "@/lib/format";
import { clientName } from "@/lib/selectors";
import { projectHealth } from "@/lib/finance";

export default function ProjectsPage() {
  return (
    <EntityManager
      collection="projects"
      title="Projects"
      singular="Project"
      description="Projects linked to clients, with budget burn calculated from billable time."
      newItem={(d) => ({
        id: newId("pr"),
        name: "",
        clientId: d.clients[0]?.id ?? "",
        status: "planned",
        budget: 0,
        currency: "USD",
        hourlyRate: 0,
        deadline: addDays(todayISO(), 30),
      })}
      fields={[
        { name: "name", label: "Project name", kind: "text", required: true, full: true },
        { name: "clientId", label: "Client", kind: "select", options: clientOptions, required: true },
        {
          name: "status",
          label: "Status",
          kind: "select",
          options: enumOptions(PROJECT_STATUSES, titleCase),
        },
        { name: "budget", label: "Budget", kind: "number", required: true },
        { name: "currency", label: "Currency", kind: "select", options: enumOptions(CURRENCIES) },
        { name: "hourlyRate", label: "Hourly rate", kind: "number", required: true },
        { name: "deadline", label: "Deadline", kind: "date", required: true },
      ]}
      columns={[
        {
          header: "Project",
          value: (p) => p.name,
          render: (p, d) => (
            <div>
              <p className="font-medium">{p.name}</p>
              <p className="text-xs text-muted">{clientName(d, p.clientId)}</p>
            </div>
          ),
        },
        {
          header: "Status",
          value: (p) => p.status,
          render: (p) => (
            <Badge tone={p.status === "done" ? "ok" : p.status === "on-hold" ? "warning" : "neutral"}>
              {titleCase(p.status)}
            </Badge>
          ),
        },
        {
          header: "Budget",
          value: (p) => p.budget,
          render: (p) => formatMoney(p.budget, p.currency),
          align: "right",
        },
        {
          header: "Budget used",
          value: (p, d) => healthFor(p.id, p.budget, p.hourlyRate, d).budgetUsedPct,
          render: (p, d) => {
            const h = healthFor(p.id, p.budget, p.hourlyRate, d);
            return (
              <div className="min-w-32">
                <div className="flex justify-between text-xs">
                  <span>{h.hoursLogged}h logged</span>
                  <span>{h.budgetUsedPct}%</span>
                </div>
                <div
                  className="mt-1 h-1.5 rounded-full bg-paper"
                  role="progressbar"
                  aria-label="Budget used"
                  aria-valuenow={Math.min(100, h.budgetUsedPct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className={`h-1.5 rounded-full ${h.status === "over-budget" ? "bg-red-600" : h.status === "at-risk" ? "bg-amber-500" : "bg-emerald-600"}`}
                    style={{ width: `${Math.min(100, h.budgetUsedPct)}%` }}
                  />
                </div>
              </div>
            );
          },
        },
        { header: "Deadline", value: (p) => p.deadline },
      ]}
    />
  );
}

function healthFor(
  projectId: string,
  budget: number,
  rate: number,
  d: { timeEntries: { projectId: string; minutes: number; billable: boolean }[] },
) {
  const entries = d.timeEntries.filter((t) => t.projectId === projectId);
  const billable = entries.filter((t) => t.billable).reduce((s, t) => s + t.minutes, 0);
  const total = entries.reduce((s, t) => s + t.minutes, 0);
  return projectHealth(budget, rate, billable, total);
}
