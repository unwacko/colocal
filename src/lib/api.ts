import type { Client, Currency } from "./types";
import type { InvoiceDraft, WorkspaceSummary } from "./ai/fallback";
import { err, ok, type Result } from "./result";

/**
 * Typed client for CoLocal's own API routes. Components never call fetch
 * directly; they get a Result they can render without try/catch.
 */

export type Engine = "ai" | "rules";

export interface LiveRate {
  rate: number;
  date: string | null;
}

async function postJson<T>(url: string, body: unknown): Promise<Result<T>> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as T & { error?: string };
    return res.ok ? ok(json) : err(json.error ?? `Request failed (${res.status})`);
  } catch {
    return err("Network error: check your connection and try again.");
  }
}

/** INR per 1 unit of `currency` from ECB reference rates. */
export async function fetchLiveRate(currency: Currency): Promise<Result<LiveRate>> {
  if (currency === "INR") return ok({ rate: 1, date: null });
  try {
    const res = await fetch(`/api/fx?base=${encodeURIComponent(currency)}`);
    const json = (await res.json()) as { rate?: number; date?: string; error?: string };
    if (!res.ok || typeof json.rate !== "number") return err(json.error ?? "Live rate unavailable");
    return ok({ rate: json.rate, date: json.date ?? null });
  } catch {
    return err("Live rate unavailable: enter the rate manually.");
  }
}

type ClientRef = Pick<Client, "id" | "name" | "company" | "currency" | "country">;

export function requestInvoiceDraft(
  text: string,
  clients: ClientRef[],
): Promise<Result<{ engine: Engine; draft: InvoiceDraft }>> {
  const refs = clients.map(({ id, name, company, currency, country }) => ({
    id,
    name,
    company,
    currency,
    country,
  }));
  return postJson("/api/assistant", { mode: "invoice-draft", text, clients: refs });
}

export function askAssistant(
  question: string,
  summary: WorkspaceSummary,
): Promise<Result<{ engine: Engine; answer: string }>> {
  return postJson("/api/assistant", { mode: "ask", question, summary });
}
