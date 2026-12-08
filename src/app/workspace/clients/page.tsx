"use client";

import { EntityManager, enumOptions } from "@/components/EntityManager";
import { Badge } from "@/components/ui";
import { newId } from "@/lib/store";
import { CURRENCIES } from "@/lib/types";
import { todayISO } from "@/lib/dates";
import { isForeignClient } from "@/lib/compliance/gst";

export default function ClientsPage() {
  return (
    <EntityManager
      collection="clients"
      title="Clients"
      singular="Client"
      description="Every client relationship in one place. Foreign clients are automatically treated as exports of services on invoices."
      newItem={() => ({
        id: newId("c"),
        name: "",
        company: "",
        email: "",
        country: "United States",
        state: "",
        currency: "USD",
        createdAt: todayISO(),
      })}
      fields={[
        { name: "name", label: "Contact name", kind: "text", required: true },
        { name: "company", label: "Company", kind: "text" },
        { name: "email", label: "Email", kind: "email" },
        {
          name: "country",
          label: "Country",
          kind: "text",
          required: true,
          hint: 'Use "India" for domestic clients',
        },
        { name: "state", label: "State (India only)", kind: "text", hint: "Decides CGST+SGST vs IGST" },
        { name: "currency", label: "Billing currency", kind: "select", options: enumOptions(CURRENCIES) },
      ]}
      columns={[
        {
          header: "Client",
          value: (c) => c.company || c.name,
          render: (c) => (
            <div>
              <p className="font-medium">{c.company || c.name}</p>
              <p className="text-xs text-muted">
                {c.name}
                {c.email ? ` · ${c.email}` : ""}
              </p>
            </div>
          ),
        },
        { header: "Country", value: (c) => c.country },
        {
          header: "Type",
          value: (c) => (isForeignClient(c) ? "Export" : "Domestic"),
          render: (c) => (isForeignClient(c) ? <Badge tone="info">Export</Badge> : <Badge>Domestic</Badge>),
        },
        { header: "Currency", value: (c) => c.currency },
        {
          header: "Open deals",
          value: (c, d) =>
            d.deals.filter((x) => x.clientId === c.id && x.stage !== "won" && x.stage !== "lost").length,
          align: "right",
        },
      ]}
    />
  );
}
