"use client";

import Link from "next/link";
import type { Invoice, WorkspaceData } from "@/lib/types";
import { firaStatus, type FiraStatus } from "@/lib/compliance/fira";
import { isForeignClient } from "@/lib/compliance/gst";
import { clientName, invoiceInr, invoiceTotals } from "@/lib/selectors";
import { formatDate, formatINR, formatMoney } from "@/lib/format";
import { Badge, Button } from "../ui";

const STATUS_TONE = { draft: "neutral", sent: "info", paid: "ok", void: "neutral" } as const;

const FIRA_LABEL: Partial<Record<FiraStatus["state"], string>> = {
  complete: "On file",
  missing: "Missing",
  "awaiting-payment": "Awaiting",
};

interface Props {
  data: WorkspaceData;
  rows: Invoice[];
  today: string;
  onEdit: (invoice: Invoice) => void;
  onPay: (invoice: Invoice) => void;
  onDelete: (invoice: Invoice) => void;
}

/** Invoice list with INR value, payment status and FIRA status per row. */
export function InvoiceTable({ data, rows, today, onEdit, onPay, onDelete }: Props) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Invoices</caption>
        <thead className="border-b border-line bg-paper/60 text-xs uppercase tracking-wide text-muted">
          <tr>
            <th scope="col" className="px-4 py-3">
              Invoice
            </th>
            <th scope="col" className="px-4 py-3">
              Dates
            </th>
            <th scope="col" className="px-4 py-3 text-right">
              Amount
            </th>
            <th scope="col" className="px-4 py-3 text-right">
              INR
            </th>
            <th scope="col" className="px-4 py-3">
              Status
            </th>
            <th scope="col" className="px-4 py-3">
              FIRA
            </th>
            <th scope="col" className="px-4 py-3 text-right">
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((inv) => (
            <InvoiceRow
              key={inv.id}
              data={data}
              inv={inv}
              today={today}
              onEdit={onEdit}
              onPay={onPay}
              onDelete={onDelete}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function InvoiceRow({ data, inv, today, onEdit, onPay, onDelete }: Omit<Props, "rows"> & { inv: Invoice }) {
  const totals = invoiceTotals(data, inv);
  const client = data.clients.find((c) => c.id === inv.clientId);
  const fira = client ? firaStatus(inv, client, today) : null;
  const open = inv.status === "draft" || inv.status === "sent";
  const needsFira = inv.status === "paid" && !!client && isForeignClient(client) && !inv.firaNumber;

  return (
    <tr className="border-b border-line/70 last:border-0">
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
      <td className="px-4 py-3">
        <Badge tone={STATUS_TONE[inv.status]}>{inv.status}</Badge>
      </td>
      <td className="px-4 py-3">
        {fira && fira.state !== "not-applicable" ? (
          <Badge tone={fira.severity}>{FIRA_LABEL[fira.state] ?? "Check"}</Badge>
        ) : (
          <span className="text-xs text-muted">n/a</span>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right">
        <div className="flex justify-end gap-1">
          <Link
            href={`/workspace/invoices/${inv.id}`}
            className="rounded-lg px-3 py-2 text-sm hover:bg-paper"
          >
            View<span className="sr-only"> {inv.number}</span>
          </Link>
          {open && (
            <Button variant="secondary" onClick={() => onPay(inv)}>
              Record payment<span className="sr-only"> for {inv.number}</span>
            </Button>
          )}
          {needsFira && (
            <Button variant="secondary" onClick={() => onPay(inv)}>
              Add FIRA<span className="sr-only"> for {inv.number}</span>
            </Button>
          )}
          <Button variant="ghost" onClick={() => onEdit(inv)} aria-label={`Edit ${inv.number}`}>
            Edit
          </Button>
          <Button
            variant="ghost"
            className="text-red-700"
            aria-label={`Delete ${inv.number}`}
            onClick={() => onDelete(inv)}
          >
            Delete
          </Button>
        </div>
      </td>
    </tr>
  );
}
