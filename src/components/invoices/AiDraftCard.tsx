"use client";

import { useState } from "react";
import type { Client } from "@/lib/types";
import type { InvoiceDraft } from "@/lib/ai/fallback";
import { requestInvoiceDraft } from "@/lib/api";
import { AI_LIMITS } from "@/lib/config";
import { Button, Card, TextArea } from "../ui";

interface Props {
  clients: Client[];
  onDraft: (draft: InvoiceDraft) => void;
}

/** Paste a client email or brief and get a reviewable invoice draft. */
export function AiDraftCard({ clients, onDraft }: Props) {
  const [brief, setBrief] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const submit = async () => {
    setBusy(true);
    setNote("");
    const result = await requestInvoiceDraft(brief, clients);
    setBusy(false);
    if (!result.ok) {
      setNote(result.error);
      return;
    }
    const { engine, draft } = result.value;
    onDraft(draft);
    const by = engine === "ai" ? "Drafted by AI" : "Drafted by rule-based parser";
    setNote(`${by}. ${draft.notes} Review before saving.`);
  };

  return (
    <Card title="Draft an invoice from a client email or brief">
      <TextArea
        label="Paste the email, chat message or scope (contact details are removed before AI processing)"
        value={brief}
        onChange={(v) => setBrief(v.slice(0, AI_LIMITS.maxTextChars))}
        rows={3}
        placeholder="e.g. Hi Piyush, please bill Northwind for 32 hours at $45 for the payments sprint, Net 30. Thanks, Emily"
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button onClick={submit} disabled={busy || brief.trim().length < 10}>
          {busy ? "Drafting…" : "Draft with AI"}
        </Button>
        <p className="text-sm text-muted" role="status" aria-live="polite">
          {note}
        </p>
      </div>
    </Card>
  );
}
