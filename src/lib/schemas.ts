import { z } from "zod";
import {
  CURRENCIES,
  DEAL_STAGES,
  DOC_STATUSES,
  EXPENSE_CATEGORIES,
  PRIORITIES,
  PROJECT_STATUSES,
  SERVICE_TYPES,
  TASK_STATUSES,
} from "./types";
import { isValidISODate } from "./dates";

/** Shared validators. Every write to the store passes through these. */
const id = z.string().min(1).max(64);
const text = (max = 200) => z.string().trim().max(max);
const required = (label: string, max = 200) => z.string().trim().min(1, `${label} is required`).max(max);
const isoDate = z.string().refine(isValidISODate, "Use a valid date (YYYY-MM-DD)");
const optionalDate = z.union([z.literal(""), isoDate]).optional();
const money = z.number({ error: "Enter a number" }).finite().min(0, "Must be zero or more").max(1e12);
const currency = z.enum(CURRENCIES);
const safeUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https:\/\//i.test(v), "Links must start with https://");

export const profileSchema = z.object({
  name: required("Business name", 120),
  ownerName: required("Owner name", 120),
  email: z.union([z.literal(""), z.email("Enter a valid email")]),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .refine(
      (v) => v === "" || /^[0-3][0-9][A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v),
      "GSTIN must be 15 characters, e.g. 27ABCDE1234F1Z5",
    ),
  state: text(60),
  lutNumber: text(40),
  lutValidUntil: z.union([z.literal(""), isoDate]),
  defaultServiceType: z.enum(SERVICE_TYPES),
});

export const clientSchema = z.object({
  id,
  name: required("Contact name", 120),
  company: text(120),
  email: z.union([z.literal(""), z.email("Enter a valid email")]),
  country: required("Country", 60),
  state: text(60),
  currency,
  createdAt: isoDate,
});

export const dealSchema = z.object({
  id,
  title: required("Title"),
  clientId: required("Client", 64),
  value: money,
  currency,
  stage: z.enum(DEAL_STAGES),
  expectedClose: isoDate,
});

export const meetingSchema = z.object({
  id,
  title: required("Title"),
  clientId: required("Client", 64),
  date: isoDate,
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm"),
  clientTimezone: required("Client timezone", 60),
  link: safeUrl,
});

export const proposalSchema = z.object({
  id,
  title: required("Title"),
  clientId: required("Client", 64),
  amount: money,
  currency,
  status: z.enum(DOC_STATUSES),
  validUntil: isoDate,
  scope: text(4000),
});

export const contractSchema = z.object({
  id,
  title: required("Title"),
  clientId: required("Client", 64),
  body: required("Contract text", 20000),
  status: z.enum(["draft", "sent", "signed"]),
  signature: z
    .object({
      signerName: required("Signer name", 120),
      signedAt: z.string(),
      fingerprint: z.string().length(64),
    })
    .optional(),
});

export const projectSchema = z.object({
  id,
  name: required("Project name"),
  clientId: required("Client", 64),
  status: z.enum(PROJECT_STATUSES),
  budget: money,
  currency,
  hourlyRate: money,
  deadline: isoDate,
});

export const taskSchema = z.object({
  id,
  title: required("Title"),
  projectId: required("Project", 64),
  status: z.enum(TASK_STATUSES),
  priority: z.enum(PRIORITIES),
  dueDate: isoDate,
  assignee: text(60),
});

export const timeEntrySchema = z.object({
  id,
  projectId: required("Project", 64),
  description: text(300),
  date: isoDate,
  minutes: z
    .number()
    .int("Whole minutes only")
    .min(1, "At least 1 minute")
    .max(24 * 60, "Max 24 hours per entry"),
  billable: z.boolean(),
});

export const invoiceLineSchema = z.object({
  description: required("Line description", 300),
  quantity: z.number().finite().positive("Quantity must be above 0").max(1e6),
  rate: money,
});

export const invoiceSchema = z
  .object({
    id,
    number: required("Invoice number", 16),
    clientId: required("Client", 64),
    projectId: z.string().max(64).optional(),
    issueDate: isoDate,
    dueDate: isoDate,
    currency,
    lines: z.array(invoiceLineSchema).min(1, "Add at least one line").max(50),
    serviceType: z.enum(SERVICE_TYPES),
    fxRateAtInvoice: z.number().finite().positive("Exchange rate must be above 0").max(10000),
    status: z.enum(["draft", "sent", "paid", "void"]),
    paidOn: optionalDate,
    inrReceived: money.optional(),
    payoutChannel: z.enum(["swift", "wise", "payoneer", "paypal", "skydo"]).optional(),
    firaNumber: text(60).optional(),
    firaDate: optionalDate,
    remindersSent: z.number().int().min(0).max(100),
  })
  .refine((inv) => inv.dueDate >= inv.issueDate, {
    message: "Due date cannot be before the issue date",
    path: ["dueDate"],
  });

export const expenseSchema = z.object({
  id,
  date: isoDate,
  vendor: required("Vendor", 120),
  category: z.enum(EXPENSE_CATEGORIES),
  amount: money,
  projectId: z.string().max(64).optional(),
  note: text(300),
});

export const chatMessageSchema = z.object({
  id,
  channel: required("Channel", 40),
  author: required("Author", 60),
  text: required("Message", 2000),
  at: z.string().max(40),
});

export const noteSchema = z.object({ id, title: required("Title"), body: text(10000), updatedAt: isoDate });

export const objectiveSchema = z.object({
  id,
  title: required("Objective"),
  quarter: required("Quarter", 10),
  keyResults: z
    .array(
      z.object({
        label: required("Key result"),
        target: z.number().finite().positive(),
        current: z.number().finite().min(0),
      }),
    )
    .max(10),
});

export const automationSchema = z.object({
  id,
  name: required("Name"),
  trigger: z.enum(["invoice-overdue", "fira-missing", "lut-expiring", "task-overdue", "proposal-expiring"]),
  thresholdDays: z.number().int().min(0).max(365),
  enabled: z.boolean(),
});

export const workspaceSchema = z.object({
  version: z.literal(1),
  profile: profileSchema,
  clients: z.array(clientSchema),
  deals: z.array(dealSchema),
  meetings: z.array(meetingSchema),
  proposals: z.array(proposalSchema),
  contracts: z.array(contractSchema),
  projects: z.array(projectSchema),
  tasks: z.array(taskSchema),
  timeEntries: z.array(timeEntrySchema),
  invoices: z.array(invoiceSchema),
  expenses: z.array(expenseSchema),
  messages: z.array(chatMessageSchema),
  notes: z.array(noteSchema),
  objectives: z.array(objectiveSchema),
  automations: z.array(automationSchema),
});

export const collectionSchemas = {
  clients: clientSchema,
  deals: dealSchema,
  meetings: meetingSchema,
  proposals: proposalSchema,
  contracts: contractSchema,
  projects: projectSchema,
  tasks: taskSchema,
  timeEntries: timeEntrySchema,
  invoices: invoiceSchema,
  expenses: expenseSchema,
  messages: chatMessageSchema,
  notes: noteSchema,
  objectives: objectiveSchema,
  automations: automationSchema,
} as const;

/** Turn a zod error into a field → message map for forms. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
