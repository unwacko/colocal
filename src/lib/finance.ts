import { addDays, daysBetween, lastMonths, monthKey } from "./dates";
import { round2 } from "./compliance/gst";

export interface MonthPoint {
  month: string;
  revenue: number;
  expenses: number;
  profit: number;
}

export interface PaidItem {
  date: string;
  amount: number;
}

/** Revenue (cash received) vs expenses per month, oldest first. */
export function monthlySeries(
  revenue: PaidItem[],
  expenses: PaidItem[],
  today: string,
  months = 6,
): MonthPoint[] {
  const keys = lastMonths(today, months);
  const sum = (items: PaidItem[], k: string) =>
    round2(items.filter((i) => monthKey(i.date) === k).reduce((s, i) => s + i.amount, 0));
  return keys.map((month) => {
    const r = sum(revenue, month);
    const e = sum(expenses, month);
    return { month, revenue: r, expenses: e, profit: round2(r - e) };
  });
}

export interface Receivable {
  expectedDate: string;
  amount: number;
  label: string;
}

export interface ForecastPoint {
  date: string;
  balance: number;
}

export interface Forecast {
  points: ForecastPoint[];
  lowest: ForecastPoint;
  firstNegative: string | null;
  endBalance: number;
  expectedInflow: number;
  expectedOutflow: number;
}

/**
 * Day-by-day cash projection. Inflows land on their expected date (overdue
 * items are assumed to land tomorrow); expenses burn evenly each day.
 */
export function cashflowForecast(
  startBalance: number,
  receivables: Receivable[],
  monthlyBurn: number,
  today: string,
  horizonDays = 60,
): Forecast {
  const days = Math.max(1, Math.min(365, Math.floor(horizonDays)));
  const daily = Math.max(0, monthlyBurn) / 30;
  const inflowByDay = new Map<number, number>();
  for (const r of receivables) {
    if (!(r.amount > 0)) continue;
    const offset = Math.max(1, daysBetween(today, r.expectedDate));
    if (offset > days) continue;
    inflowByDay.set(offset, (inflowByDay.get(offset) ?? 0) + r.amount);
  }
  const points: ForecastPoint[] = [{ date: today, balance: round2(startBalance) }];
  let balance = startBalance;
  let firstNegative: string | null = startBalance < 0 ? today : null;
  for (let d = 1; d <= days; d++) {
    balance += (inflowByDay.get(d) ?? 0) - daily;
    const date = addDays(today, d);
    points.push({ date, balance: round2(balance) });
    if (firstNegative === null && balance < 0) firstNegative = date;
  }
  const lowest = points.reduce((lo, p) => (p.balance < lo.balance ? p : lo), points[0]);
  const expectedInflow = round2([...inflowByDay.values()].reduce((s, v) => s + v, 0));
  return {
    points,
    lowest,
    firstNegative,
    endBalance: round2(balance),
    expectedInflow,
    expectedOutflow: round2(daily * days),
  };
}

export interface ProjectHealth {
  hoursLogged: number;
  billableValue: number;
  budgetUsedPct: number;
  effectiveHourlyRate: number;
  status: "on-track" | "at-risk" | "over-budget";
}

export function projectHealth(
  budget: number,
  hourlyRate: number,
  billableMinutes: number,
  totalMinutes: number,
): ProjectHealth {
  const hoursLogged = round2(totalMinutes / 60);
  const billableValue = round2((billableMinutes / 60) * hourlyRate);
  const budgetUsedPct = budget > 0 ? round2((billableValue / budget) * 100) : 0;
  const effectiveHourlyRate =
    hoursLogged > 0 ? round2(Math.min(billableValue, budget || billableValue) / hoursLogged) : 0;
  const status = budgetUsedPct > 100 ? "over-budget" : budgetUsedPct > 80 ? "at-risk" : "on-track";
  return { hoursLogged, billableValue, budgetUsedPct, effectiveHourlyRate, status };
}
