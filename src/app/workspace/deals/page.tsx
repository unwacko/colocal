"use client";

import { EntityManager, clientOptions, enumOptions } from "@/components/EntityManager";
import { Badge } from "@/components/ui";
import { newId } from "@/lib/store";
import { CURRENCIES, DEAL_STAGES, type Deal } from "@/lib/types";
import { addDays, todayISO } from "@/lib/dates";
import { formatMoney, titleCase } from "@/lib/format";
import { clientName } from "@/lib/selectors";

/** Win probability per stage, used for the weighted pipeline value. */
const STAGE_PROBABILITY: Record<Deal["stage"], number> = {
  lead: 0.1,
  qualified: 0.25,
  proposal: 0.5,
  negotiation: 0.75,
  won: 1,
  lost: 0,
};

export default function DealsPage() {
  return (
    <EntityManager
      collection="deals"
      title="Deals"
      singular="Deal"
      description="Your sales pipeline by stage, with probability-weighted value per currency."
      newItem={(d) => ({
        id: newId("d"),
        title: "",
        clientId: d.clients[0]?.id ?? "",
        value: 0,
        currency: "USD",
        stage: "lead",
        expectedClose: addDays(todayISO(), 30),
      })}
      headerExtra={(d) => (
        <div className="mb-5 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {DEAL_STAGES.map((stage) => {
            const list = d.deals.filter((x) => x.stage === stage);
            return (
              <div key={stage} className="rounded-xl border border-line bg-white p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-muted">{titleCase(stage)}</p>
                <p className="mt-1 text-lg font-semibold">{list.length}</p>
                <p className="text-xs text-muted">{Math.round(STAGE_PROBABILITY[stage] * 100)}% win chance</p>
              </div>
            );
          })}
        </div>
      )}
      fields={[
        { name: "title", label: "Deal title", kind: "text", required: true, full: true },
        { name: "clientId", label: "Client", kind: "select", options: clientOptions, required: true },
        { name: "stage", label: "Stage", kind: "select", options: enumOptions(DEAL_STAGES, titleCase) },
        { name: "value", label: "Value", kind: "number", required: true },
        { name: "currency", label: "Currency", kind: "select", options: enumOptions(CURRENCIES) },
        { name: "expectedClose", label: "Expected close", kind: "date", required: true },
      ]}
      sort={(a, b) => DEAL_STAGES.indexOf(a.stage) - DEAL_STAGES.indexOf(b.stage)}
      columns={[
        {
          header: "Deal",
          value: (x) => x.title,
          render: (x, d) => (
            <div>
              <p className="font-medium">{x.title}</p>
              <p className="text-xs text-muted">{clientName(d, x.clientId)}</p>
            </div>
          ),
        },
        {
          header: "Stage",
          value: (x) => x.stage,
          render: (x) => (
            <Badge tone={x.stage === "won" ? "ok" : x.stage === "lost" ? "critical" : "neutral"}>
              {titleCase(x.stage)}
            </Badge>
          ),
        },
        {
          header: "Value",
          value: (x) => x.value,
          render: (x) => formatMoney(x.value, x.currency),
          align: "right",
        },
        {
          header: "Weighted",
          value: (x) => x.value * STAGE_PROBABILITY[x.stage],
          render: (x) => formatMoney(x.value * STAGE_PROBABILITY[x.stage], x.currency),
          align: "right",
        },
        { header: "Close", value: (x) => x.expectedClose },
      ]}
    />
  );
}
