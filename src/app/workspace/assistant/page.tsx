"use client";

import { useMemo, useState } from "react";
import { useWorkspace } from "@/lib/store";
import { todayISO } from "@/lib/dates";
import { buildInsights } from "@/lib/summary";
import { Badge, Button, Card, Loading, PageHeader, TextField } from "@/components/ui";

const SUGGESTIONS = [
  "Which invoices should I chase first?",
  "Am I missing any FIRAs?",
  "Is my LUT still valid, and what happens if it lapses?",
  "Will I run short of cash in the next two months?",
  "Summarise my business this month",
];

interface Turn { q: string; a: string; engine: string }

export default function AssistantPage() {
  const data = useWorkspace();
  const today = todayISO();
  const summary = useMemo(() => (data ? buildInsights(data, today).summary : null), [data, today]);
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!data || !summary) return <Loading />;

  const ask = async (q: string) => {
    if (q.trim().length < 3 || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "ask", question: q, summary }),
      });
      const json = (await res.json()) as { answer?: string; engine?: string; error?: string };
      if (!res.ok || !json.answer) throw new Error(json.error ?? "No answer");
      setTurns((t) => [...t, { q, a: json.answer as string, engine: json.engine ?? "rules" }]);
      setQuestion("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="AI Assistant" description="Ask about your money, clients and export compliance. Only aggregated numbers are sent, never client names, emails or bank details." />
      <Card>
        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (<Button key={s} variant="secondary" onClick={() => ask(s)} disabled={busy}>{s}</Button>))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); ask(question); }} className="mt-4 flex items-end gap-2">
          <div className="flex-1"><TextField label="Your question" value={question} onChange={setQuestion} placeholder="e.g. How much do I lose to payout fees?" error={error} /></div>
          <Button type="submit" disabled={busy || question.trim().length < 3}>{busy ? "Thinking…" : "Ask"}</Button>
        </form>
      </Card>
      <div className="space-y-4" aria-live="polite">
        {[...turns].reverse().map((t, i) => (
          <Card key={turns.length - i}>
            <p className="text-sm font-medium">{t.q}</p>
            <p className="mt-2 whitespace-pre-wrap text-sm">{t.a}</p>
            <div className="mt-3"><Badge tone={t.engine === "ai" ? "info" : "neutral"}>{t.engine === "ai" ? "Answered by AI" : "Answered by built-in rules"}</Badge></div>
          </Card>
        ))}
      </div>
      <p className="text-xs text-muted">General information, not tax or legal advice. Confirm filings with a chartered accountant.</p>
    </div>
  );
}
