"use client";

import { useMemo, useState } from "react";
import type { Invoice } from "@/lib/types";
import { newId, useStore } from "@/lib/store";
import { addDays, todayISO } from "@/lib/dates";
import { blankInvoice } from "@/lib/invoicing";
import type { InvoiceDraft } from "@/lib/ai/fallback";
import { Button, EmptyState, Loading, PageHeader } from "@/components/ui";
import { AiDraftCard } from "@/components/invoices/AiDraftCard";
import { FollowUps } from "@/components/invoices/FollowUps";
import { InvoiceEditor } from "@/components/invoices/InvoiceEditor";
import { InvoiceTable } from "@/components/invoices/InvoiceTable";
import { PaymentDialog } from "@/components/invoices/PaymentDialog";

type StatusFilter = "all" | Invoice["status"];
const FILTERS: StatusFilter[] = ["all", "draft", "sent", "paid", "void"];

export default function InvoicesPage() {
  const { data, remove } = useStore();
  const today = todayISO();
  const [editing, setEditing] = useState<Invoice | null>(null);
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [filter, setFilter] = useState<StatusFilter>("all");

  const rows = useMemo(
    () =>
      (data?.invoices ?? [])
        .filter((i) => filter === "all" || i.status === filter)
        .sort((a, b) => b.issueDate.localeCompare(a.issueDate)),
    [data, filter],
  );
  if (!data) return <Loading />;

  const newInvoice = (patch?: Partial<Invoice>) => blankInvoice(data, today, newId("i"), patch);

  const openDraft = (d: InvoiceDraft) =>
    setEditing(
      newInvoice({
        clientId: d.clientId ?? data.clients[0]?.id ?? "",
        currency: d.currency,
        serviceType: d.serviceType,
        dueDate: addDays(today, d.dueInDays),
        lines: d.lines.length ? d.lines : [{ description: "", quantity: 1, rate: 0 }],
        fxRateAtInvoice: d.currency === "INR" ? 1 : Number.NaN,
      }),
    );

  const confirmDelete = (inv: Invoice) => {
    const message = `Delete ${inv.number}? GST rules expect you to void, not delete, issued invoices.`;
    if (window.confirm(message)) remove("invoices", inv.id);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invoices"
        description="Export-ready invoices: zero-rated under your LUT for foreign clients, CGST/SGST or IGST for domestic ones, with INR value, payout and FIRA tracking."
        actions={
          <Button onClick={() => setEditing(newInvoice())} disabled={data.clients.length === 0}>
            New invoice
          </Button>
        }
      />
      <AiDraftCard clients={data.clients} onDraft={openDraft} />
      <FollowUps data={data} today={today} />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {FILTERS.map((s) => (
          <Button
            key={s}
            variant={filter === s ? "primary" : "secondary"}
            aria-pressed={filter === s}
            onClick={() => setFilter(s)}
          >
            {s[0].toUpperCase() + s.slice(1)}
          </Button>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No invoices here" hint="Create one, or draft it from a client email above." />
      ) : (
        <InvoiceTable
          data={data}
          rows={rows}
          today={today}
          onEdit={setEditing}
          onPay={setPaying}
          onDelete={confirmDelete}
        />
      )}

      <InvoiceEditor invoice={editing} data={data} onClose={() => setEditing(null)} />
      <PaymentDialog invoice={paying} data={data} onClose={() => setPaying(null)} />
    </div>
  );
}
