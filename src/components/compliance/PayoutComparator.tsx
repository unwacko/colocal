"use client";

import { useCallback, useMemo, useState } from "react";
import { useLiveRate } from "@/hooks/useLiveRate";
import { CURRENCIES, type Currency } from "@/lib/types";
import { compareChannels, DEFAULT_CHANNELS, type PayoutChannel } from "@/lib/compliance/payout";
import { formatINR, formatMoney } from "@/lib/format";
import { Badge, Button, Card, SelectField, TextField } from "../ui";

type FeeKey = "fixedFee" | "percentFee" | "fxMarkup";
const FEE_KEYS: readonly FeeKey[] = ["fixedFee", "percentFee", "fxMarkup"];
const FEE_LABELS: Record<FeeKey, string> = {
  fixedFee: "flat fee",
  percentFee: "percent fee",
  fxMarkup: "FX markup percent",
};
const FOREIGN_CURRENCIES = CURRENCIES.filter((c) => c !== "INR").map((c) => ({ value: c, label: c }));

/** Shows the fee input value: flat fees as-is, percentages from fraction to percent. */
const toInput = (key: FeeKey, value: number) => (key === "fixedFee" ? value : +(value * 100).toFixed(3));
/** Parses a fee input back into the stored representation, never negative. */
const fromInput = (key: FeeKey, raw: string) => {
  const v = Math.max(0, Number(raw) || 0);
  return key === "fixedFee" ? v : v / 100;
};

/** Compares how much INR each payout route actually delivers for one foreign payment. */
export function PayoutComparator() {
  const [amount, setAmount] = useState("5000");
  const [currency, setCurrency] = useState<Currency>("USD");
  const [mid, setMid] = useState("92.7");
  const [channels, setChannels] = useState<PayoutChannel[]>(DEFAULT_CHANNELS);
  const setMidRate = useCallback((rate: number) => setMid(String(rate)), []);
  const liveRate = useLiveRate(setMidRate);

  const quotes = useMemo(
    () => compareChannels(Number(amount), Number(mid), channels),
    [amount, mid, channels],
  );
  const best = quotes[0];
  const worst = quotes[quotes.length - 1];

  const editChannel = (id: string, key: FeeKey, raw: string) =>
    setChannels((cs) => cs.map((c) => (c.id === id ? { ...c, [key]: fromInput(key, raw) } : c)));

  return (
    <Card title="Payout route comparator">
      <div className="grid gap-4 sm:grid-cols-4">
        <TextField label="Amount received" type="number" step="any" value={amount} onChange={setAmount} />
        <SelectField
          label="Currency"
          value={currency}
          onChange={(v) => setCurrency(v as Currency)}
          options={FOREIGN_CURRENCIES}
        />
        <TextField
          label={`Mid-market ₹ per ${currency}`}
          type="number"
          step="any"
          value={mid}
          onChange={setMid}
          hint={liveRate.status || "Use the live rate or enter your own"}
        />
        <div className="flex items-end">
          <Button variant="secondary" onClick={() => liveRate.load(currency)} disabled={liveRate.loading}>
            Live rate
          </Button>
        </div>
      </div>
      {best && worst && best.netInr > 0 && (
        <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900" role="status">
          <strong>{best.channel.name}</strong> puts the most in your account: {formatINR(best.netInr)}. That’s{" "}
          {formatINR(best.netInr - worst.netInr)} more than {worst.channel.name} on{" "}
          {formatMoney(Number(amount), currency)}.
        </p>
      )}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Net INR received by payout channel. Fee inputs are editable.</caption>
          <thead className="text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="py-2">
                Route
              </th>
              <th scope="col" className="py-2">
                Flat fee ({currency})
              </th>
              <th scope="col" className="py-2">
                % fee
              </th>
              <th scope="col" className="py-2">
                FX markup %
              </th>
              <th scope="col" className="py-2 text-right">
                You receive
              </th>
              <th scope="col" className="py-2 text-right">
                Cost
              </th>
            </tr>
          </thead>
          <tbody>
            {quotes.map((q, idx) => (
              <tr key={q.channel.id} className="border-t border-line">
                <th scope="row" className="py-2 font-medium">
                  {q.channel.name} {idx === 0 && <Badge tone="ok">Best</Badge>}
                </th>
                {FEE_KEYS.map((k) => (
                  <td key={k} className="py-2 pr-2">
                    <label className="sr-only" htmlFor={`${q.channel.id}-${k}`}>
                      {q.channel.name} {FEE_LABELS[k]}
                    </label>
                    <input
                      id={`${q.channel.id}-${k}`}
                      type="number"
                      step="any"
                      min="0"
                      className="min-h-6 w-20 rounded-md border border-line px-2 py-1"
                      value={toInput(k, q.channel[k])}
                      onChange={(e) => editChannel(q.channel.id, k, e.target.value)}
                    />
                  </td>
                ))}
                <td className="py-2 text-right font-medium tabular-nums">{formatINR(q.netInr)}</td>
                <td className="py-2 text-right tabular-nums text-muted">{q.costPct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-muted">
          Default fees are illustrative and change often. Edit them to match your own pricing. Bank SWIFT also
          deducts about ₹500 in INR charges.
        </p>
      </div>
    </Card>
  );
}
