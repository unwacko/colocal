import Link from "next/link";
import type { BusinessProfile } from "@/lib/types";
import type { HealthReport } from "@/lib/compliance/health";
import { daysBetween } from "@/lib/dates";
import { Badge, Card, EmptyState } from "../ui";

/** Compliance score with LUT status and every deduction listed. */
export function HealthPanel({
  health,
  profile,
  today,
}: {
  health: HealthReport;
  profile: BusinessProfile;
  today: string;
}) {
  const lutLeft = profile.lutValidUntil ? daysBetween(today, profile.lutValidUntil) : null;
  const lutText =
    lutLeft === null
      ? "no expiry set"
      : lutLeft < 0
        ? `expired ${-lutLeft} days ago`
        : `valid for ${lutLeft} more days`;

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card title="Compliance health">
        <p className="text-5xl font-semibold tabular-nums">
          {health.score}
          <span className="text-xl text-muted">/100</span>
        </p>
        <p className="mt-1 text-sm text-muted">
          Grade {health.grade}. Each deduction below maps to one rule.
        </p>
        <div className="mt-4 rounded-xl bg-paper p-3 text-sm">
          <p className="font-medium">Letter of Undertaking (LUT)</p>
          {profile.lutNumber ? (
            <p className={lutLeft !== null && lutLeft < 30 ? "text-amber-900" : ""}>
              ARN {profile.lutNumber} · {lutText}
            </p>
          ) : (
            <p className="text-red-800">
              Not on file.{" "}
              <Link className="underline" href="/workspace/settings">
                Add it in Settings
              </Link>
            </p>
          )}
        </div>
      </Card>
      <Card title="Issues to fix" className="lg:col-span-2">
        {health.issues.length === 0 ? (
          <EmptyState title="No issues" hint="Your export paperwork is in order." />
        ) : (
          <ul className="space-y-2">
            {health.issues.map((i) => (
              <li
                key={i.id}
                className="flex items-start justify-between gap-3 rounded-lg border border-line p-3 text-sm"
              >
                <div>
                  <p className="font-medium">{i.title}</p>
                  <p className="text-muted">{i.detail}</p>
                </div>
                <Badge tone={i.severity}>
                  <span className="sr-only">Penalty </span>−{i.penalty}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
