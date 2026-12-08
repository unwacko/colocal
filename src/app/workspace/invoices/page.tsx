"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Invoice } from "@/lib/types";
import { newId, useStore } from "@/lib/store";
import { addDays, todayISO } from "@/lib/dates";
import { nextInvoiceNumber } from "@/lib/invoicing";
import { firaStatus } from "@/lib/compliance/fira";
import { clientName, invoiceInr, invoiceTotals } from "@/lib/selectors";
import { formatINR, formatMoney, formatDate } from "@/lib/format";
import { Badge, Button, Card, EmptyState, Loading, PageHeader, TextArea } from "@/components/ui";
import { InvoiceEditor } from "@/components/invoices/InvoiceEditor";
import { PaymentDialog } from "@/components/invoices/PaymentDialog";
import { FollowUps } from "@/components/invoices/FollowUps";
import type { InvoiceDraft } from "@/lib/ai/fallback";

const STATUS_TONE = { draft: "neutral", sent: "info", paid: "ok", void: "neutral" } as const;

export default function InvoicesPage() {
  const { data, remove } = useStore();
  const today = todayISO();
  const [editing, setEditing] = useState<Invoice | null>(null);
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [filter, setFilter] = useState<"all" | Invoice["status"]>("all");
  const [brief, setBrief] = useState("");
  const [aiState, setAiState] = useState<{ busy: boolean; note: string }>({ busy: false, note: "" });

  const rows = useMemo(
    () => (data ? [...data.invoices].filter((i) => filter === "all" || i.status === filter).sort((a, b) => b.issueDate.localeCompare(a.issueDate)) : []),
    [data, filter],
  );
  if (!data) return <Loading />;

  const blank = (patch: Partial<Invoice> = {}): Invoice => {
    const client = data.clients.find((c) => c.id === patch.clientId) ?? data.clients[0];
    return {
      id: newId("i"),
      number: nextInvoiceNumber(data.invoices, today),
      clientId: client?.id ?? "",
      issueDate: today,
      dueDate: addDays(today, 15),
      currency: client?.currency ?? "USD",
      lines: [{ description: "", quantity: 1, rate: 0 }],
      serviceType: data.profile.defaultServiceType,
      fxRateAtInvoice: client?.currency === "INR" ? 1 : Number.NaN,
      status: "draft",
      remindersSent: 0,
      ...patch,
    };
  };

  const draftFromBrief = async () => {
    setAiState({ busy: true, note: "" });
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "invoice-draft",
          text: brief,
          clients: data.clients.map(({ id, name, company, currency, country }) => ({ id, name, company, currency, country })),
        }),
      });
      const json = (await res.json()) as { engine?: string; draft?: InvoiceDraft; error?: string };
      if (!res.ok || !json.draft) throw new Error(json.error ?? "Could not draft the invoice");
      const d = json.draft;
      setEditing(
        blank({
          clientId: d.clientId ?? data.clients[0]?.id ?? "",
          currency: d.currency,
          serviceType: d.serviceType,
          dueDate: addDays(today, d.dueInDays),
          lines: d.lines.length ? d.lines : [{ description: "", quantity: 1, rate: 0 }],
          fxRateAtInvoice: d.currency === "INR" ? 1 : Number.NaN,
        }),
      );
      setAiState({ busy: false, note: `${json.engine === "ai" ? "Drafted by AI" : "Drafted by rule-based parser"}. ${d.notes} Review before saving.` });
    } catch (e) {
      setAiState({ busy: false, note: e instanceof Error ? e.message : "Something went wrong" });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invoices"
        description="Export-ready invoices: zero-rated under your LUT for foreign clients, CGST/SGST or IGST for domestic ones, with INR value, payout and FIRA tracking."
        actions={<Button onClick={() => setEditing(blank())} disabled={data.clients.length === 0}>New invoice</Button>}
      />

      <Card title="Draft an invoice from a client email or brief">
        <TextArea
          label="Paste the email, chat message or scope (contact details are removed before AI processing)"
          value={brief}
          onChange={setBrief}
          rows={3}
          placeholder="e.g. Hi Piyush, please bill Northwind for 32 hours at $45 for the payments sprint, Net 30. Thanks, Emily"
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button onClick={draftFromBrief} disabled={aiState.busy || brief.trim().length < 10}>{aiState.busy ? "Drafting…" : "Draft with AI"}</Button>
          <p className="text-sm text-muted" role="status" aria-live="polite">{aiState.note}</p>
        </div>
      </Card>

      <FollowUps data={data} today={today} />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {(["all", "draft", "sent", "paid", "void"] as const).map((s) => (
          <Button key={s} variant={filter === s ? "primary" : "secondary"} aria-pressed={filter === s} onClick={() => setFilter(s)}>
            {s[0].toUpperCase() + s.slice(1)}
          </Button>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No invoices here" hint="Create one, or draft it from a client email above." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Invoices</caption>
            <thead className="border-b border-line bg-paper/60 text-xs uppercase tracking-wide text-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Invoice</th>
                <th scope="col" className="px-4 py-3">Dates</th>
                <th scope="col" className="px-4 py-3 text-right">Amount</th>
                <th scope="col" className="px-4 py-3 text-right">INR</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">FIRA</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((inv) => {
                const totals = invoiceTotals(data, inv);
                const client = data.clients.find((c) => c.id === inv.clientId);
                const fira = client ? firaStatus(inv, client, today) : null;
                return (
                  <tr key={inv.id} className="border-b border-line/70 last:border-0">
                    <td className="px-4 py-3">
                      <p className="font-medium">{inv.number}</p>
                      <p className="text-xs text-muted">{clientName(data, inv.clientId)}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p>Issued {formatDate(inv.issueDate)}</p>
                      <p className="text-muted">Due {formatDate(inv.dueDate)}</p>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatMoney(totals.total, inv.currency)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatINR(invoiceInr(data, inv))}</td>
                    <td className="px-4 py-3"><Badge tone={STATUS_TONE[inv.status]}>{inv.status}</Badge></td>
                    <td className="px-4 py-3">
                      {fira && fira.state !== "not-applicable" ? (
                        <Badge tone={fira.severity}>{fira.state === "complete" ? "On file" : fira.state === "missing" ? "Missing" : fira.state === "awaiting-payment" ? "Awaiting" : "Check"}</Badge>
                      ) : (
                        <span className="text-xs text-muted">n/a</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        <Link href={`/workspace/invoices/${inv.id}`} className="rounded-lg px-3 py-2 text-sm hover:bg-paper">View</Link>
                        {inv.status !== "paid" && inv.status !== "void" && <Button variant="secondary" onClick={() => setPaying(inv)}>Record payment</Button>}
                        {inv.status === "paid" && client && client.country.toLowerCase() !== "india" && !inv.firaNumber && (
                          <Button variant="secondary" onClick={() => setPaying(inv)}>Add FIRA</Button>
                        )}
                        <Button variant="ghost" onClick={() => setEditing(inv)} aria-label={`Edit ${inv.number}`}>Edit</Button>
                        <Button
                          variant="ghost"
                          className="text-red-700"
                          aria-label={`Delete ${inv.number}`}
                          onClick={() => window.confirm(`Delete ${inv.number}? GST rules expect you to void, not delete, issued invoices.`) && remove("invoices", inv.id)}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <InvoiceEditor invoice={editing} data={data} onClose={() => setEditing(null)} />
      <PaymentDialog invoice={paying} data={data} onClose={() => setPaying(null)} />
    </div>
  );
}
