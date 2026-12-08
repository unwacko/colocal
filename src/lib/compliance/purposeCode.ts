import type { ServiceType } from "../types";

export interface PurposeCode {
  code: string;
  description: string;
}

/**
 * RBI purpose codes for inward remittances (export of services).
 * Banks ask for one per remittance; the wrong code can delay the credit or the
 * FIRA. Always confirm with your bank. This is guidance, not advice.
 */
const MAP: Record<ServiceType, PurposeCode> = {
  "software-development": { code: "P0802", description: "Software consultancy / implementation" },
  "software-consulting": { code: "P0802", description: "Software consultancy / implementation" },
  "data-processing": { code: "P0803", description: "Database and data processing charges" },
  "it-support": { code: "P0804", description: "Repair and maintenance of computer and software" },
  design: { code: "P1099", description: "Other services not included elsewhere" },
  marketing: { code: "P1007", description: "Advertising, trade fair, market research services" },
  "business-consulting": {
    code: "P1006",
    description: "Business and management consultancy and PR services",
  },
  research: { code: "P1008", description: "Research and development services" },
  engineering: { code: "P1009", description: "Architectural, engineering and other technical services" },
  other: { code: "P1099", description: "Other services not included elsewhere" },
};

export function suggestPurposeCode(service: ServiceType): PurposeCode {
  return MAP[service] ?? MAP.other;
}

export const SERVICE_LABELS: Record<ServiceType, string> = {
  "software-development": "Software development",
  "software-consulting": "Software consulting",
  "data-processing": "Data processing",
  "it-support": "IT support & maintenance",
  design: "Design",
  marketing: "Marketing & advertising",
  "business-consulting": "Business consulting",
  research: "Research & development",
  engineering: "Engineering services",
  other: "Other services",
};
