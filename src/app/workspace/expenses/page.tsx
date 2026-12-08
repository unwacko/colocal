"use client";

import { EntityManager, enumOptions, projectOptions } from "@/components/EntityManager";
import { newId } from "@/lib/store";
import { EXPENSE_CATEGORIES } from "@/lib/types";
import { todayISO } from "@/lib/dates";
import { formatINR, titleCase } from "@/lib/format";
import { projectName } from "@/lib/selectors";

export default function ExpensesPage() {
  return (
    <EntityManager
      collection="expenses"
      title="Expenses"
      singular="Expense"
      description="Business expenses in INR. They feed into profit, cash-flow forecasts and project costs."
      newItem={() => ({
        id: newId("e"),
        date: todayISO(),
        vendor: "",
        category: "software",
        amount: 0,
        note: "",
      })}
      sort={(a, b) => b.date.localeCompare(a.date)}
      headerExtra={(d) => {
        const byCat = EXPENSE_CATEGORIES.map((c) => ({
          c,
          total: d.expenses.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0),
        })).filter((x) => x.total > 0);
        return (
          <div className="mb-5 flex flex-wrap gap-2">
            {byCat.map((x) => (
              <span key={x.c} className="rounded-full border border-line bg-white px-3 py-1 text-xs">
                {titleCase(x.c)}: <strong>{formatINR(x.total)}</strong>
              </span>
            ))}
          </div>
        );
      }}
      fields={[
        { name: "vendor", label: "Vendor", kind: "text", required: true },
        { name: "date", label: "Date", kind: "date", required: true },
        {
          name: "category",
          label: "Category",
          kind: "select",
          options: enumOptions(EXPENSE_CATEGORIES, titleCase),
        },
        { name: "amount", label: "Amount (₹)", kind: "number", required: true },
        {
          name: "projectId",
          label: "Project (optional)",
          kind: "select",
          options: projectOptions,
          optional: true,
        },
        { name: "note", label: "Note", kind: "text" },
      ]}
      columns={[
        {
          header: "Vendor",
          value: (e) => e.vendor,
          render: (e) => (
            <div>
              <p className="font-medium">{e.vendor}</p>
              {e.note && <p className="text-xs text-muted">{e.note}</p>}
            </div>
          ),
        },
        { header: "Date", value: (e) => e.date },
        { header: "Category", value: (e) => titleCase(e.category) },
        { header: "Project", value: (e, d) => (e.projectId ? projectName(d, e.projectId) : "—") },
        { header: "Amount", value: (e) => e.amount, render: (e) => formatINR(e.amount), align: "right" },
      ]}
    />
  );
}
