/**
 * Strip personal and financial identifiers from text before it is sent to an
 * AI model. The model only needs the commercial facts (who, what, how much).
 */
const PATTERNS: [RegExp, string][] = [
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]"],
  [/\b[0-3][0-9][A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/gi, "[gstin]"],
  [/\b[A-Z]{5}[0-9]{4}[A-Z]\b/g, "[pan]"],
  [/\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g, "[iban]"],
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, "[ifsc]"],
  [/(?:\+?\d[\d\s().-]{8,}\d)/g, "[phone/account]"],
];

export function redactSensitive(text: string): string {
  return PATTERNS.reduce((acc, [re, label]) => acc.replace(re, label), text);
}
