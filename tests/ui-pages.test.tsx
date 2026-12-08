// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { StoreProvider } from "@/lib/store";
import InvoicesPage from "@/app/workspace/invoices/page";
import FinancialsPage from "@/app/workspace/financials/page";
import SettingsPage from "@/app/workspace/settings/page";
import NotFound from "@/app/not-found";
import { auditA11y } from "./a11y";

const withStore = (ui: React.ReactNode) => render(<StoreProvider>{ui}</StoreProvider>);

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

describe("Invoices page", () => {
  it("opens the editor as a labelled dialog and returns focus to the trigger on cancel", () => {
    withStore(<InvoicesPage />);
    const trigger = screen.getByRole("button", { name: "New invoice" });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: /Invoice CL\// });
    expect(dialog).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("shows zero-rated LUT treatment for a foreign client", () => {
    withStore(<InvoicesPage />);
    fireEvent.click(screen.getByRole("button", { name: "New invoice" }));
    expect(screen.getByText(/zero-rated under LUT/)).toBeTruthy();
  });

  it("filters invoices by status with pressed-state buttons", () => {
    withStore(<InvoicesPage />);
    const paid = screen.getByRole("button", { name: "Paid" });
    fireEvent.click(paid);
    expect(paid.getAttribute("aria-pressed")).toBe("true");
  });

  it("has no automatically detectable accessibility violations", async () => {
    const { container } = withStore(<InvoicesPage />);
    expect(await auditA11y(container)).toEqual([]);
  });
});

describe("Other screens pass an automated accessibility audit", () => {
  it.each([
    ["Financials", () => withStore(<FinancialsPage />)],
    ["Settings", () => withStore(<SettingsPage />)],
    ["Not found", () => render(<NotFound />)],
  ])("%s", async (_name, mount) => {
    const { container } = mount();
    expect(await auditA11y(container)).toEqual([]);
  });
});
