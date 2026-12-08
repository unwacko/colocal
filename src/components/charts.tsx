import type { MonthPoint, ForecastPoint } from "@/lib/finance";
import { formatINR } from "@/lib/format";

/** Dependency-free SVG charts. Each ships a visually hidden data table for screen readers. */

export function RevenueChart({ data }: { data: MonthPoint[] }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.revenue, d.expenses]));
  const w = 600,
    h = 200,
    pad = 24,
    group = (w - pad * 2) / Math.max(1, data.length),
    bar = Math.min(28, group / 3);
  return (
    <figure>
      <svg
        viewBox={`0 0 ${w} ${h + 24}`}
        className="h-auto w-full"
        role="img"
        aria-label="Monthly revenue and expenses, last six months"
      >
        <line x1={pad} x2={w - pad} y1={h} y2={h} stroke="var(--color-line)" />
        {data.map((d, i) => {
          const x = pad + i * group + group / 2;
          const rh = (d.revenue / max) * (h - 20),
            eh = (d.expenses / max) * (h - 20);
          return (
            <g key={d.month}>
              <rect x={x - bar - 2} y={h - rh} width={bar} height={rh} rx={4} fill="var(--color-ink)" />
              <rect
                x={x + 2}
                y={h - eh}
                width={bar}
                height={eh}
                rx={4}
                fill="var(--color-accent)"
                opacity={0.75}
              />
              <text x={x} y={h + 16} textAnchor="middle" fontSize="11" fill="var(--color-muted)">
                {d.month.slice(5)}/{d.month.slice(2, 4)}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 flex gap-4 text-xs text-muted">
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-ink" aria-hidden="true" />
          Revenue received
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-accent/75" aria-hidden="true" />
          Expenses
        </span>
      </figcaption>
      <table className="sr-only">
        <caption>Monthly revenue and expenses</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Revenue</th>
            <th scope="col">Expenses</th>
            <th scope="col">Profit</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.month}>
              <td>{d.month}</td>
              <td>{formatINR(d.revenue)}</td>
              <td>{formatINR(d.expenses)}</td>
              <td>{formatINR(d.profit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export function ForecastChart({ points }: { points: ForecastPoint[] }) {
  if (points.length < 2) return null;
  const w = 600,
    h = 180,
    pad = 8;
  const values = points.map((p) => p.balance);
  const min = Math.min(0, ...values),
    max = Math.max(1, ...values);
  const x = (i: number) => pad + (i / (points.length - 1)) * (w - pad * 2);
  const y = (v: number) => pad + (1 - (v - min) / (max - min || 1)) * (h - pad * 2);
  const path = points
    .map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.balance).toFixed(1)}`)
    .join(" ");
  const step = Math.ceil(points.length / 8);
  return (
    <figure>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Projected cash balance over ${points.length - 1} days, from ${formatINR(values[0])} to ${formatINR(values[values.length - 1])}`}
      >
        {min < 0 && <line x1={pad} x2={w - pad} y1={y(0)} y2={y(0)} stroke="#b91c1c" strokeDasharray="4 4" />}
        <path
          d={`${path} L${x(points.length - 1)},${y(min)} L${x(0)},${y(min)} Z`}
          fill="var(--color-accent-soft)"
          opacity={0.6}
        />
        <path d={path} fill="none" stroke="var(--color-ink)" strokeWidth={2} />
      </svg>
      <table className="sr-only">
        <caption>Projected balance</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Balance</th>
          </tr>
        </thead>
        <tbody>
          {points
            .filter((_, i) => i % step === 0)
            .map((p) => (
              <tr key={p.date}>
                <td>{p.date}</td>
                <td>{formatINR(p.balance)}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </figure>
  );
}
