"use client";

import { EntityManager, clientOptions, enumOptions } from "@/components/EntityManager";
import { Badge } from "@/components/ui";
import { newId } from "@/lib/store";
import { CURRENCIES, DOC_STATUSES } from "@/lib/types";
import { addDays, daysBetween, todayISO } from "@/lib/dates";
import { formatMoney, titleCase } from "@/lib/format";
import { clientName } from "@/lib/selectors";

export default function ProposalsPage() {
  const today = todayISO();
  return (
    <EntityManager
      collection="proposals"
      title="Proposals"
      singular="Proposal"
      description="Track proposals from draft to accepted. Expiring proposals show up in Automations so you follow up in time."
      newItem={(d) => ({
        id: newId("p"),
        title: "",
        clientId: d.clients[0]?.id ?? "",
        amount: 0,
        currency: "USD",
        status: "draft",
        validUntil: addDays(today, 14),
        scope: "",
      })}
      fields={[
        { name: "title", label: "Title", kind: "text", required: true, full: true },
        { name: "clientId", label: "Client", kind: "select", options: clientOptions, required: true },
        { name: "status", label: "Status", kind: "select", options: enumOptions(DOC_STATUSES, titleCase) },
        { name: "amount", label: "Amount", kind: "number", required: true },
        { name: "currency", label: "Currency", kind: "select", options: enumOptions(CURRENCIES) },
        { name: "validUntil", label: "Valid until", kind: "date", required: true },
        { name: "scope", label: "Scope of work", kind: "textarea" },
      ]}
      columns={[
        {
          header: "Proposal",
          value: (p) => p.title,
          render: (p, d) => (
            <div>
              <p className="font-medium">{p.title}</p>
              <p className="text-xs text-muted">{clientName(d, p.clientId)}</p>
            </div>
          ),
        },
        {
          header: "Amount",
          value: (p) => p.amount,
          render: (p) => formatMoney(p.amount, p.currency),
          align: "right",
        },
        {
          header: "Status",
          value: (p) => p.status,
          render: (p) => (
            <Badge
              tone={
                p.status === "accepted"
                  ? "ok"
                  : p.status === "declined"
                    ? "critical"
                    : p.status === "sent"
                      ? "info"
                      : "neutral"
              }
            >
              {titleCase(p.status)}
            </Badge>
          ),
        },
        {
          header: "Validity",
          value: (p) => p.validUntil,
          render: (p) => {
            const left = daysBetween(today, p.validUntil);
            return left < 0 ? (
              <Badge tone="critical">Expired</Badge>
            ) : left <= 7 && p.status === "sent" ? (
              <Badge tone="warning">{left} days left</Badge>
            ) : (
              p.validUntil
            );
          },
        },
      ]}
    />
  );
}
