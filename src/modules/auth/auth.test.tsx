import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../../app/App";
import { ApiError } from "../../services/http";
import { OWNER, renderApp, STAFF } from "../../test/renderWithAuth";

vi.mock("../../services/auth");
vi.mock("../../services/health");
vi.mock("../../services/shop");
vi.mock("../../services/reports");

import * as authService from "../../services/auth";
import { fetchHealth } from "../../services/health";
import { fetchBusinessDashboard, fetchProfitAndLossReport } from "../../services/reports";
import { fetchPublicShopProfile } from "../../services/shop";
const auth = vi.mocked(authService);

const unauthorized = () => new ApiError(401, "not_authenticated", "Authentication credentials were not provided.");

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(fetchHealth).mockResolvedValue({
    status: "ok",
    checks: { database: "ok" },
    version: "0.1.0",
    timestamp: "2026-01-15T08:00:00Z",
  });
  vi.mocked(fetchPublicShopProfile).mockResolvedValue({
    shop_name: "Salman Footwear",
    business_display_name: "Salman Footwear",
    country: "India",
    currency: "INR",
    currency_symbol: "₹",
    timezone: "Asia/Kolkata",
    business_logo: "",
  });
  vi.mocked(fetchBusinessDashboard).mockResolvedValue({
    as_of_date: "2026-12-16",
    period: { date_from: "2026-12-01", date_to: "2026-12-16" },
    permissions: {
      sales: true,
      inventory: true,
      valuation: true,
      expenses: true,
      financial_summary: true,
      purchases: true,
    },
    today: {
      gross_sales: "0.00",
      discounts: "0.00",
      returns_refund: "0.00",
      sales: "0.00",
      transactions: 0,
      cash_collections: "0.00",
      upi_collections: "0.00",
      expenses: "0.00",
      gross_profit: "0.00",
    },
    monthly: {
      sales: "0.00",
      gross_sales: "0.00",
      discounts: "0.00",
      returns: "0.00",
      cogs: "0.00",
      gross_profit: "0.00",
      expenses: "0.00",
      operating_profit: "0.00",
    },
    inventory: {
      total_products: 0,
      total_variants: 0,
      total_pairs_on_hand: 0,
      total_damaged_qty: 0,
      low_stock_threshold: 3,
      low_stock_count: 0,
      low_stock_items: [],
      current_valuation: "0.00",
    },
    best_selling_products: [],
    recent_transactions: [],
    calculation_notes: [],
  });
  vi.mocked(fetchProfitAndLossReport).mockResolvedValue({
    period: { date_from: "2026-12-01", date_to: "2026-12-16" },
    revenue: { gross_sales: "0.00", discounts: "0.00", sales_returns: "0.00", net_sales: "0.00", transaction_count: 0, return_count: 0 },
    cost: { sales_cogs: "0.00", restocked_returns_cogs_credit: "0.00", net_cogs: "0.00" },
    gross_profit: "0.00",
    gross_margin_percent: "0.00",
    operating_expenses: { by_group: [], total_operating_expenses: "0.00", posted_expense_count: 0 },
    net_operating_profit: "0.00",
    operating_margin_percent: "0.00",
    non_pl_distinctions: {
      purchases_total: "0.00",
      current_inventory_valuation: "0.00",
      supplier_payments: "0.00",
      owner_capital_introduced: "0.00",
      owner_drawings: "0.00",
      account_transfers: "0.00",
      cash_balance: "0.00",
      upi_balance: "0.00",
      bank_balance: "0.00",
    },
    calculation_notes: [],
  });
});

describe("routing and session", () => {
  it("sends an anonymous visitor to the login screen", async () => {
    auth.fetchCurrentUser.mockRejectedValue(unauthorized());
    renderApp(<App />, "/products");
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  });

  it("shows a retry screen instead of the login form when the server is unreachable", async () => {
    auth.fetchCurrentUser.mockRejectedValue(new ApiError(0, "network_error", "Can't reach the server."));
    renderApp(<App />);
    expect(await screen.findByText("Can't reach the shop server")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("shows the dashboard with an honest empty state (no invented numbers)", async () => {
    auth.fetchCurrentUser.mockResolvedValue(OWNER);
    renderApp(<App />);
    expect(await screen.findByText("No shop data yet")).toBeInTheDocument();
    expect(await screen.findByText("Connected")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/₹\s?\d/);
  });
});

describe("role-based navigation", () => {
  it("shows owners all navigation sections including Audit History", async () => {
    auth.fetchCurrentUser.mockResolvedValue(OWNER);
    renderApp(<App />);
    const nav = await screen.findByRole("navigation", { name: "Main" });
    for (const label of ["Dashboard", "Quick Sales", "Products", "Suppliers", "Purchases", "Inventory", "Employees", "Expenses", "Cashbook", "Reports", "Users", "Audit History", "Settings"]) {
      expect(nav).toHaveTextContent(label);
    }
  });

  it("hides owner-only sections from staff", async () => {
    auth.fetchCurrentUser.mockResolvedValue(STAFF);
    renderApp(<App />);
    const nav = await screen.findByRole("navigation", { name: "Main" });
    expect(nav).toHaveTextContent("Quick Sales");
    for (const label of ["Suppliers", "Purchases", "Employees", "Reports", "Users", "Audit History", "Settings", "Expenses", "Cashbook"]) {
      expect(nav).not.toHaveTextContent(label);
    }
  });

  it("blocks staff who type an owner-only URL", async () => {
    auth.fetchCurrentUser.mockResolvedValue(STAFF);
    renderApp(<App />, "/users");
    expect(await screen.findByText("You don't have access to this page")).toBeInTheDocument();
  });

  it("opens the financial reports workspace for the owner", async () => {
    auth.fetchCurrentUser.mockResolvedValue(OWNER);
    renderApp(<App />, "/reports");
    expect(await screen.findByRole("heading", { name: "Reports" })).toBeInTheDocument();
  });
});

describe("login form", () => {
  beforeEach(() => {
    auth.fetchCurrentUser.mockRejectedValue(unauthorized());
  });

  it("keeps the button disabled until both fields are filled", async () => {
    renderApp(<App />, "/login");
    const button = await screen.findByRole("button", { name: "Sign in" });
    expect(button).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Username"), "owner");
    expect(button).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Password"), "pw");
    expect(button).toBeEnabled();
  });

  it("shows a clear message and clears the password on wrong credentials", async () => {
    auth.login.mockRejectedValue(new ApiError(400, "invalid_credentials", "Invalid username or password."));
    renderApp(<App />, "/login");
    await userEvent.type(await screen.findByLabelText("Username"), "owner");
    await userEvent.type(screen.getByLabelText("Password"), "wrong");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("username or password isn't right");
    expect(screen.getByLabelText("Password")).toHaveValue("");
  });

  it("tells the user how long to wait when throttled", async () => {
    auth.login.mockRejectedValue(new ApiError(429, "throttled", "Request was throttled.", { retry_after_seconds: 42 }));
    renderApp(<App />, "/login");
    await userEvent.type(await screen.findByLabelText("Username"), "owner");
    await userEvent.type(screen.getByLabelText("Password"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Wait 42 seconds");
  });

  it("opens the dashboard after a successful sign-in", async () => {
    auth.login.mockResolvedValue(OWNER);
    renderApp(<App />, "/login");
    await userEvent.type(await screen.findByLabelText("Username"), "owner");
    await userEvent.type(screen.getByLabelText("Password"), "correct-password");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(screen.getByText("No shop data yet")).toBeInTheDocument());
    expect(auth.login).toHaveBeenCalledWith("owner", "correct-password");
  });

  it("can reveal and hide the typed password", async () => {
    renderApp(<App />, "/login");
    const field = await screen.findByLabelText("Password");
    expect(field).toHaveAttribute("type", "password");
    await userEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(field).toHaveAttribute("type", "text");
  });
});

describe("sign out", () => {
  it("returns to the login screen", async () => {
    auth.fetchCurrentUser.mockResolvedValue(OWNER);
    auth.logout.mockResolvedValue(undefined);
    renderApp(<App />);
    await userEvent.click(await screen.findByRole("button", { name: /Salman Syed|S$/ }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Sign out" }));
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  });
});
