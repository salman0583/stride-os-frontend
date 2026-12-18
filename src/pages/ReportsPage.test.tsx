import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../app/App";
import { OWNER, renderApp, STAFF } from "../test/renderWithAuth";

vi.mock("../services/auth");
vi.mock("../services/health");
vi.mock("../services/shop");
vi.mock("../services/suppliers");
vi.mock("../services/reports");

import * as authService from "../services/auth";
import { fetchHealth } from "../services/health";
import * as reportsService from "../services/reports";
import { fetchPublicShopProfile } from "../services/shop";
import { fetchSuppliers } from "../services/suppliers";

const auth = vi.mocked(authService);
const reports = vi.mocked(reportsService);

beforeEach(() => {
  vi.resetAllMocks();
  auth.fetchCurrentUser.mockResolvedValue(OWNER);
  vi.mocked(fetchHealth).mockResolvedValue({
    status: "ok",
    checks: { database: "ok" },
    version: "0.1.0",
    timestamp: "2026-12-16T08:00:00Z",
  });
  vi.mocked(fetchPublicShopProfile).mockResolvedValue({
    shop_name: "STRIDE Demo Footwear",
    business_display_name: "STRIDE Demo Footwear",
    country: "India",
    currency: "INR",
    currency_symbol: "₹",
    timezone: "Asia/Kolkata",
    business_logo: "",
  });
  vi.mocked(fetchSuppliers).mockResolvedValue({
    count: 1,
    next: null,
    previous: null,
    results: [
      {
        id: "sup-1",
        name: "QA Bharat Distributors",
        contact_person: "Ramesh",
        phone: "9000010001",
        email: "",
        address: "Agra",
        gstin: "",
        notes: "",
        is_active: true,
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-01T00:00:00Z",
      },
    ],
  });
  reports.fetchBusinessDashboard.mockResolvedValue({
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
      gross_sales: "12000.00",
      discounts: "500.00",
      returns_refund: "0.00",
      sales: "11500.00",
      transactions: 4,
      cash_collections: "6500.00",
      upi_collections: "5000.00",
      expenses: "1200.00",
      gross_profit: "4800.00",
    },
    monthly: {
      sales: "85000.00",
      gross_sales: "88000.00",
      discounts: "3000.00",
      returns: "0.00",
      cogs: "49000.00",
      gross_profit: "36000.00",
      expenses: "19000.00",
      operating_profit: "17000.00",
    },
    inventory: {
      total_products: 32,
      total_variants: 90,
      total_pairs_on_hand: 420,
      total_damaged_qty: 2,
      low_stock_threshold: 3,
      low_stock_count: 1,
      low_stock_items: [
        { variant_id: "v-1", sku: "QA-US-01-7-WHT", product_name: "Men's Casual Sneakers", size: "7", colour: "White", qty_on_hand: 2 },
      ],
      current_valuation: "310000.00",
    },
    best_selling_products: [
      { product_id: "p-1", product_name: "Men's Casual Sneakers", net_pairs_sold: 14, sales_revenue: "24900.00" },
    ],
    recent_transactions: [
      { id: "s-1", type: "SALE", reference: "SAL-20261216-0001", date: "2026-12-16", created_at: "2026-12-16T10:00:00Z", description: "Walk-in", amount: "2999.00", status: "POSTED" },
    ],
    calculation_notes: ["Computed directly from persisted database records."],
  });
  reports.fetchProfitAndLossReport.mockResolvedValue({
    period: { date_from: "2026-11-17", date_to: "2026-12-16" },
    revenue: { gross_sales: "90000.00", discounts: "3000.00", sales_returns: "2000.00", net_sales: "85000.00", transaction_count: 35, return_count: 1 },
    cost: { sales_cogs: "50000.00", restocked_returns_cogs_credit: "1000.00", net_cogs: "49000.00" },
    gross_profit: "36000.00",
    gross_margin_percent: "42.35",
    operating_expenses: {
      by_group: [
        { group: "RENT", label: "Rent", amount: "10000.00" },
        { group: "SALARIES", label: "Salaries", amount: "9000.00" },
      ],
      total_operating_expenses: "19000.00",
      posted_expense_count: 4,
    },
    net_operating_profit: "17000.00",
    operating_margin_percent: "20.00",
    non_pl_distinctions: {
      purchases_total: "65000.00",
      current_inventory_valuation: "310000.00",
      supplier_payments: "40000.00",
      owner_capital_introduced: "50000.00",
      owner_drawings: "5000.00",
      account_transfers: "12000.00",
      cash_balance: "28000.00",
      upi_balance: "65000.00",
      bank_balance: "40000.00",
    },
    calculation_notes: ["Owner capital, drawings, and transfers are excluded from P&L."],
  });
  reports.fetchSalesReport.mockResolvedValue({
    period: { mode: "daily", date_from: "2026-11-17", date_to: "2026-12-16" },
    summary: {
      gross_sales: "90000.00",
      item_discounts: "1000.00",
      bill_discounts: "2000.00",
      total_discounts: "3000.00",
      total_billed: "87000.00",
      returns_refund: "2000.00",
      net_sales: "85000.00",
      net_cogs: "49000.00",
      gross_profit: "36000.00",
      cash_collections: "45000.00",
      upi_collections: "42000.00",
      transaction_count: 35,
      return_count: 1,
      pairs_sold: 48,
      pairs_returned: 1,
      net_pairs_sold: 47,
    },
    trend: [],
    by_product: [],
    by_category: [],
    by_brand: [],
    by_size: [{ size: "8", pairs_sold: 20, net_billed: "36000.00" }],
    by_payment_method: [],
    discounts: { item_discounts: "1000.00", bill_discounts: "2000.00", total_discounts: "3000.00", discounted_bills_count: 3, bills: [] },
    returns: { return_count: 1, pairs_returned: 1, restockable_pairs: 1, damaged_pairs: 0, total_refund: "2000.00", cash_refund: "2000.00", upi_refund: "0.00", rows: [] },
  });
  reports.downloadReportFile.mockResolvedValue();
});

describe("Milestone 6 Dashboard and Reports", () => {
  it("renders populated live business KPIs on the Dashboard", async () => {
    renderApp(<App />, "/");
    expect(await screen.findByText("Today's Net Sales")).toBeInTheDocument();
    expect(screen.getByText("₹11,500.00")).toBeInTheDocument();
    expect(screen.getByText("Operating Profit")).toBeInTheDocument();
    expect(screen.getByText("₹17,000.00")).toBeInTheDocument();
    expect(screen.getByText("Best-Selling Products (Period)")).toBeInTheDocument();
    expect(screen.getByText("QA-US-01-7-WHT")).toBeInTheDocument();
    expect(screen.getByText("SAL-20261216-0001")).toBeInTheDocument();
  });

  it("renders Profit & Loss, switches to Sales tab, and triggers Excel/PDF export", async () => {
    renderApp(<App />, "/reports");
    expect(await screen.findByText("Income Statement (P&L)")).toBeInTheDocument();
    expect(screen.getByText("Non-P&L Balance Sheet & Cash Items")).toBeInTheDocument();
    expect(screen.getAllByText("₹17,000.00").length).toBeGreaterThanOrEqual(1);

    await userEvent.click(screen.getByRole("button", { name: "Export Excel (.xlsx)" }));
    await waitFor(() => {
      expect(reports.downloadReportFile).toHaveBeenCalledWith(
        "profit-and-loss",
        "xlsx",
        expect.objectContaining({ date_from: expect.any(String), date_to: expect.any(String) }),
      );
    });

    await userEvent.click(screen.getByRole("tab", { name: "Sales Reports" }));
    expect(await screen.findByText(/Sales Trend/)).toBeInTheDocument();
    expect(screen.getByText("Size 8")).toBeInTheDocument();
  });

  it("blocks unauthorized staff from /reports", async () => {
    auth.fetchCurrentUser.mockResolvedValue(STAFF);
    renderApp(<App />, "/reports");
    expect(await screen.findByText("You don't have access to this page")).toBeInTheDocument();
  });
});
