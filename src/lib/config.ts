/**
 * App-wide tunables in one place. Domain rules with legal meaning (GST rate,
 * Rule 96A limits) live next to the logic that applies them.
 */
export const APP_CONFIG = {
  /** Opening bank balance assumed by cash-flow forecasts until the user enters one. */
  defaultStartingBalanceInr: 250_000,
  /** Days projected by the cash-flow forecast. */
  forecastHorizonDays: 60,
  /** Months of history in revenue/expense charts. */
  chartMonths: 6,
  /** Months averaged to estimate monthly expense burn. */
  burnAverageMonths: 3,
  /** Default payment terms for new invoices, in days. */
  defaultPaymentTermsDays: 15,
  /** Debounce before persisting the workspace to localStorage. */
  persistDebounceMs: 250,
  /** Largest backup file accepted by Settings → Import. */
  maxImportBytes: 5_000_000,
  /** Max alerts shown on the dashboard. */
  dashboardAlertLimit: 7,
} as const;

/** Limits shared by the AI API route and its client. */
export const AI_LIMITS = {
  maxTextChars: 4000,
  maxQuestionChars: 500,
  maxBodyBytes: 64_000,
  requestsPerMinute: 10,
} as const;

export const FX_REQUESTS_PER_MINUTE = 60;
