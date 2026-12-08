import type { Client, Invoice } from "./types";
import { daysBetween } from "./dates";
import { round2 } from "./compliance/gst";

export type ReminderTone = "gentle" | "firm" | "final";

export interface FollowUp {
  invoice: Invoice;
  client: Client;
  amountInr: number;
  daysOverdue: number;
  avgDelayDays: number;
  score: number;
  tone: ReminderTone;
  reasons: string[];
}

/** Average days late this client paid previous invoices (0 when no history). */
export function clientAverageDelay(clientId: string, invoices: Invoice[]): number {
  const paid = invoices.filter((i) => i.clientId === clientId && i.status === "paid" && i.paidOn);
  if (paid.length === 0) return 0;
  const total = paid.reduce((s, i) => s + Math.max(0, daysBetween(i.dueDate, i.paidOn as string)), 0);
  return round2(total / paid.length);
}

export function reminderTone(daysOverdue: number, remindersSent: number): ReminderTone {
  if (daysOverdue > 30 || remindersSent >= 2) return "final";
  if (daysOverdue > 7 || remindersSent >= 1) return "firm";
  return "gentle";
}

/**
 * Ranks unpaid invoices by who to chase first. Score blends amount at stake
 * (log-scaled so one large invoice doesn't hide everything), how late it is,
 * and the client's track record.
 */
export function prioritiseFollowUps(
  invoices: Invoice[],
  clients: Client[],
  amountInr: (inv: Invoice) => number,
  today: string,
): FollowUp[] {
  const byId = new Map(clients.map((c) => [c.id, c]));
  const out: FollowUp[] = [];
  for (const invoice of invoices) {
    if (invoice.status !== "sent") continue;
    const client = byId.get(invoice.clientId);
    if (!client) continue;
    const daysOverdue = daysBetween(invoice.dueDate, today);
    if (daysOverdue < -3) continue; // not due yet; start nudging 3 days before
    const inr = amountInr(invoice);
    const avgDelayDays = clientAverageDelay(client.id, invoices);
    const reasons: string[] = [];
    const amountScore = Math.min(40, Math.log10(Math.max(inr, 1)) * 7);
    const lateScore = Math.min(40, Math.max(0, daysOverdue) * 1.2);
    const historyScore = Math.min(20, avgDelayDays * 0.8);
    if (daysOverdue > 0) reasons.push(`${daysOverdue} days overdue`);
    else reasons.push(daysOverdue === 0 ? "due today" : `due in ${-daysOverdue} days`);
    if (inr >= 100_000) reasons.push("large amount");
    if (avgDelayDays > 10) reasons.push(`usually pays ${Math.round(avgDelayDays)} days late`);
    out.push({
      invoice,
      client,
      amountInr: inr,
      daysOverdue,
      avgDelayDays,
      score: round2(amountScore + lateScore + historyScore),
      tone: reminderTone(daysOverdue, invoice.remindersSent),
      reasons,
    });
  }
  return out.sort((a, b) => b.score - a.score);
}

export function draftReminder(f: FollowUp, senderName: string, amountLabel: string): string {
  const name = f.client.name.split(" ")[0] || f.client.name;
  const when =
    f.daysOverdue > 0
      ? `was due on ${f.invoice.dueDate} (${f.daysOverdue} days ago)`
      : `is due on ${f.invoice.dueDate}`;
  const body: Record<ReminderTone, string> = {
    gentle: `Hi ${name},\n\nA quick, friendly reminder that invoice ${f.invoice.number} for ${amountLabel} ${when}. Let me know if you need anything from my side to process it.\n\nThanks so much,\n${senderName}`,
    firm: `Hi ${name},\n\nFollowing up on invoice ${f.invoice.number} for ${amountLabel}, which ${when}. Could you confirm when the payment will be released? I've attached the invoice again for convenience.\n\nBest regards,\n${senderName}`,
    final: `Hi ${name},\n\nInvoice ${f.invoice.number} for ${amountLabel} ${when} and remains unpaid despite earlier reminders. Please arrange payment within 7 days. Otherwise I'll need to pause ongoing work until the account is settled.\n\nRegards,\n${senderName}`,
  };
  return body[f.tone];
}
