// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { StoreProvider } from "@/lib/store";
import Landing from "@/app/page";
import Dashboard from "@/app/workspace/page";
import ClientsPage from "@/app/workspace/clients/page";
import CompliancePage from "@/app/workspace/compliance/page";
import { TextField } from "@/components/ui";
import { auditA11y } from "./a11y";

const withStore = (ui: React.ReactNode) => render(<StoreProvider>{ui}</StoreProvider>);

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

describe("UI components", () => {
  it("TextField links its label, error and invalid state for screen readers", () => {
    render(<TextField label="GSTIN" value="bad" onChange={() => {}} error="GSTIN must be 15 characters" />);
    const input = screen.getByLabelText("GSTIN");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const describedBy = input.getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(describedBy)?.textContent).toBe("GSTIN must be 15 characters");
    expect(screen.getByRole("alert").textContent).toMatch(/15 characters/);
  });
});

describe("Landing page", () => {
  it("renders the value proposition and a call to action", () => {
    render(<Landing />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/Bill globally/);
    expect(screen.getAllByRole("link", { name: /workspace|demo/i }).length).toBeGreaterThan(0);
  });

  it("has no automatically detectable accessibility violations", async () => {
    const { container } = render(<Landing />);
    expect(await auditA11y(container)).toEqual([]);
  });
});

describe("Dashboard", () => {
  it("shows KPIs and fired automation alerts from the demo workspace", () => {
    withStore(<Dashboard />);
    expect(screen.getByText("Compliance score")).toBeTruthy();
    expect(screen.getByText("Receivables")).toBeTruthy();
    const attention = screen.getByRole("region", { name: "Needs your attention" });
    expect(within(attention).getAllByRole("link").length).toBeGreaterThan(0);
  });

  it("has no automatically detectable accessibility violations", async () => {
    const { container } = withStore(<Dashboard />);
    expect(await auditA11y(container)).toEqual([]);
  });
});

describe("Clients workflow", () => {
  it("validates the form and blocks saving an invalid client", () => {
    withStore(<ClientsPage />);
    fireEvent.click(screen.getByRole("button", { name: "New Client" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Email/), { target: { value: "not-an-email" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(within(dialog).getByText("Contact name is required")).toBeTruthy();
    expect(within(dialog).getByText("Enter a valid email")).toBeTruthy();
  });

  it("creates a client, finds it via search and exposes it in the table", () => {
    withStore(<ClientsPage />);
    fireEvent.click(screen.getByRole("button", { name: "New Client" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Contact name/), { target: { value: "Sofia Rossi" } });
    fireEvent.change(within(dialog).getByLabelText(/^Company/), { target: { value: "Milano Design" } });
    fireEvent.change(within(dialog).getByLabelText(/Country/), { target: { value: "Italy" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    fireEvent.change(screen.getByLabelText("Search Clients"), { target: { value: "milano" } });
    const table = screen.getByRole("table");
    expect(within(table).getByText("Milano Design")).toBeTruthy();
    expect(within(table).getByText("Export")).toBeTruthy();
    expect(within(table).queryByText("Northwind Labs")).toBeNull();
  });

  it("has no automatically detectable accessibility violations", async () => {
    const { container } = withStore(<ClientsPage />);
    expect(await auditA11y(container)).toEqual([]);
  });
});

describe("Export compliance page", () => {
  it("recomputes the payout ranking when fees are edited", () => {
    withStore(<CompliancePage />);
    const best = () => screen.getByRole("status").textContent ?? "";
    expect(best()).toMatch(/puts the most in your account/);
    // Make Wise very expensive: it must no longer be the recommended route.
    fireEvent.change(screen.getByLabelText("Wise percent fee"), { target: { value: "50" } });
    expect(best()).not.toMatch(/^Wise/);
  });

  it("lists the FIRA tracker and health score", () => {
    withStore(<CompliancePage />);
    expect(screen.getByRole("table", { name: /FIRA status/ })).toBeTruthy();
    expect(screen.getByText(/FIRA missing for CL\/26-27\/0002/)).toBeTruthy();
  });

  it("has no automatically detectable accessibility violations", async () => {
    const { container } = withStore(<CompliancePage />);
    expect(await auditA11y(container)).toEqual([]);
  });
});
