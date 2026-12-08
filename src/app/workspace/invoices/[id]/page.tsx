"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { invoiceTotals } from "@/lib/selectors";
import { suggestPurposeCode } from "@/lib/compliance/purposeCode";
import { isForeignClient } from "@/lib/compliance/gst";
import { formatDate, formatINR, formatMoney } from "@/lib/format";
import { Button, EmptyState, Loading } from "@/components/ui";

/** Printable invoice (use the browser's Print → Save as PDF). */
export default function InvoiceView() {
  const { id } = useParams<{ id: string }>();
  const { data } = useStore();
  if (!data) return <Loading />;
  const inv = data.invoices.find((i) => i.id === id);
  if (!inv) return <EmptyState title="Invoice not found" hint="It may have been deleted." />;
  const client = data.clients.find((c) => c.id === inv.clientId);
  const t = invoiceTotals(data, inv);
  const foreign = client ? isForeignClient(client) : false;
  const p = data.profile;

  return (
    <div>
      <div className="no-print mb-4 flex gap-2">
        <Link
          href="/workspace/invoices"
          className="rounded-lg border border-line bg-white px-3.5 py-2 text-sm"
        >
          ← Back
        </Link>
        <Button onClick={() => window.print()}>Print / Save PDF</Button>
      </div>
      <article
        className="rounded-2xl border border-line bg-white p-8 sm:p-12"
        aria-label={`Invoice ${inv.number}`}
      >
        <header className="flex flex-wrap justify-between gap-6">
          <div>
            <p className="font-display text-4xl">{foreign ? "Export Invoice" : "Tax Invoice"}</p>
            <p className="mt-1 text-sm text-muted">{inv.number}</p>
          </div>
          <div className="text-right text-sm">
            <p className="font-semibold">{p.name}</p>
            <p>{p.ownerName}</p>
            <p>{p.state}, India</p>
            {p.gstin && <p>GSTIN: {p.gstin}</p>}
            {p.email && <p>{p.email}</p>}
          </div>
        </header>
        <section className="mt-8 grid gap-6 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">Bill to</p>
            <p className="font-medium">{client?.company || client?.name}</p>
            <p>{client?.name}</p>
            <p>
              {client?.state ? `${client.state}, ` : ""}
              {client?.country}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">Dates</p>
            <p>Issued: {formatDate(inv.issueDate)}</p>
            <p>Due: {formatDate(inv.dueDate)}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">Place of supply</p>
            <p>{foreign ? `Outside India (${client?.country})` : client?.state || p.state}</p>
            {foreign && <p>Purpose code: {suggestPurposeCode(inv.serviceType).code}</p>}
          </div>
        </section>
        <table className="mt-8 w-full text-sm">
          <caption className="sr-only">Line items</caption>
          <thead className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="py-2">
                Description
              </th>
              <th scope="col" className="py-2 text-right">
                Qty
              </th>
              <th scope="col" className="py-2 text-right">
                Rate
              </th>
              <th scope="col" className="py-2 text-right">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {inv.lines.map((l, i) => (
              <tr key={i} className="border-b border-line/60">
                <td className="py-2">{l.description}</td>
                <td className="py-2 text-right tabular-nums">{l.quantity}</td>
                <td className="py-2 text-right tabular-nums">{formatMoney(l.rate, inv.currency)}</td>
                <td className="py-2 text-right tabular-nums">
                  {formatMoney(l.quantity * l.rate, inv.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="ml-auto mt-4 w-full max-w-xs space-y-1 text-sm">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd className="tabular-nums">{formatMoney(t.subtotal, inv.currency)}</dd>
          </div>
          {t.taxLines.map((x) => (
            <div key={x.label} className="flex justify-between">
              <dt>
                {x.label} @ {Math.round(x.rate * 100)}%
              </dt>
              <dd className="tabular-nums">{formatMoney(x.amount, inv.currency)}</dd>
            </div>
          ))}
          {t.treatment === "export-lut" && (
            <div className="flex justify-between">
              <dt>IGST @ 0% (LUT)</dt>
              <dd>{formatMoney(0, inv.currency)}</dd>
            </div>
          )}
          <div className="flex justify-between border-t border-line pt-1 text-base font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatMoney(t.total, inv.currency)}</dd>
          </div>
          {inv.currency !== "INR" && (
            <div className="flex justify-between text-xs text-muted">
              <dt>INR equivalent @ {inv.fxRateAtInvoice}</dt>
              <dd>{formatINR(t.totalInr)}</dd>
            </div>
          )}
        </dl>
        {t.declaration && <p className="mt-8 rounded-lg bg-paper p-3 text-sm">{t.declaration}</p>}
      </article>
    </div>
  );
}
