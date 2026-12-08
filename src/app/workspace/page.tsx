"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useWorkspace } from "@/lib/store";
import { todayISO } from "@/lib/dates";
import { buildInsights } from "@/lib/summary";
import { runAutomations } from "@/lib/automations";
import { formatINR } from "@/lib/format";
import { Badge, Card, EmptyState, Loading, PageHeader, Stat } from "@/components/ui";
import { ForecastChart, RevenueChart } from "@/components/charts";
import { APP_CONFIG } from "@/lib/config";

export default function Dashboard() {
  const data = useWorkspace();
  const today = todayISO();
  const view = useMemo(
    () => (data ? { insights: buildInsights(data, today), alerts: runAutomations(data, today) } : null),
    [data, today],
  );
  if (!data || !view) return <Loading />;
  const { insights, alerts } = view;
  const { summary, forecast, health, months } = insights;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Good day, ${data.profile.ownerName.split(" ")[0]}`}
        description={`${data.profile.name} at a glance: money in, money due, compliance and what needs you today.`}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Revenue this month"
          value={formatINR(summary.monthRevenueInr, true)}
          hint={`Expenses ${formatINR(summary.monthExpensesInr, true)}`}
        />
        <Stat
          label="Receivables"
          value={formatINR(summary.receivablesInr, true)}
          hint={`${summary.overdueCount} overdue · ${formatINR(summary.overdueInr, true)}`}
          tone={summary.overdueCount ? "bad" : "neutral"}
        />
        <Stat
          label="Compliance score"
          value={`${health.score}/100`}
          hint={`Grade ${health.grade} · ${health.issues.length} open issue(s)`}
          tone={health.score >= 90 ? "good" : health.score < 75 ? "bad" : "neutral"}
        />
        <Stat
          label="Lowest cash (60 days)"
          value={formatINR(forecast.lowest.balance, true)}
          hint={`on ${forecast.lowest.date}`}
          tone={forecast.lowest.balance < 0 ? "bad" : "good"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card
          title="Needs your attention"
          className="lg:col-span-2"
          action={
            <Link href="/workspace/automations" className="text-xs underline">
              Rules
            </Link>
          }
        >
          {alerts.length === 0 ? (
            <EmptyState title="All clear" hint="No automation rules fired today." />
          ) : (
            <ul className="space-y-2">
              {alerts.slice(0, APP_CONFIG.dashboardAlertLimit).map((a, i) => (
                <li key={`${a.ruleId}-${i}`}>
                  <Link
                    href={a.href}
                    className="flex items-start gap-2 rounded-lg p-2 text-sm hover:bg-paper"
                  >
                    <Badge tone={a.severity}>{a.severity}</Badge>
                    <span>{a.message}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Revenue vs expenses (INR)" className="lg:col-span-3">
          <RevenueChart data={months} />
        </Card>
      </div>

      <Card
        title="Cash-flow forecast"
        action={
          <Link href="/workspace/financials" className="text-xs underline">
            Details
          </Link>
        }
      >
        <ForecastChart points={forecast.points} />
        <p className="mt-2 text-sm text-muted">
          Expected inflows {formatINR(forecast.expectedInflow)} from open invoices (adjusted for each client’s
          payment history) against about {formatINR(forecast.expectedOutflow)} of spend.
          {forecast.firstNegative
            ? ` Balance turns negative on ${forecast.firstNegative}.`
            : " Balance stays positive."}
        </p>
      </Card>
    </div>
  );
}
