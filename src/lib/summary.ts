import type { WorkspaceData } from "./types";
import type { WorkspaceSummary } from "./ai/fallback";
import { addDays, daysBetween, monthKey } from "./dates";
import { cashflowForecast, monthlySeries, type Forecast, type MonthPoint } from "./finance";
import { complianceHealth, type HealthReport } from "./compliance/health";
import { firaStatus } from "./compliance/fira";
import { clientAverageDelay } from "./collections";
import { invoiceInr, receivablesInr } from "./selectors";
import { APP_CONFIG } from "./config";

export interface Insights {
  months: MonthPoint[];
  forecast: Forecast;
  health: HealthReport;
  summary: WorkspaceSummary;
}

/** Monthly burn = average of the last few months of expenses (min ₹0). */
export function averageMonthlyBurn(data: WorkspaceData, today: string): number {
  const months = monthlySeries(
    [],
    data.expenses.map((e) => ({ date: e.date, amount: e.amount })),
    today,
    APP_CONFIG.burnAverageMonths,
  );
  return months.reduce((s, m) => s + m.expenses, 0) / 3;
}

/**
 * One pass over the workspace producing everything the dashboard and the AI
 * assistant need. Only aggregates leave this function (no names or emails),
 * which is what gets sent to the AI.
 */
export function buildInsights(
  data: WorkspaceData,
  today: string,
  startingBalance: number = APP_CONFIG.defaultStartingBalanceInr,
): Insights {
  const revenue = data.invoices
    .filter((i) => i.status === "paid" && i.paidOn)
    .map((i) => ({ date: i.paidOn as string, amount: invoiceInr(data, i) }));
  const expenses = data.expenses.map((e) => ({ date: e.date, amount: e.amount }));
  const months = monthlySeries(revenue, expenses, today, APP_CONFIG.chartMonths);

  const receivables = data.invoices
    .filter((i) => i.status === "sent")
    .map((i) => {
      const delay = Math.round(clientAverageDelay(i.clientId, data.invoices));
      const expected = addDays(i.dueDate, delay);
      return {
        expectedDate: expected < today ? addDays(today, 1) : expected,
        amount: invoiceInr(data, i),
        label: i.number,
      };
    });
  const forecast = cashflowForecast(
    startingBalance,
    receivables,
    averageMonthlyBurn(data, today),
    today,
    APP_CONFIG.forecastHorizonDays,
  );
  const health = complianceHealth(data, today);

  const overdue = data.invoices.filter((i) => i.status === "sent" && daysBetween(i.dueDate, today) > 0);
  const clients = new Map(data.clients.map((c) => [c.id, c]));
  const firaMissing = data.invoices
    .filter((i) => {
      const c = clients.get(i.clientId);
      return c && firaStatus(i, c, today).state === "missing";
    })
    .map((i) => i.number);
  const thisMonth = months[months.length - 1] ?? { revenue: 0, expenses: 0 };
  const openDeals = data.deals.filter((d) => d.stage !== "won" && d.stage !== "lost");

  const summary: WorkspaceSummary = {
    business: data.profile.name,
    currencyNote: "All amounts in INR",
    receivablesInr: Math.round(receivablesInr(data)),
    overdueCount: overdue.length,
    overdueInr: Math.round(overdue.reduce((s, i) => s + invoiceInr(data, i), 0)),
    firaMissing,
    lutDaysLeft:
      data.profile.lutNumber && data.profile.lutValidUntil
        ? daysBetween(today, data.profile.lutValidUntil)
        : null,
    complianceScore: health.score,
    topIssues: health.issues.slice(0, 3).map((i) => `${i.title}: ${i.detail}`.slice(0, 200)),
    cashLowestInr: Math.round(forecast.lowest.balance),
    cashLowestDate: forecast.lowest.date,
    monthRevenueInr: Math.round(thisMonth.revenue),
    monthExpensesInr: Math.round(thisMonth.expenses),
    openTasks: data.tasks.filter((t) => t.status !== "done").length,
    pipeline: `${openDeals.length} open deals across ${new Set(openDeals.map((d) => d.currency)).size} currencies`,
  };
  return { months, forecast, health, summary };
}

export function currentMonthKey(today: string): string {
  return monthKey(today);
}
