# Security policy

## Reporting a vulnerability

Please open a private security advisory on this repository (Security → Report a vulnerability).
Do not file public issues for security problems. We aim to respond within 72 hours.

## Design summary

- **Data stays on the device.** Workspace data lives in `localStorage`, validated by zod on every write and import.
- **No secrets in the browser.** The AI key is read only on the server (`server-only` module).
- **API hardening.** `/api/assistant` checks same-origin, rate-limits per client, caps body size, validates input
  with a strict schema, redacts PII (emails, phone numbers, PAN, GSTIN, card and account numbers) before any model
  call, and falls back to deterministic rules on failure. Responses are `Cache-Control: no-store`.
- **No SSRF surface.** `/api/fx` calls one fixed upstream host with an allow-listed currency code.
- **Headers.** Strict CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, COOP/CORP `same-origin`, restrictive
  `Permissions-Policy` and `Referrer-Policy`.
- **Supply chain.** CI runs `npm audit --audit-level=high` on every push.
