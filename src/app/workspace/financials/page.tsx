"use client";

import { useMemo, useState } from "react";
import { useWorkspace } from "@/lib/store";
import { todayISO } from "@/lib/dates";
import { buildInsights } from "@/lib/summary";
import { realisation } from "@/lib/invoicing";
import { clientName, invoiceTotals } from "@/lib/selectors";
import { formatINR } from "@/lib/format";
import { Card, Loading, PageHeader, Stat, TextField } from "@/components/ui";
import { ForecastChart, RevenueChart } from "@/components/charts";
import { APP_CONFIG } from "@/lib/config";

export default function FinancialsPage() {
  const data = useWorkspace();
  const today = todayISO();
  const [balance, setBalance] = useState<string>(String(APP_CONFIG.defaultStartingBalanceInr));
  const insights = useMemo(
    () => (data ? buildInsights(data, today, Number(balance) || 0) : null),
    [data, today, balance],
  );
  if (!data || !insights) return <Loading />;
  const { months, forecast } = insights;
  const sixRevenue = months.reduce((s, m) => s + m.revenue, 0);
  const sixExpenses = months.reduce((s, m) => s + m.expenses, 0);
  const margin = sixRevenue > 0 ? Math.round(((sixRevenue - sixExpenses) / sixRevenue) * 100) : 0;

  const realised = data.invoices
    .filter((i) => i.status === "paid" && i.inrReceived !== undefined && i.currency !== "INR")
    .map((i) => ({ inv: i, r: realisation(invoiceTotals(data, i).totalInr, i.inrReceived)! }));
  const netRealisation = realised.reduce((s, x) => s + x.r.difference, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financials"
        description="Profit, cash-flow runway and the true INR you realised on foreign invoices."
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Revenue (6 mo)" value={formatINR(sixRevenue, true)} />
        <Stat label="Expenses (6 mo)" value={formatINR(sixExpenses, true)} />
        <Stat label="Profit margin" value={`${margin}%`} tone={margin >= 0 ? "good" : "bad"} />
        <Stat
          label="FX realisation (net)"
          value={formatINR(netRealisation, true)}
          hint="Received vs booked at invoice-date rate"
          tone={netRealisation >= 0 ? "good" : "bad"}
        />
      </div>
      <Card title="Monthly revenue vs expenses">
        <RevenueChart data={months} />
      </Card>
      <Card title="60-day cash-flow forecast">
        <div className="mb-4 max-w-xs">
          <TextField
            label="Current bank balance (₹)"
            type="number"
            value={balance}
            onChange={setBalance}
            hint="Used only for this projection. Not stored."
          />
        </div>
        <ForecastChart points={forecast.points} />
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted">Lowest point</dt>
            <dd className="font-medium">
              {formatINR(forecast.lowest.balance)} on {forecast.lowest.date}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Balance in 60 days</dt>
            <dd className="font-medium">{formatINR(forecast.endBalance)}</dd>
          </div>
          <div>
            <dt className="text-muted">Runs negative</dt>
            <dd className={`font-medium ${forecast.firstNegative ? "text-red-700" : "text-emerald-700"}`}>
              {forecast.firstNegative ?? "Not in this window"}
            </dd>
          </div>
        </dl>
      </Card>
      <Card title="Foreign invoice realisation">
        {realised.length === 0 ? (
          <p className="text-sm text-muted">No paid foreign invoices yet.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Booked vs received INR</caption>
            <thead className="text-xs uppercase tracking-wide text-muted">
              <tr>
                <th scope="col" className="py-2">
                  Invoice
                </th>
                <th scope="col" className="py-2 text-right">
                  Booked
                </th>
                <th scope="col" className="py-2 text-right">
                  Received
                </th>
                <th scope="col" className="py-2 text-right">
                  Gain / loss
                </th>
              </tr>
            </thead>
            <tbody>
              {realised.map(({ inv, r }) => (
                <tr key={inv.id} className="border-t border-line">
                  <td className="py-2">
                    {inv.number} <span className="text-muted">· {clientName(data, inv.clientId)}</span>
                  </td>
                  <td className="py-2 text-right tabular-nums">{formatINR(r.bookedInr)}</td>
                  <td className="py-2 text-right tabular-nums">{formatINR(r.receivedInr)}</td>
                  <td
                    className={`py-2 text-right tabular-nums ${r.difference < 0 ? "text-red-700" : "text-emerald-700"}`}
                  >
                    {formatINR(r.difference)} ({r.differencePct}%)
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
