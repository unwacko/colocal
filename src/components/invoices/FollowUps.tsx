"use client";

import { useMemo, useState } from "react";
import type { WorkspaceData } from "@/lib/types";
import { useStore } from "@/lib/store";
import { draftReminder, prioritiseFollowUps } from "@/lib/collections";
import { invoiceInr, invoiceTotals } from "@/lib/selectors";
import { formatINR, formatMoney } from "@/lib/format";
import { Badge, Button, Card, EmptyState } from "../ui";

/** Ranked list of who to chase, with a tone-appropriate reminder draft for each. */
export function FollowUps({ data, today }: { data: WorkspaceData; today: string }) {
  const { upsert } = useStore();
  const [openId, setOpenId] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const list = useMemo(
    () => prioritiseFollowUps(data.invoices, data.clients, (inv) => invoiceInr(data, inv), today),
    [data, today],
  );

  return (
    <Card title="Follow-ups: who to chase first">
      {list.length === 0 ? (
        <EmptyState title="Nothing to chase" hint="No invoices are due or overdue." />
      ) : (
        <ol className="space-y-3">
          {list.map((f, idx) => {
            const totals = invoiceTotals(data, f.invoice);
            const text = draftReminder(
              f,
              data.profile.ownerName,
              formatMoney(totals.total, f.invoice.currency),
            );
            const isOpen = openId === f.invoice.id;
            return (
              <li key={f.invoice.id} className="rounded-xl border border-line p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">
                      <span className="mr-2 text-muted">#{idx + 1}</span>
                      {f.client.company || f.client.name} · {f.invoice.number}
                    </p>
                    <p className="text-xs text-muted">
                      {f.reasons.join(" · ")} · {formatINR(f.amountInr)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={f.tone === "final" ? "critical" : f.tone === "firm" ? "warning" : "info"}>
                      {f.tone} reminder
                    </Badge>
                    <Button
                      variant="secondary"
                      aria-expanded={isOpen}
                      onClick={() => setOpenId(isOpen ? null : f.invoice.id)}
                    >
                      {isOpen ? "Hide draft" : "Draft"}
                    </Button>
                  </div>
                </div>
                {isOpen && (
                  <div className="mt-3">
                    <label htmlFor={`rem-${f.invoice.id}`} className="sr-only">
                      Reminder draft
                    </label>
                    <textarea
                      id={`rem-${f.invoice.id}`}
                      readOnly
                      rows={8}
                      value={text}
                      className="w-full rounded-lg border border-line bg-paper p-3 text-sm"
                    />
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        onClick={async () => {
                          await navigator.clipboard.writeText(text);
                          setCopied(f.invoice.id);
                        }}
                      >
                        {copied === f.invoice.id ? "Copied ✓" : "Copy"}
                      </Button>
                      <Button
                        onClick={() =>
                          upsert("invoices", { ...f.invoice, remindersSent: f.invoice.remindersSent + 1 })
                        }
                      >
                        Mark reminder sent ({f.invoice.remindersSent})
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
