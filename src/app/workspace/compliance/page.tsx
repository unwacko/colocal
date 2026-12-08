"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useWorkspace } from "@/lib/store";
import { CURRENCIES, SERVICE_TYPES, type Currency, type ServiceType } from "@/lib/types";
import { daysBetween, todayISO } from "@/lib/dates";
import { complianceHealth } from "@/lib/compliance/health";
import { firaStatus } from "@/lib/compliance/fira";
import { isForeignClient } from "@/lib/compliance/gst";
import { compareChannels, DEFAULT_CHANNELS, type PayoutChannel } from "@/lib/compliance/payout";
import { SERVICE_LABELS, suggestPurposeCode } from "@/lib/compliance/purposeCode";
import { clientName } from "@/lib/selectors";
import { formatINR, formatMoney } from "@/lib/format";
import { Badge, Button, Card, EmptyState, Loading, PageHeader, SelectField, TextField } from "@/components/ui";

export default function CompliancePage() {
  const data = useWorkspace();
  const today = todayISO();
  const [amount, setAmount] = useState("5000");
  const [currency, setCurrency] = useState<Currency>("USD");
  const [mid, setMid] = useState("92.7");
  const [rateNote, setRateNote] = useState("");
  const [channels, setChannels] = useState<PayoutChannel[]>(DEFAULT_CHANNELS);
  const [service, setService] = useState<ServiceType>("software-development");

  const health = useMemo(() => (data ? complianceHealth(data, today) : null), [data, today]);
  const quotes = useMemo(() => compareChannels(Number(amount), Number(mid), channels), [amount, mid, channels]);
  if (!data || !health) return <Loading />;

  const clients = new Map(data.clients.map((c) => [c.id, c]));
  const exportInvoices = data.invoices.filter((i) => {
    const c = clients.get(i.clientId);
    return c && isForeignClient(c) && i.status !== "draft" && i.status !== "void";
  });
  const lutLeft = data.profile.lutValidUntil ? daysBetween(today, data.profile.lutValidUntil) : null;
  const purpose = suggestPurposeCode(service);
  const best = quotes[0];
  const worst = quotes[quotes.length - 1];

  const loadRate = async () => {
    setRateNote("Fetching…");
    try {
      const res = await fetch(`/api/fx?base=${currency}`);
      const json = (await res.json()) as { rate?: number; date?: string; error?: string };
      if (!res.ok || !json.rate) throw new Error(json.error ?? "Unavailable");
      setMid(String(json.rate));
      setRateNote(`ECB reference rate, ${json.date}`);
    } catch (e) {
      setRateNote(e instanceof Error ? e.message : "Unavailable");
    }
  };

  const editChannel = (id: string, key: keyof PayoutChannel, value: number) =>
    setChannels((cs) => cs.map((c) => (c.id === id ? { ...c, [key]: value } : c)));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Export compliance"
        description="Everything an Indian exporter of services must track: LUT validity, FIRA for every foreign payment, the one-year payment rule, purpose codes and what each payout route really costs. General guidance only: confirm filings with your CA."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Compliance health">
          <p className="text-5xl font-semibold tabular-nums">{health.score}<span className="text-xl text-muted">/100</span></p>
          <p className="mt-1 text-sm text-muted">Grade {health.grade}. Each deduction below maps to one rule.</p>
          <div className="mt-4 rounded-xl bg-paper p-3 text-sm">
            <p className="font-medium">Letter of Undertaking (LUT)</p>
            {data.profile.lutNumber ? (
              <p className={lutLeft !== null && lutLeft < 30 ? "text-amber-900" : ""}>
                ARN {data.profile.lutNumber} · {lutLeft === null ? "no expiry set" : lutLeft < 0 ? `expired ${-lutLeft} days ago` : `valid for ${lutLeft} more days`}
              </p>
            ) : (
              <p className="text-red-800">Not on file. <Link className="underline" href="/workspace/settings">Add it in Settings</Link></p>
            )}
          </div>
        </Card>
        <Card title="Issues to fix" className="lg:col-span-2">
          {health.issues.length === 0 ? (
            <EmptyState title="No issues" hint="Your export paperwork is in order." />
          ) : (
            <ul className="space-y-2">
              {health.issues.map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-3 rounded-lg border border-line p-3 text-sm">
                  <div>
                    <p className="font-medium">{i.title}</p>
                    <p className="text-muted">{i.detail}</p>
                  </div>
                  <Badge tone={i.severity}>−{i.penalty}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="FIRA tracker">
        {exportInvoices.length === 0 ? (
          <EmptyState title="No export invoices yet" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">FIRA status of export invoices</caption>
              <thead className="text-xs uppercase tracking-wide text-muted">
                <tr><th scope="col" className="py-2">Invoice</th><th scope="col" className="py-2">Client</th><th scope="col" className="py-2">Status</th><th scope="col" className="py-2">What to do</th></tr>
              </thead>
              <tbody>
                {exportInvoices.map((inv) => {
                  const s = firaStatus(inv, clients.get(inv.clientId)!, today);
                  return (
                    <tr key={inv.id} className="border-t border-line">
                      <td className="py-2 font-medium">{inv.number}</td>
                      <td className="py-2">{clientName(data, inv.clientId)}</td>
                      <td className="py-2"><Badge tone={s.severity}>{s.state.replace("-", " ")}</Badge></td>
                      <td className="py-2 text-muted">{s.state === "complete" ? `FIRA ${inv.firaNumber}` : s.message}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Payout route comparator">
        <div className="grid gap-4 sm:grid-cols-4">
          <TextField label="Amount received" type="number" step="any" value={amount} onChange={setAmount} />
          <SelectField label="Currency" value={currency} onChange={(v) => setCurrency(v as Currency)} options={CURRENCIES.filter((c) => c !== "INR").map((c) => ({ value: c, label: c }))} />
          <TextField label={`Mid-market ₹ per ${currency}`} type="number" step="any" value={mid} onChange={setMid} hint={rateNote || "Use the live rate or enter your own"} />
          <div className="flex items-end"><Button variant="secondary" onClick={loadRate}>Live rate</Button></div>
        </div>
        {best && best.netInr > 0 && (
          <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900" role="status">
            <strong>{best.channel.name}</strong> puts the most in your account: {formatINR(best.netInr)}. That’s {formatINR(best.netInr - worst.netInr)} more than {worst.channel.name} on {formatMoney(Number(amount), currency)}.
          </p>
        )}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Net INR received by payout channel. Fee inputs are editable.</caption>
            <thead className="text-xs uppercase tracking-wide text-muted">
              <tr>
                <th scope="col" className="py-2">Route</th>
                <th scope="col" className="py-2">Flat fee ({currency})</th>
                <th scope="col" className="py-2">% fee</th>
                <th scope="col" className="py-2">FX markup %</th>
                <th scope="col" className="py-2 text-right">You receive</th>
                <th scope="col" className="py-2 text-right">Cost</th>
              </tr>
            </thead>
            <tbody>
              {quotes.map((q, idx) => (
                <tr key={q.channel.id} className="border-t border-line">
                  <th scope="row" className="py-2 font-medium">{q.channel.name} {idx === 0 && <Badge tone="ok">Best</Badge>}</th>
                  {(["fixedFee", "percentFee", "fxMarkup"] as const).map((k) => (
                    <td key={k} className="py-2 pr-2">
                      <label className="sr-only" htmlFor={`${q.channel.id}-${k}`}>{q.channel.name} {k}</label>
                      <input
                        id={`${q.channel.id}-${k}`}
                        type="number"
                        step="any"
                        min="0"
                        className="w-20 rounded-md border border-line px-2 py-1"
                        value={k === "fixedFee" ? q.channel[k] : +(q.channel[k] * 100).toFixed(3)}
                        onChange={(e) => {
                          const v = Math.max(0, Number(e.target.value) || 0);
                          editChannel(q.channel.id, k, k === "fixedFee" ? v : v / 100);
                        }}
                      />
                    </td>
                  ))}
                  <td className="py-2 text-right font-medium tabular-nums">{formatINR(q.netInr)}</td>
                  <td className="py-2 text-right tabular-nums text-muted">{q.costPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted">Default fees are illustrative and change often. Edit them to match your own pricing. Bank SWIFT also deducts about ₹500 in INR charges.</p>
        </div>
      </Card>

      <Card title="Purpose code finder">
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="What service are you being paid for?" value={service} onChange={(v) => setService(v as ServiceType)} options={SERVICE_TYPES.map((s) => ({ value: s, label: SERVICE_LABELS[s] }))} />
          <div className="rounded-xl bg-paper p-4">
            <p className="text-3xl font-semibold">{purpose.code}</p>
            <p className="text-sm">{purpose.description}</p>
            <p className="mt-1 text-xs text-muted">Quote this on the inward remittance. Confirm with your bank before the first transfer.</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
