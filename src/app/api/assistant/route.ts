import { NextResponse } from "next/server";
import { z } from "zod";
import Anthropic from "@anthropic-ai/sdk";
import { CURRENCIES } from "@/lib/types";
import { redactSensitive } from "@/lib/redact";
import { clientKey, rateLimit } from "@/lib/server/rateLimit";
import { aiEnabled, answerWithAI, draftInvoiceWithAI } from "@/lib/ai/llm";
import { ruleBasedAnswer, ruleBasedInvoiceDraft } from "@/lib/ai/fallback";

const MAX_TEXT = 4000;

const clientRef = z.object({
  id: z.string().max(64),
  name: z.string().max(120),
  company: z.string().max(120),
  currency: z.enum(CURRENCIES),
  country: z.string().max(60),
});

const summarySchema = z.object({
  business: z.string().max(120),
  currencyNote: z.string().max(200),
  receivablesInr: z.number().finite(),
  overdueCount: z.number().int().min(0),
  overdueInr: z.number().finite(),
  firaMissing: z.array(z.string().max(20)).max(50),
  lutDaysLeft: z.number().int().nullable(),
  complianceScore: z.number().min(0).max(100),
  topIssues: z.array(z.string().max(200)).max(5),
  cashLowestInr: z.number().finite(),
  cashLowestDate: z.string().max(10),
  monthRevenueInr: z.number().finite(),
  monthExpensesInr: z.number().finite(),
  openTasks: z.number().int().min(0),
  pipeline: z.string().max(300),
});

const bodySchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("invoice-draft"), text: z.string().trim().min(10).max(MAX_TEXT), clients: z.array(clientRef).max(200) }),
  z.object({ mode: z.literal("ask"), question: z.string().trim().min(3).max(500), summary: summarySchema }),
]);

/**
 * POST /api/assistant
 * Rate-limited, schema-validated, PII-redacted gateway to the AI model. Falls back to
 * deterministic logic when no key is configured, on API errors, or on refusals,
 * and always reports which engine produced the result.
 */
export async function POST(request: Request) {
  const limit = rateLimit(`ai:${clientKey(request.headers)}`, 10);
  if (!limit.ok) {
    return NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429, headers: { "Retry-After": String(limit.retryAfter) } });
  }
  if (Number(request.headers.get("content-length") ?? 0) > 64_000) {
    return NextResponse.json({ error: "Request too large" }, { status: 413 });
  }
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues.map((i) => i.message).slice(0, 5) }, { status: 400 });
  }
  const body = parsed.data;

  if (body.mode === "invoice-draft") {
    const text = redactSensitive(body.text);
    const fallback = () => ruleBasedInvoiceDraft(text, body.clients);
    if (!aiEnabled()) return NextResponse.json({ engine: "rules", draft: fallback() });
    try {
      const draft = await draftInvoiceWithAI(text, body.clients);
      return NextResponse.json(draft ? { engine: "ai", draft } : { engine: "rules", draft: fallback() });
    } catch (error) {
      logApiError(error);
      return NextResponse.json({ engine: "rules", draft: fallback() });
    }
  }

  const question = redactSensitive(body.question);
  const fallback = () => ruleBasedAnswer(question, body.summary);
  if (!aiEnabled()) return NextResponse.json({ engine: "rules", answer: fallback() });
  try {
    const answer = await answerWithAI(question, body.summary);
    return NextResponse.json({ engine: answer ? "ai" : "rules", answer: answer ?? fallback() });
  } catch (error) {
    logApiError(error);
    return NextResponse.json({ engine: "rules", answer: fallback() });
  }
}

function logApiError(error: unknown) {
  if (error instanceof Anthropic.RateLimitError) console.warn("[assistant] AI provider rate limited");
  else if (error instanceof Anthropic.AuthenticationError) console.error("[assistant] AI provider authentication failed");
  else if (error instanceof Anthropic.APIError) console.error(`[assistant] AI provider error ${error.status}`);
  else console.error("[assistant] unexpected error", error instanceof Error ? error.message : "unknown");
}
