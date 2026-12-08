"use client";

import { useState } from "react";
import { Modal } from "../Modal";
import type { Invoice, PayoutChannelId, WorkspaceData } from "@/lib/types";
import { useStore } from "@/lib/store";
import { todayISO } from "@/lib/dates";
import { DEFAULT_CHANNELS } from "@/lib/compliance/payout";
import { isForeignClient } from "@/lib/compliance/gst";
import { realisation } from "@/lib/invoicing";
import { invoiceTotals } from "@/lib/selectors";
import { formatINR } from "@/lib/format";
import { Button, SelectField, TextField } from "../ui";

/** Record a payment: actual INR credited, payout channel and FIRA details. */
export function PaymentDialog({
  invoice,
  data,
  onClose,
}: {
  invoice: Invoice | null;
  data: WorkspaceData;
  onClose: () => void;
}) {
  return (
    <Modal open={invoice !== null} onClose={onClose} labelledBy="pay-title" width="560px">
      {invoice && <PaymentForm key={invoice.id} invoice={invoice} data={data} onClose={onClose} />}
    </Modal>
  );
}

function PaymentForm({
  invoice,
  data,
  onClose,
}: {
  invoice: Invoice;
  data: WorkspaceData;
  onClose: () => void;
}) {
  const { upsert } = useStore();
  const [paidOn, setPaidOn] = useState(invoice.paidOn || todayISO());
  const [received, setReceived] = useState(
    invoice.inrReceived !== undefined
      ? String(invoice.inrReceived)
      : String(invoiceTotals(data, invoice).totalInr),
  );
  const [channel, setChannel] = useState<PayoutChannelId>(invoice.payoutChannel ?? "wise");
  const [fira, setFira] = useState(invoice.firaNumber ?? "");
  const [firaDate, setFiraDate] = useState(invoice.firaDate ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const client = data.clients.find((c) => c.id === invoice.clientId);
  const foreign = client ? isForeignClient(client) : false;
  const booked = invoiceTotals(data, invoice).totalInr;
  const r = realisation(booked, received === "" ? undefined : Number(received));

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const result = upsert("invoices", {
      ...invoice,
      status: "paid",
      paidOn,
      inrReceived: received === "" ? Number.NaN : Number(received),
      payoutChannel: foreign ? channel : undefined,
      firaNumber: foreign ? fira.trim() || undefined : undefined,
      firaDate: foreign && firaDate ? firaDate : undefined,
    });
    if (result.ok) onClose();
    else setErrors(result.errors);
  };

  return (
    <form onSubmit={save} noValidate className="space-y-4 p-6">
      <h2 id="pay-title" className="font-display text-2xl">
        Record payment · {invoice.number}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Paid on"
          type="date"
          required
          value={paidOn}
          onChange={setPaidOn}
          error={errors.paidOn}
        />
        <TextField
          label="₹ credited to bank"
          type="number"
          step="any"
          required
          value={received}
          onChange={setReceived}
          error={errors.inrReceived}
          hint={`Booked at invoice rate: ${formatINR(booked)}`}
        />
        {foreign && (
          <>
            <SelectField
              label="Received via"
              value={channel}
              onChange={(v) => setChannel(v as PayoutChannelId)}
              options={DEFAULT_CHANNELS.map((c) => ({ value: c.id, label: c.name }))}
            />
            <TextField
              label="FIRA / e-FIRA number"
              value={fira}
              onChange={setFira}
              hint="Leave blank if not issued yet: we'll remind you"
            />
            <TextField label="FIRA date" type="date" value={firaDate} onChange={setFiraDate} />
          </>
        )}
      </div>
      {r && (
        <p
          className={`rounded-lg p-3 text-sm ${r.kind === "loss" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}
          role="status"
        >
          {r.kind === "none"
            ? "Received exactly the booked amount."
            : `Realisation ${r.kind}: ${formatINR(Math.abs(r.difference))} (${r.differencePct}%) vs the invoice-date rate. This covers FX movement and platform or bank charges, so book it as foreign exchange ${r.kind}.`}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">Mark as paid</Button>
      </div>
    </form>
  );
}
