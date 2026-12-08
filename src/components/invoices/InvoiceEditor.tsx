"use client";

import { useCallback, useState } from "react";
import { useLiveRate } from "@/hooks/useLiveRate";
import { Modal } from "../Modal";
import type { Invoice, InvoiceLine, WorkspaceData } from "@/lib/types";
import { CURRENCIES, SERVICE_TYPES } from "@/lib/types";
import { useStore } from "@/lib/store";
import { computeInvoiceTotals } from "@/lib/compliance/gst";
import { SERVICE_LABELS, suggestPurposeCode } from "@/lib/compliance/purposeCode";
import { formatINR, formatMoney } from "@/lib/format";
import { Badge, Button, SelectField, TextField } from "../ui";

const TREATMENT_LABEL = {
  "export-lut": "Export of services: zero-rated under LUT",
  "export-igst": "Export of services: IGST charged (no valid LUT)",
  "domestic-intra": "Domestic, same state: CGST + SGST",
  "domestic-inter": "Domestic, other state: IGST",
  unregistered: "Supplier not GST-registered: no GST",
} as const;

interface Props {
  invoice: Invoice | null;
  data: WorkspaceData;
  onClose: () => void;
}

/** Modal invoice editor with live GST treatment, INR value and purpose-code guidance. */
export function InvoiceEditor({ invoice, data, onClose }: Props) {
  return (
    <Modal open={invoice !== null} onClose={onClose} labelledBy="inv-editor-title" width="860px">
      {invoice && <InvoiceForm key={invoice.id} initial={invoice} data={data} onClose={onClose} />}
    </Modal>
  );
}

function InvoiceForm({
  initial,
  data,
  onClose,
}: {
  initial: Invoice;
  data: WorkspaceData;
  onClose: () => void;
}) {
  const { upsert } = useStore();
  const [draft, setDraft] = useState<Invoice>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const client = data.clients.find((c) => c.id === draft.clientId);
  const totals = computeInvoiceTotals(
    draft,
    data.profile,
    client ?? { country: "India", state: data.profile.state },
  );
  const purpose = suggestPurposeCode(draft.serviceType);
  const set = <K extends keyof Invoice>(key: K, value: Invoice[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const setLine = (i: number, patch: Partial<InvoiceLine>) =>
    setDraft((d) => ({ ...d, lines: d.lines.map((l, idx) => (idx === i ? { ...l, ...patch } : l)) }));

  const setRate = useCallback((rate: number) => setDraft((d) => ({ ...d, fxRateAtInvoice: rate })), []);
  const liveRate = useLiveRate(setRate);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const fx = draft.currency === "INR" ? 1 : draft.fxRateAtInvoice;
    const result = upsert("invoices", { ...draft, fxRateAtInvoice: fx });
    if (result.ok) onClose();
    else setErrors(result.errors);
  };

  return (
    <form onSubmit={save} noValidate className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="inv-editor-title" className="font-display text-2xl">
          Invoice {draft.number}
        </h2>
        <Badge tone={totals.treatment.startsWith("export") ? "info" : "neutral"}>
          {TREATMENT_LABEL[totals.treatment]}
        </Badge>
      </div>
      {Object.keys(errors).length > 0 && (
        <div role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          Please fix:{" "}
          {Object.entries(errors)
            .map(([k, v]) => `${k === "_form" ? "" : `${k}: `}${v}`)
            .join(" · ")}
        </div>
      )}
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <SelectField
          label="Client"
          required
          value={draft.clientId}
          onChange={(id) => {
            const c = data.clients.find((x) => x.id === id);
            setDraft((d) =>
              d
                ? {
                    ...d,
                    clientId: id,
                    currency: c?.currency ?? d.currency,
                    fxRateAtInvoice: c?.currency === "INR" ? 1 : d.fxRateAtInvoice,
                  }
                : d,
            );
          }}
          options={data.clients.map((c) => ({ value: c.id, label: `${c.company || c.name} (${c.country})` }))}
          error={errors.clientId}
        />
        <SelectField
          label="Project"
          value={draft.projectId ?? ""}
          onChange={(v) => set("projectId", v || undefined)}
          options={[
            { value: "", label: "None" },
            ...data.projects.map((p) => ({ value: p.id, label: p.name })),
          ]}
        />
        <SelectField
          label="Status"
          value={draft.status}
          onChange={(v) => set("status", v as Invoice["status"])}
          options={["draft", "sent", "paid", "void"].map((s) => ({
            value: s,
            label: s[0].toUpperCase() + s.slice(1),
          }))}
        />
        <TextField
          label="Issue date"
          type="date"
          required
          value={draft.issueDate}
          onChange={(v) => set("issueDate", v)}
          error={errors.issueDate}
        />
        <TextField
          label="Due date"
          type="date"
          required
          value={draft.dueDate}
          onChange={(v) => set("dueDate", v)}
          error={errors.dueDate}
        />
        <SelectField
          label="Service type"
          value={draft.serviceType}
          onChange={(v) => set("serviceType", v as Invoice["serviceType"])}
          options={SERVICE_TYPES.map((s) => ({ value: s, label: SERVICE_LABELS[s] }))}
        />
        <SelectField
          label="Currency"
          value={draft.currency}
          onChange={(v) => set("currency", v as Invoice["currency"])}
          options={CURRENCIES.map((c) => ({ value: c, label: c }))}
        />
        <div className="sm:col-span-2">
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <TextField
                label={`₹ per 1 ${draft.currency} on invoice date`}
                type="number"
                step="any"
                required
                value={
                  draft.currency === "INR"
                    ? 1
                    : Number.isFinite(draft.fxRateAtInvoice)
                      ? draft.fxRateAtInvoice
                      : ""
                }
                onChange={(v) => set("fxRateAtInvoice", v === "" ? Number.NaN : Number(v))}
                error={errors.fxRateAtInvoice}
                hint={liveRate.status || "Used to report the INR value for GST and your books"}
              />
            </div>
            <Button
              variant="secondary"
              onClick={() => liveRate.load(draft.currency)}
              disabled={draft.currency === "INR" || liveRate.loading}
            >
              Live rate
            </Button>
          </div>
        </div>
      </div>

      <fieldset className="mt-6">
        <legend className="text-sm font-semibold">Line items</legend>
        <div className="mt-2 space-y-2">
          {draft.lines.map((line, i) => (
            <div key={i} className="grid grid-cols-12 items-end gap-2">
              <div className="col-span-12 sm:col-span-6">
                <TextField
                  label={`Description ${i + 1}`}
                  value={line.description}
                  onChange={(v) => setLine(i, { description: v })}
                  error={errors[`lines.${i}.description`]}
                />
              </div>
              <div className="col-span-4 sm:col-span-2">
                <TextField
                  label="Qty"
                  type="number"
                  step="any"
                  value={line.quantity}
                  onChange={(v) => setLine(i, { quantity: Number(v) })}
                  error={errors[`lines.${i}.quantity`]}
                />
              </div>
              <div className="col-span-5 sm:col-span-3">
                <TextField
                  label="Rate"
                  type="number"
                  step="any"
                  value={line.rate}
                  onChange={(v) => setLine(i, { rate: Number(v) })}
                  error={errors[`lines.${i}.rate`]}
                />
              </div>
              <div className="col-span-3 sm:col-span-1">
                <Button
                  variant="ghost"
                  className="text-red-700"
                  aria-label={`Remove line ${i + 1}`}
                  disabled={draft.lines.length === 1}
                  onClick={() =>
                    set(
                      "lines",
                      draft.lines.filter((_, idx) => idx !== i),
                    )
                  }
                >
                  ✕
                </Button>
              </div>
            </div>
          ))}
        </div>
        <Button
          variant="secondary"
          className="mt-2"
          onClick={() => set("lines", [...draft.lines, { description: "", quantity: 1, rate: 0 }])}
        >
          Add line
        </Button>
      </fieldset>

      <div className="mt-6 grid gap-4 rounded-xl bg-paper p-4 sm:grid-cols-2">
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd className="tabular-nums">{formatMoney(totals.subtotal, draft.currency)}</dd>
          </div>
          {totals.taxLines.map((t) => (
            <div key={t.label} className="flex justify-between">
              <dt>
                {t.label} ({Math.round(t.rate * 100)}%)
              </dt>
              <dd className="tabular-nums">{formatMoney(t.amount, draft.currency)}</dd>
            </div>
          ))}
          <div className="flex justify-between border-t border-line pt-1 font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatMoney(totals.total, draft.currency)}</dd>
          </div>
          <div className="flex justify-between text-muted">
            <dt>INR value</dt>
            <dd className="tabular-nums">{formatINR(totals.totalInr)}</dd>
          </div>
        </dl>
        <div className="space-y-2 text-sm">
          {client && client.country.toLowerCase() !== "india" && (
            <p>
              <strong>Purpose code:</strong> {purpose.code}: {purpose.description}.{" "}
              <span className="text-muted">Quote it to your bank or payout platform.</span>
            </p>
          )}
          {totals.declaration && <p className="text-muted">“{totals.declaration}”</p>}
          {totals.warnings.map((w) => (
            <p key={w} className="text-amber-900">
              ⚠ {w}
            </p>
          ))}
        </div>
      </div>

      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">Save invoice</Button>
      </div>
    </form>
  );
}
