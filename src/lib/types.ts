/**
 * Core domain types for the CoLocal workspace.
 * All monetary amounts are stored in the document's own currency (minor-unit
 * rounding is applied at calculation time, never at storage time).
 */

export const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AUD", "CAD", "SGD", "AED"] as const;
export type Currency = (typeof CURRENCIES)[number];

export type ID = string;

export interface BusinessProfile {
  name: string;
  ownerName: string;
  email: string;
  gstin: string;
  state: string; // Indian state of registration, e.g. "Maharashtra"
  lutNumber: string; // ARN of the Letter of Undertaking (GST RFD-11)
  lutValidUntil: string; // ISO date (LUTs are filed per financial year)
  defaultServiceType: ServiceType;
}

export type ClientRegion = "domestic" | "foreign";

export interface Client {
  id: ID;
  name: string;
  company: string;
  email: string;
  country: string; // ISO country name; "India" => domestic
  state: string; // only meaningful for domestic clients
  currency: Currency;
  createdAt: string;
}

export const DEAL_STAGES = ["lead", "qualified", "proposal", "negotiation", "won", "lost"] as const;
export type DealStage = (typeof DEAL_STAGES)[number];

export interface Deal {
  id: ID;
  title: string;
  clientId: ID;
  value: number;
  currency: Currency;
  stage: DealStage;
  expectedClose: string;
}

export interface Meeting {
  id: ID;
  title: string;
  clientId: ID;
  date: string; // ISO date
  time: string; // HH:mm, local
  clientTimezone: string; // IANA tz, e.g. "America/New_York"
  link: string;
}

export const DOC_STATUSES = ["draft", "sent", "accepted", "declined"] as const;
export type DocStatus = (typeof DOC_STATUSES)[number];

export interface Proposal {
  id: ID;
  title: string;
  clientId: ID;
  amount: number;
  currency: Currency;
  status: DocStatus;
  validUntil: string;
  scope: string;
}

export interface Signature {
  signerName: string;
  signedAt: string; // ISO timestamp
  fingerprint: string; // SHA-256 of contract body at signing time
}

export interface Contract {
  id: ID;
  title: string;
  clientId: ID;
  body: string;
  status: "draft" | "sent" | "signed";
  signature?: Signature;
}

export const PROJECT_STATUSES = ["planned", "active", "on-hold", "done"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export interface Project {
  id: ID;
  name: string;
  clientId: ID;
  status: ProjectStatus;
  budget: number;
  currency: Currency;
  hourlyRate: number;
  deadline: string;
}

export const TASK_STATUSES = ["todo", "in-progress", "review", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const PRIORITIES = ["low", "medium", "high"] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface Task {
  id: ID;
  title: string;
  projectId: ID;
  status: TaskStatus;
  priority: Priority;
  dueDate: string;
  assignee: string;
}

export interface TimeEntry {
  id: ID;
  projectId: ID;
  description: string;
  date: string;
  minutes: number;
  billable: boolean;
}

export const SERVICE_TYPES = [
  "software-development",
  "software-consulting",
  "data-processing",
  "it-support",
  "design",
  "marketing",
  "business-consulting",
  "research",
  "engineering",
  "other",
] as const;
export type ServiceType = (typeof SERVICE_TYPES)[number];

export interface InvoiceLine {
  description: string;
  quantity: number;
  rate: number;
}

export interface Invoice {
  id: ID;
  number: string;
  clientId: ID;
  projectId?: ID;
  issueDate: string;
  dueDate: string;
  currency: Currency;
  lines: InvoiceLine[];
  serviceType: ServiceType;
  /** INR per 1 unit of invoice currency on the invoice date (for GST/accounting). */
  fxRateAtInvoice: number;
  status: "draft" | "sent" | "paid" | "void";
  paidOn?: string;
  /** INR actually credited to the bank after platform/bank charges. */
  inrReceived?: number;
  payoutChannel?: PayoutChannelId;
  firaNumber?: string;
  firaDate?: string;
  remindersSent: number;
}

export const EXPENSE_CATEGORIES = [
  "software",
  "hardware",
  "travel",
  "office",
  "contractors",
  "fees",
  "marketing",
  "other",
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface Expense {
  id: ID;
  date: string;
  vendor: string;
  category: ExpenseCategory;
  amount: number; // INR
  projectId?: ID;
  note: string;
}

export interface ChatMessage {
  id: ID;
  channel: string;
  author: string;
  text: string;
  at: string;
}

export interface Note {
  id: ID;
  title: string;
  body: string;
  updatedAt: string;
}

export interface KeyResult {
  label: string;
  target: number;
  current: number;
}

export interface Objective {
  id: ID;
  title: string;
  quarter: string;
  keyResults: KeyResult[];
}

export type PayoutChannelId = "swift" | "wise" | "payoneer" | "paypal" | "skydo";

export interface AutomationRule {
  id: ID;
  name: string;
  trigger: "invoice-overdue" | "fira-missing" | "lut-expiring" | "task-overdue" | "proposal-expiring";
  thresholdDays: number;
  enabled: boolean;
}

export interface WorkspaceData {
  version: 1;
  profile: BusinessProfile;
  clients: Client[];
  deals: Deal[];
  meetings: Meeting[];
  proposals: Proposal[];
  contracts: Contract[];
  projects: Project[];
  tasks: Task[];
  timeEntries: TimeEntry[];
  invoices: Invoice[];
  expenses: Expense[];
  messages: ChatMessage[];
  notes: Note[];
  objectives: Objective[];
  automations: AutomationRule[];
}

export type CollectionKey = Exclude<keyof WorkspaceData, "version" | "profile">;
