"use client";

import { useState } from "react";
import { SERVICE_TYPES, type ServiceType } from "@/lib/types";
import { SERVICE_LABELS, suggestPurposeCode } from "@/lib/compliance/purposeCode";
import { Card, SelectField } from "../ui";

const SERVICE_OPTIONS = SERVICE_TYPES.map((s) => ({ value: s, label: SERVICE_LABELS[s] }));

/** Suggests the RBI purpose code to quote on an inward remittance. */
export function PurposeCodeFinder() {
  const [service, setService] = useState<ServiceType>("software-development");
  const purpose = suggestPurposeCode(service);
  return (
    <Card title="Purpose code finder">
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="What service are you being paid for?"
          value={service}
          onChange={(v) => setService(v as ServiceType)}
          options={SERVICE_OPTIONS}
        />
        <div className="rounded-xl bg-paper p-4" aria-live="polite">
          <p className="text-3xl font-semibold">{purpose.code}</p>
          <p className="text-sm">{purpose.description}</p>
          <p className="mt-1 text-xs text-muted">
            Quote this on the inward remittance. Confirm with your bank before the first transfer.
          </p>
        </div>
      </div>
    </Card>
  );
}
