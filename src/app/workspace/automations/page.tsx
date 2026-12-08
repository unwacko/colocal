"use client";

import { useMemo } from "react";
import { useStore } from "@/lib/store";
import { todayISO } from "@/lib/dates";
import { runAutomations } from "@/lib/automations";
import { Badge, Card, Checkbox, EmptyState, Loading, PageHeader } from "@/components/ui";

const TRIGGER_HELP = {
  "invoice-overdue": "Fires when a sent invoice is this many days past due",
  "fira-missing": "Fires when a paid export invoice has no FIRA after this many days",
  "lut-expiring": "Fires when your LUT expires within this many days",
  "task-overdue": "Fires when an open task is this many days past due",
  "proposal-expiring": "Fires when a sent proposal expires within this many days",
} as const;

export default function AutomationsPage() {
  const { data, upsert } = useStore();
  const today = todayISO();
  const alerts = useMemo(() => (data ? runAutomations(data, today) : []), [data, today]);
  if (!data) return <Loading />;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Automations"
        description="Rules that watch your workspace and surface what needs action on the dashboard. Adjust the thresholds to your workflow."
      />
      <Card title="Rules">
        <ul className="divide-y divide-line">
          {data.automations.map((rule) => (
            <li key={rule.id} className="flex flex-wrap items-center justify-between gap-4 py-3">
              <div>
                <p className="font-medium">{rule.name}</p>
                <p className="text-sm text-muted">{TRIGGER_HELP[rule.trigger]}</p>
              </div>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-sm">
                  Days
                  <input
                    type="number"
                    min={0}
                    max={365}
                    value={rule.thresholdDays}
                    onChange={(e) =>
                      upsert("automations", {
                        ...rule,
                        thresholdDays: Math.min(365, Math.max(0, Math.round(Number(e.target.value) || 0))),
                      })
                    }
                    className="w-20 rounded-md border border-line px-2 py-1"
                  />
                </label>
                <Checkbox
                  label="Enabled"
                  checked={rule.enabled}
                  onChange={(enabled) => upsert("automations", { ...rule, enabled })}
                />
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Card title={`Fired today (${alerts.length})`}>
        {alerts.length === 0 ? (
          <EmptyState title="Nothing fired" />
        ) : (
          <ul className="space-y-2">
            {alerts.map((a, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <Badge tone={a.severity}>{a.severity}</Badge>
                <span>
                  <strong>{a.ruleName}:</strong> {a.message}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
