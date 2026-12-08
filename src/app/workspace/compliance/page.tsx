"use client";

import { useMemo } from "react";
import { useWorkspace } from "@/lib/store";
import { todayISO } from "@/lib/dates";
import { complianceHealth } from "@/lib/compliance/health";
import { Loading, PageHeader } from "@/components/ui";
import { FiraTracker } from "@/components/compliance/FiraTracker";
import { HealthPanel } from "@/components/compliance/HealthPanel";
import { PayoutComparator } from "@/components/compliance/PayoutComparator";
import { PurposeCodeFinder } from "@/components/compliance/PurposeCodeFinder";

export default function CompliancePage() {
  const data = useWorkspace();
  const today = todayISO();
  const health = useMemo(() => (data ? complianceHealth(data, today) : null), [data, today]);
  if (!data || !health) return <Loading />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Export compliance"
        description="Everything an Indian exporter of services must track: LUT validity, FIRA for every foreign payment, the one-year payment rule, purpose codes and what each payout route really costs. General guidance only: confirm filings with your CA."
      />
      <HealthPanel health={health} profile={data.profile} today={today} />
      <FiraTracker data={data} today={today} />
      <PayoutComparator />
      <PurposeCodeFinder />
    </div>
  );
}
