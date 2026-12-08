"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const NAV: { group: string; items: { href: string; label: string }[] }[] = [
  {
    group: "Overview",
    items: [
      { href: "/workspace", label: "Dashboard" },
      { href: "/workspace/assistant", label: "AI Assistant" },
    ],
  },
  {
    group: "Clients & sales",
    items: [
      { href: "/workspace/clients", label: "Clients" },
      { href: "/workspace/deals", label: "Deals" },
      { href: "/workspace/meetings", label: "Meetings" },
      { href: "/workspace/proposals", label: "Proposals" },
      { href: "/workspace/contracts", label: "Contracts & eSign" },
    ],
  },
  {
    group: "Delivery",
    items: [
      { href: "/workspace/projects", label: "Projects" },
      { href: "/workspace/tasks", label: "Tasks" },
      { href: "/workspace/time", label: "Time tracking" },
      { href: "/workspace/chat", label: "Team chat" },
      { href: "/workspace/notes", label: "Notes & OKRs" },
    ],
  },
  {
    group: "Money",
    items: [
      { href: "/workspace/invoices", label: "Invoices" },
      { href: "/workspace/compliance", label: "Export compliance" },
      { href: "/workspace/expenses", label: "Expenses" },
      { href: "/workspace/financials", label: "Financials" },
    ],
  },
  {
    group: "System",
    items: [
      { href: "/workspace/automations", label: "Automations" },
      { href: "/workspace/settings", label: "Settings" },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-line bg-paper/95 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/" className="font-display text-2xl">
          CoLocal
        </Link>
        <button
          type="button"
          className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm"
          aria-expanded={open}
          aria-controls="workspace-nav"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? "Close menu" : "Menu"}
        </button>
      </div>
      <nav
        id="workspace-nav"
        aria-label="Workspace"
        className={`no-print ${open ? "block" : "hidden"} border-b border-line bg-paper px-4 py-4 lg:sticky lg:top-0 lg:block lg:h-screen lg:w-60 lg:shrink-0 lg:overflow-y-auto lg:border-b-0 lg:border-r`}
      >
        <Link href="/" className="mb-6 hidden font-display text-3xl lg:block">
          CoLocal
        </Link>
        {NAV.map((section) => (
          <div key={section.group} className="mb-5">
            <p className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
              {section.group}
            </p>
            <ul>
              {section.items.map((item) => {
                const active =
                  item.href === "/workspace" ? pathname === item.href : pathname.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={`block rounded-lg px-2 py-1.5 text-sm ${active ? "bg-white font-medium text-ink shadow-sm ring-1 ring-line" : "text-muted hover:bg-white/70 hover:text-ink"}`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </>
  );
}
