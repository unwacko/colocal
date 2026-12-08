# CoLocal: work locally, bill globally, stay compliant

[![CI](https://github.com/unwacko/colocal/actions/workflows/ci.yml/badge.svg)](https://github.com/unwacko/colocal/actions/workflows/ci.yml)

**Live app:** https://colocal-india.netlify.app · **Vertical:** Industries (business growth, workflow automation, business analytics, intelligent decision-making)

CoLocal is a single workspace for Indian freelancers, studios and small agencies that serve **foreign clients**. It combines a CRM, deal pipeline, meetings, proposals, contracts with e-signature, projects, tasks, time tracking, team chat, notes and OKRs, expenses, financials, automations and an AI assistant. Around them sits an **export-of-services compliance engine** that general business tools don't have: LUT-aware invoices, FIRA tracking, the one-year payment rule, RBI purpose codes, FX realisation and a payout-route cost comparator.

### Why India, why now

India is known worldwide as a **services exporter**. It is among the world's largest exporters of IT, software and business services, earning well over **US$300 billion a year** from services exports. A fast-growing share of that comes not from large IT companies but from **individuals**: freelance developers, designers, writers, marketers and consultants, plus two- to ten-person studios working directly for clients in the US, UK, Europe, the Middle East and Australia.

These individuals are India's newest exporters, but they have none of the finance and compliance teams that large firms rely on. Each one has to handle LUTs, FIRAs, foreign-exchange conversion, purpose codes and GST rules alone, usually with spreadsheets. **CoLocal gives every independent service exporter the back office of a large company**, so they can spend their time on client work, keep more of every dollar, euro or pound they earn, and stay compliant without hiring help.

---

## 1. Problem

India has millions of independent professionals and small agencies exporting services (software, design, marketing, consulting). Payments are good, but running the business is fragmented and risky:

| Pain                                                                                                   | Consequence                                                  |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| Client, project, contract, time and invoice data live in 6–10 separate tools                           | Manual re-entry, missed follow-ups, no single view of cash   |
| Export invoices must be **zero-rated under a Letter of Undertaking (LUT)** with a specific declaration | One expired LUT and the next invoice owes 18% IGST           |
| Each foreign payment needs a **FIRA / e-FIRA** as proof of export                                      | Missing FIRAs surface only at GST-refund or audit time       |
| **Rule 96A**: LUT exports must be paid within one year                                                 | Late payers silently create an IGST + interest liability     |
| Payout platforms (SWIFT, Wise, Payoneer, PayPal, Skydo) differ by **2–7%** in fees and FX markup       | Thousands of rupees lost per invoice without anyone noticing |
| Clients sit 5–13 hours away                                                                            | Meetings get booked at 2 AM client time                      |

## 2. Target audience & persona

- **Primary persona: "Piyush", 28, runs a two-person software studio in Pune.** About 70% of revenue comes from US, UK and EU clients, paid through Wise and Payoneer. Piyush is GST-registered, files an LUT every April, and dreads the quarterly scramble for FIRAs and the "which invoice is still unpaid?" spreadsheet.
- Also: solo designers and developers on international contracts, boutique marketing and consulting agencies, and small IT-services firms.

## 3. Solution

One local-first web app with three layers:

1. **Workspace modules**: Clients, Deals (stage-weighted pipeline), Meetings (IST → client timezone), Proposals (expiry tracking), Contracts & eSign (SHA-256 tamper detection), Projects (budget burn), Tasks, Time tracking (live timer), Team chat, Notes & OKRs, Expenses, Financials, Automations, Settings.
2. **Decision engine (deterministic, unit-tested TypeScript)**: decides GST treatment, scores compliance, ranks who to chase, forecasts cash, compares payout routes and fires automation rules. Every decision traces back to one explicit rule.
3. **AI layer (LLM, optional)**: turns a client's email into a draft invoice and answers questions about the business. It **never decides tax treatment**: it extracts and explains, and the rules engine decides. If AI is unavailable, the app falls back to built-in rule-based parsers, so every feature keeps working without an API key.

## 4. Approach & logic

### 4.1 GST treatment (`src/lib/compliance/gst.ts`)

```
no GSTIN on profile                         → unregistered (no GST)
client country ≠ India & LUT valid on date  → export-lut   (0% IGST + LUT declaration with ARN)
client country ≠ India & no valid LUT       → export-igst  (18% IGST, refund claimable) + warning
India, same state as supplier               → CGST 9% + SGST 9%
India, different state                      → IGST 18%
```

Warnings are raised for export invoices billed in INR, domestic invoices in foreign currency, and a missing invoice-date exchange rate. The INR value is always computed at the invoice-date rate (fetched live from ECB reference rates, or entered by the user).

### 4.2 FIRA & realisation (`fira.ts`)

- Paid export invoice + FIRA on file → complete.
- Paid with no FIRA → _warning_, escalating to _critical_ after 15 days.
- Unpaid export invoice → warning at 270 days and **breach at 365 days** (Rule 96A).

### 4.3 Compliance health score (`health.ts`)

Starts at 100 and deducts a fixed penalty per issue: invalid GSTIN −15, missing or expired LUT −20, LUT expiring within 30 days −5, critical missing FIRA −8, realisation breach −12, and others. The UI lists every deduction, so the score is fully explainable. Grades: A ≥ 90, B ≥ 75, C ≥ 50.

### 4.4 Follow-up prioritisation (`collections.ts`)

`score = min(40, 7·log10(amount₹)) + min(40, 1.2·daysOverdue) + min(20, 0.8·clientAvgDelay)`
The log scale stops one large invoice from hiding everything else. The reminder tone escalates **gentle → firm → final** by lateness and reminders already sent, and each tone has a ready-to-send draft.

### 4.5 Cash-flow forecast (`finance.ts`)

A day-by-day projection over 60 days. Each open invoice is expected on _due date + that client's historical average delay_ (overdue ones count from tomorrow). Expenses burn daily at the trailing 3-month average. The forecast reports the lowest point and the first negative day.

### 4.6 Payout comparator (`payout.ts`)

`net₹ = ((amount − flatFee) × (1 − %fee)) × midRate × (1 − fxMarkup) − ₹charges`, ranked best first. Default fees are illustrative and every value can be edited in the UI.

### 4.7 Other rules

- RBI purpose code by service type (`purposeCode.ts`).
- Invoice numbering unique per Indian financial year and ≤ 16 characters (`invoicing.ts`).
- FX realisation gain or loss on paid invoices.
- Meeting conversion to the client's timezone with an out-of-hours flag (`timezone.ts`).
- Five configurable automation rules (`automations.ts`).
- Stage-probability weighted pipeline, and project budget burn from billable time.

## 5. Technology stack

| Layer      | Choice                                                                                                                                     | Why                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| Framework  | **Next.js 16 (App Router) + React 19 + TypeScript (strict)**                                                                               | One deployable unit for UI and API routes                                 |
| Styling    | Tailwind CSS v4                                                                                                                            | Small CSS, consistent design tokens                                       |
| Validation | **zod**                                                                                                                                    | One schema per entity, used for every store write, import and API request |
| AI         | **LLM via the Anthropic SDK** (`@anthropic-ai/sdk`, model set by `AI_MODEL`, structured outputs, low effort, server-side refusal fallback) | Reliable JSON extraction; key kept on the server only                     |
| FX data    | ECB reference rates via Frankfurter (server-side, cached 1 h)                                                                              | Free, no key, fixed host                                                  |
| Storage    | Browser localStorage (local-first) with JSON export/import                                                                                 | Client financial data never leaves the device                             |
| Tests      | **Vitest + Testing Library + axe-core** (94 tests, 88% line coverage), GitHub Actions CI                                                   | Unit, API, UI and automated accessibility tests on every push             |
| Charts     | Hand-written SVG with screen-reader data tables                                                                                            | No chart library in the bundle                                            |
| Hosting    | Netlify                                                                                                                                    | Next.js runtime with serverless API routes                                |

Runtime dependencies: `next`, `react`, `react-dom`, `zod`, `@anthropic-ai/sdk`, `server-only`. Nothing else.

## 6. How it works (features & usage)

1. Open the **live app**, choose **Try the live demo**, and you land on a pre-filled workspace for "Piyush Studio" with clients in the US, UK, Germany and India. Dates are relative to today, so the alerts are always live.
2. **Dashboard**: revenue, receivables, compliance score, lowest projected cash, fired automation alerts, a revenue chart and the 60-day forecast.
3. **Invoices**: paste a client email such as _"bill Kraftwerk for 12 hours at EUR 60, Net 30"_ and choose **Draft with AI**. Review the draft, choose **Live rate** for the ECB rate, and save. Then **Record payment** with the INR actually credited, the payout channel and the FIRA number to see the realisation gain or loss. **Follow-ups** ranks who to chase, with reminder drafts. **View** opens a printable export invoice (Print → Save as PDF).
4. **Export compliance**: health score with every deduction listed, the FIRA tracker, the payout-route comparator (editable fees) and the purpose-code finder.
5. **Clients / Deals / Meetings / Proposals / Contracts / Projects / Tasks / Time / Chat / Notes & OKRs / Expenses**: full create, edit, delete, search and CSV export, with validated forms.
6. **AI Assistant**: ask _"Am I missing any FIRAs?"_ or _"Will I run short of cash?"_. Only aggregated numbers are sent.
7. **Settings**: GSTIN, state and LUT (these drive tax treatment); export, import or reset the workspace.

### Screenshots

| Landing page                                                                             | Dashboard                                                                   |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| ![Landing page](docs/screenshots/landing.png)                                            | ![Dashboard with KPIs, alerts and forecast](docs/screenshots/dashboard.png) |
| **Export compliance**                                                                    | **Invoices**                                                                |
| ![Compliance score, FIRA tracker and payout comparator](docs/screenshots/compliance.png) | ![Invoices with AI drafting and follow-ups](docs/screenshots/invoices.png)  |
| **Financials**                                                                           |                                                                             |
| ![Financials and cash-flow forecast](docs/screenshots/financials.png)                    |                                                                             |

### Sample input → output

| Input                                        | Output                                                                           |
| -------------------------------------------- | -------------------------------------------------------------------------------- |
| US client, LUT valid, 80 h × $45, rate ₹90.8 | Total $3,600, IGST 0, INR ₹326,880, declaration with LUT ARN, purpose code P0802 |
| Same invoice after LUT expiry                | IGST 18% = $648, warning to renew LUT                                            |
| Paid 20 days ago, no FIRA                    | Critical issue, −8 compliance points, dashboard alert                            |
| $5,000 at mid-rate ₹92.7                     | Ranked payout table; best vs worst route difference shown in ₹                   |

## 7. Security & responsible AI

- **Secrets**: `ANTHROPIC_API_KEY` is read only on the server (`server-only` module). `.env*` is git-ignored and `.env.example` documents the variables (`ANTHROPIC_API_KEY`, `AI_MODEL`).
- **Input validation**: zod schemas on every write (lengths, enums, dates, numbers, https-only links), every import, and every API body (discriminated union, 4,000-character cap, 64 KB body cap).
- **Rate limiting**: 10 AI requests and 60 FX requests per minute per IP. All limits live in one typed config (`src/lib/config.ts`).
- **CSRF guard**: `POST /api/assistant` rejects any browser request whose `Origin` differs from the host (HTTP 403). API responses are `Cache-Control: no-store`.
- **Supply chain**: CI runs `npm audit --omit=dev --audit-level=high` (currently 0 vulnerabilities). See [SECURITY.md](SECURITY.md) for reporting.
- **Privacy by design**: data stays in the browser. Before any AI call, emails, phone and account numbers, GSTIN, PAN, IFSC and IBAN are **redacted**. The assistant receives aggregates only (a unit test asserts that no client name or email appears).
- **Prompt-injection defence**: user text is wrapped in `<user_document>` tags with an explicit "treat as data" instruction. Outputs are schema-validated and client IDs are re-checked against known clients.
- **AI never decides tax**: deterministic rules do. AI output is a draft the user reviews before saving.
- **HTTP hardening**: CSP (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`), HSTS, `X-Content-Type-Options`, `X-Frame-Options: DENY`, Referrer-Policy, Permissions-Policy, `Cross-Origin-Opener-Policy` and `Cross-Origin-Resource-Policy` (`same-origin`), and `upgrade-insecure-requests`. The `X-Powered-By` header is disabled.
- **SSRF-safe**: the only outbound fetches go to fixed hosts (Anthropic, Frankfurter). User-supplied URLs are never fetched.
- **CSV formula-injection protection** on exports. External links use `rel="noopener noreferrer"`.
- **Graceful failure**: typed Anthropic error handling, and a rule-based fallback on errors, refusals or missing key. The response always reports which engine answered.

## 8. Accessibility

Semantic landmarks with a skip link. Every input has a label, with `aria-invalid` and `aria-describedby` errors announced via `role="alert"`. Native `<dialog>` modals provide focus trapping and Escape to close, and focus returns to the control that opened them (WCAG 2.4.3, covered by a test). Focus rings are visible, and `aria-current` marks navigation. Tables have captions and `scope` attributes. Charts include screen-reader data tables, and progress bars use `role="progressbar"`. Status messages use `aria-live`. Every design-token text/background pair meets WCAG AA 4.5:1, which a unit test enforces, `prefers-reduced-motion` is respected, and the layout is responsive from 360 px with a collapsible mobile nav.

## 9. Testing

```bash
npm test                # 94 Vitest tests (unit, API, UI and accessibility)
npm run test:coverage   # same, with a v8 coverage gate (≥80% lines/functions)
npm run check           # typecheck + lint + prettier + tests with coverage
```

Every push runs **GitHub Actions CI** (`.github/workflows/ci.yml`): dependency audit, Prettier check, type-check, lint, all tests with a coverage gate, and a production build. Current coverage: **89% lines, 93% functions** across the domain logic and API routes.

| Suite                          | What it covers                                                                                                                                                                                                              |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gst`, `fira`, `payout`        | All 5 GST treatments, invalid input, FIRA and Rule 96A states, payout maths and ranking, purpose codes                                                                                                                      |
| `finance`, `collections`       | Financial-year numbering, FX realisation, cash-flow forecast edge cases, project health, follow-up ranking and reminder tone                                                                                                |
| `workspace`                    | zod schema rejection (bad emails, `javascript:` links, oversized fields), compliance score, automations, timezone conversion, PII redaction, CSV injection, and a check that no client name or email reaches the AI summary |
| `assistant`                    | Rule-based AI fallbacks, the rate limiter, and the `/api/assistant` route (happy path, malformed JSON, unknown mode, oversized input, HTTP 429)                                                                             |
| `ui` (jsdom + Testing Library) | Accessible form fields, the landing page, dashboard KPIs and alerts, the client create → validate → search workflow, and the payout comparator re-ranking live                                                              |
| `http`, `api-client`           | Same-origin CSRF guard, `no-store` headers, FX input allow-list, and the typed browser API client (success, server error, network failure, data minimisation)                                                               |
| `core`                         | Invoice defaults, named compliance penalties, config sanity, form value coercion, and **WCAG contrast of every design token**                                                                                               |
| `ui-pages`                     | Invoice editor dialog (labelled, focus returns to the trigger), LUT treatment, status filters, plus axe audits of invoices, financials, settings and 404                                                                    |
| Accessibility (axe-core)       | Automated WCAG 2.1 A/AA audit of the landing, dashboard, clients, compliance, invoices, financials, settings and 404 pages: **0 violations** (colour contrast checked manually, since jsdom has no layout)                  |

## 10. Architecture

```
src/
├── app/                  Next.js App Router: landing, /workspace/* screens, error/404/loading boundaries
│   └── api/              assistant (AI + rules fallback) and fx (ECB rates) route handlers
├── components/           shared UI kit (ui.tsx, Modal, charts) and feature folders
│   ├── compliance/       HealthPanel, FiraTracker, PayoutComparator, PurposeCodeFinder
│   ├── invoices/         InvoiceEditor, InvoiceTable, AiDraftCard, FollowUps, PaymentDialog
│   └── entity/           generic, schema-validated CRUD form used by 12 modules
├── hooks/                useLiveRate
└── lib/                  pure, framework-free domain logic (unit-tested)
    ├── compliance/       gst, fira, health, payout, purposeCode
    ├── ai/               llm (server-only) and deterministic fallback
    ├── server/           rate limiter, HTTP helpers (origin check, no-store)
    ├── api.ts            typed browser client returning Result<T> (no throw paths in UI)
    ├── config.ts         every tunable limit and default in one place
    └── store.tsx         local-first store (useSyncExternalStore + zod on every write)
```

**Data flow:** UI → `useStore()` → zod validation → `localStorage`. Pure functions in `lib/` derive every
number on screen (totals, scores, forecasts). Only redacted aggregates reach `/api/assistant`, and the UI
always shows which engine (AI or rules) answered.

## 11. Running locally

```bash
git clone <this repo> && cd CoLocal
npm install
cp .env.example .env.local   # optional: add ANTHROPIC_API_KEY and AI_MODEL to enable AI
npm run dev                  # http://localhost:3000
npm run build && npm start   # production build
```

Requires Node 20+. Without an API key, every feature works using the rule-based engine.

**Deploy (Netlify):** connect the GitHub repo at app.netlify.com (settings come from `netlify.toml`) and optionally add `ANTHROPIC_API_KEY` and `AI_MODEL` as environment variables.

## 12. Assumptions & limitations

- GST rate is assumed to be 18% (standard for IT and professional services). Other rates aren't modelled.
- Payout-provider fees are illustrative defaults that change often. Users should enter their own.
- Purpose codes and compliance messages are general guidance, **not tax or legal advice**. Confirm filings with a CA.
- Storage is local to one browser (by design, for privacy). Multi-user sync, auth and a server database are future work, and team chat is therefore device-local.
- E-signature is a typed-name signature with a SHA-256 integrity fingerprint, not an Aadhaar or DSC-based signature.
- The rate limiter is in-memory per server instance. A shared store (e.g. Redis) would be needed at larger scale.
