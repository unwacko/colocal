import type { WorkspaceData } from "./types";
import { addDays, todayISO } from "./dates";

/**
 * Demo workspace for "Piyush Studio", a two-person Pune software studio billing
 * clients in the US, UK and Germany. Dates are relative to today so the demo
 * always shows live, realistic alerts.
 */
export function createSeedData(today: string = todayISO()): WorkspaceData {
  const d = (n: number) => addDays(today, n);
  return {
    version: 1,
    profile: {
      name: "Piyush Studio",
      ownerName: "Piyush Mehta",
      email: "billing@piyush.example",
      gstin: "27ABCDE1234F1Z5",
      state: "Maharashtra",
      lutNumber: "AD2704260012345",
      lutValidUntil: d(20),
      defaultServiceType: "software-development",
    },
    clients: [
      { id: "c1", name: "Emily Carter", company: "Northwind Labs", email: "emily@northwind.example", country: "United States", state: "", currency: "USD", createdAt: d(-200) },
      { id: "c2", name: "Oliver Hughes", company: "Brightside Media", email: "oliver@brightside.example", country: "United Kingdom", state: "", currency: "GBP", createdAt: d(-150) },
      { id: "c3", name: "Lena Fischer", company: "Kraftwerk GmbH", email: "lena@kraftwerk.example", country: "Germany", state: "", currency: "EUR", createdAt: d(-90) },
      { id: "c4", name: "Rohan Iyer", company: "Sahyadri Foods", email: "rohan@sahyadri.example", country: "India", state: "Karnataka", currency: "INR", createdAt: d(-60) },
    ],
    deals: [
      { id: "d1", title: "Mobile app v2", clientId: "c1", value: 18000, currency: "USD", stage: "negotiation", expectedClose: d(14) },
      { id: "d2", title: "Brand site refresh", clientId: "c2", value: 6500, currency: "GBP", stage: "proposal", expectedClose: d(21) },
      { id: "d3", title: "IoT dashboard", clientId: "c3", value: 12000, currency: "EUR", stage: "qualified", expectedClose: d(40) },
      { id: "d4", title: "Ordering portal", clientId: "c4", value: 450000, currency: "INR", stage: "won", expectedClose: d(-10) },
      { id: "d5", title: "Analytics retainer", clientId: "c1", value: 4000, currency: "USD", stage: "lead", expectedClose: d(60) },
    ],
    meetings: [
      { id: "m1", title: "Sprint review", clientId: "c1", date: d(1), time: "20:30", clientTimezone: "America/New_York", link: "https://meet.example/northwind" },
      { id: "m2", title: "Kick-off call", clientId: "c3", date: d(3), time: "14:00", clientTimezone: "Europe/Berlin", link: "https://meet.example/kraftwerk" },
    ],
    proposals: [
      { id: "p1", title: "Brand site refresh", clientId: "c2", amount: 6500, currency: "GBP", status: "sent", validUntil: d(5), scope: "Discovery, 8-page responsive site, CMS setup, 30 days of support." },
      { id: "p2", title: "IoT dashboard MVP", clientId: "c3", amount: 12000, currency: "EUR", status: "draft", validUntil: d(30), scope: "Device telemetry ingestion, live dashboard, alerting." },
    ],
    contracts: [
      { id: "k1", title: "Master Services Agreement: Northwind", clientId: "c1", body: "This agreement covers software development services provided by Piyush Studio to Northwind Labs. Payment terms: Net 15 in USD. Intellectual property transfers on full payment. Either party may terminate with 30 days' written notice.", status: "sent" },
    ],
    projects: [
      { id: "pr1", name: "Northwind mobile app", clientId: "c1", status: "active", budget: 15000, currency: "USD", hourlyRate: 45, deadline: d(30) },
      { id: "pr2", name: "Brightside landing pages", clientId: "c2", status: "active", budget: 3000, currency: "GBP", hourlyRate: 40, deadline: d(12) },
      { id: "pr3", name: "Sahyadri ordering portal", clientId: "c4", status: "active", budget: 450000, currency: "INR", hourlyRate: 2500, deadline: d(45) },
    ],
    tasks: [
      { id: "t1", title: "Push notifications", projectId: "pr1", status: "in-progress", priority: "high", dueDate: d(2), assignee: "Piyush" },
      { id: "t2", title: "App Store screenshots", projectId: "pr1", status: "todo", priority: "medium", dueDate: d(6), assignee: "Isha" },
      { id: "t3", title: "Hero section A/B copy", projectId: "pr2", status: "review", priority: "medium", dueDate: d(-1), assignee: "Isha" },
      { id: "t4", title: "Payment gateway", projectId: "pr3", status: "todo", priority: "high", dueDate: d(9), assignee: "Piyush" },
    ],
    timeEntries: [
      { id: "te1", projectId: "pr1", description: "Auth flow", date: d(-3), minutes: 240, billable: true },
      { id: "te2", projectId: "pr1", description: "Code review", date: d(-2), minutes: 90, billable: true },
      { id: "te3", projectId: "pr2", description: "Wireframes", date: d(-2), minutes: 300, billable: true },
      { id: "te4", projectId: "pr3", description: "Internal planning", date: d(-1), minutes: 60, billable: false },
    ],
    invoices: [
      { id: "i1", number: "CL/26-27/0001", clientId: "c1", projectId: "pr1", issueDate: d(-75), dueDate: d(-60), currency: "USD", serviceType: "software-development", fxRateAtInvoice: 90.8, lines: [{ description: "Sprint 1–2 development", quantity: 80, rate: 45 }], status: "paid", paidOn: d(-58), inrReceived: 324100, payoutChannel: "wise", firaNumber: "WISE-FIRA-88213", firaDate: d(-55), remindersSent: 0 },
      { id: "i2", number: "CL/26-27/0002", clientId: "c2", projectId: "pr2", issueDate: d(-30), dueDate: d(-12), currency: "GBP", serviceType: "design", fxRateAtInvoice: 121.6, lines: [{ description: "Landing page design", quantity: 1, rate: 1800 }], status: "paid", paidOn: d(-6), inrReceived: 214200, payoutChannel: "payoneer", remindersSent: 1 },
      { id: "i3", number: "CL/26-27/0003", clientId: "c1", projectId: "pr1", issueDate: d(-30), dueDate: d(-15), currency: "USD", serviceType: "software-development", fxRateAtInvoice: 91.9, lines: [{ description: "Sprint 3–4 development", quantity: 90, rate: 45 }], status: "sent", remindersSent: 1 },
      { id: "i4", number: "CL/26-27/0004", clientId: "c3", issueDate: d(-5), dueDate: d(10), currency: "EUR", serviceType: "software-consulting", fxRateAtInvoice: 106.9, lines: [{ description: "Architecture workshop", quantity: 2, rate: 1200 }], status: "sent", remindersSent: 0 },
      { id: "i5", number: "CL/26-27/0005", clientId: "c4", projectId: "pr3", issueDate: d(-20), dueDate: d(-5), currency: "INR", serviceType: "software-development", fxRateAtInvoice: 1, lines: [{ description: "Milestone 1: ordering portal", quantity: 1, rate: 150000 }], status: "sent", remindersSent: 0 },
    ],
    expenses: [
      { id: "e1", date: d(-50), vendor: "Figma", category: "software", amount: 1300, note: "Team plan" },
      { id: "e2", date: d(-35), vendor: "Coworking Pune", category: "office", amount: 12000, note: "Two desks" },
      { id: "e3", date: d(-20), vendor: "Freelance QA", category: "contractors", amount: 25000, projectId: "pr1", note: "Regression testing" },
      { id: "e4", date: d(-5), vendor: "Coworking Pune", category: "office", amount: 12000, note: "Two desks" },
      { id: "e5", date: d(-80), vendor: "AWS", category: "software", amount: 4200, note: "Hosting" },
    ],
    messages: [
      { id: "msg1", channel: "general", author: "Isha", text: "Northwind wants the sprint review moved to their morning. I've proposed 8:30 PM IST.", at: `${d(-1)}T10:15:00.000Z` },
      { id: "msg2", channel: "general", author: "Piyush", text: "Works for me. Also chasing the 0003 invoice today.", at: `${d(-1)}T10:20:00.000Z` },
    ],
    notes: [
      { id: "n1", title: "LUT renewal checklist", body: "Renew the LUT on the GST portal before 1 April. Keep the ARN in Settings. Download e-FIRAs monthly from Wise and Payoneer.", updatedAt: d(-7) },
    ],
    objectives: [
      { id: "o1", title: "Grow export revenue", quarter: "Q4", keyResults: [{ label: "New foreign clients", target: 3, current: 1 }, { label: "Export revenue (₹ lakh)", target: 15, current: 9 }] },
      { id: "o2", title: "Get paid faster", quarter: "Q4", keyResults: [{ label: "Avg days to payment", target: 15, current: 22 }] },
    ],
    automations: [
      { id: "a1", name: "Chase overdue invoices", trigger: "invoice-overdue", thresholdDays: 1, enabled: true },
      { id: "a2", name: "FIRA follow-up", trigger: "fira-missing", thresholdDays: 7, enabled: true },
      { id: "a3", name: "LUT renewal reminder", trigger: "lut-expiring", thresholdDays: 30, enabled: true },
      { id: "a4", name: "Overdue tasks", trigger: "task-overdue", thresholdDays: 0, enabled: true },
      { id: "a5", name: "Proposal expiry nudge", trigger: "proposal-expiring", thresholdDays: 7, enabled: true },
    ],
  };
}
