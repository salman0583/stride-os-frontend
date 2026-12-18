import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../app/App";
import { OWNER, renderApp, STAFF } from "../test/renderWithAuth";

vi.mock("../services/auth");
vi.mock("../services/inventory");
vi.mock("../services/products");

import * as authService from "../services/auth";
import * as inventoryService from "../services/inventory";
import * as productService from "../services/products";

const auth = vi.mocked(authService);
const inventory = vi.mocked(inventoryService);
const products = vi.mocked(productService);

const BALANCE = {
  id: "b1",
  variant_id: "v1",
  product_id: "p1",
  product_name: "Chelsea Boot",
  category_id: "c1",
  category_name: "Boots",
  brand_id: "br1",
  brand_name: "Red Tape",
  sku: "RT-CB-8-BRN",
  size: "8",
  colour: "Brown",
  default_price: "2499.00",
  qty_on_hand: 20,
  qty_damaged: 0,
  avg_unit_cost: "550.0000",
  stock_valuation: "11000.00",
  opening_stock_posted: true,
  last_movement_at: "2026-12-15T10:00:00Z",
  updated_at: "2026-12-15T10:00:00Z",
};

beforeEach(() => {
  vi.resetAllMocks();
  auth.fetchCurrentUser.mockResolvedValue(OWNER);
  products.fetchCategories.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
  products.fetchBrands.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
});

describe("Inventory workflows", () => {
  it("displays variant stock balance and weighted average cost", async () => {
    inventory.fetchStockBalances.mockResolvedValue({ count: 1, next: null, previous: null, results: [BALANCE] });
    renderApp(<App />, "/inventory");
    expect(await screen.findByText("RT-CB-8-BRN")).toBeInTheDocument();
    expect(screen.getByText("₹11,000.00")).toBeInTheDocument();
  });

  it("posts opening stock batch with confirmation", async () => {
    inventory.fetchOpeningStock.mockResolvedValue({
      summary: {
        total_variants: 1,
        entered_variants: 0,
        pending_variants: 1,
        total_opening_quantity: 0,
        total_opening_valuation: "0.00",
      },
      pending_variants: [
        {
          id: "v1",
          product_id: "p1",
          product_name: "Chelsea Boot",
          brand_name: "Red Tape",
          category_name: "Boots",
          sku: "RT-CB-8-BRN",
          size: "8",
          colour: "Brown",
          default_price: "2499.00",
        },
      ],
      entries: [],
    });
    inventory.postOpeningStock.mockResolvedValue({ entries: [] });

    renderApp(<App />, "/inventory/opening-stock");
    await userEvent.type(await screen.findByLabelText("Opening quantity for RT-CB-8-BRN"), "10");
    await userEvent.type(screen.getByLabelText("Opening unit cost for RT-CB-8-BRN"), "500.00");
    await userEvent.click(screen.getByRole("button", { name: /Review & Post/ }));
    expect(await screen.findByText("Confirm Opening Stock Posting")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Confirm post" }));

    expect(inventory.postOpeningStock).toHaveBeenCalledWith([
      expect.objectContaining({ variant: "v1", quantity: 10, unit_cost: "500.00" }),
    ]);
  });

  it("filters stock ledger and renders moving weighted average valuation", async () => {
    inventory.fetchStockLedger.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: "m1",
          product: "p1",
          product_name: "Chelsea Boot",
          brand_name: "Red Tape",
          variant: "v1",
          sku: "RT-CB-8-BRN",
          size: "8",
          colour: "Brown",
          movement_type: "PURCHASE_RECEIPT",
          qty_in: 10,
          qty_out: 0,
          qty_delta: 10,
          balance_after: 20,
          unit_cost: "600.0000",
          total_cost: "6000.00",
          avg_cost_after: "550.0000",
          reference_type: "PURCHASE_RECEIPT",
          reference_id: "r1",
          reversed_movement: null,
          is_reversed: false,
          reason: "PO-1",
          movement_date: "2026-12-15",
          created_by: "1",
          created_by_username: "syed",
          created_at: "2026-12-15T10:00:00Z",
        },
      ],
    });
    renderApp(<App />, "/inventory/ledger");
    expect(await screen.findByText("PURCHASE RECEIPT")).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Movement type"), "PURCHASE_RECEIPT");
    expect(inventory.fetchStockLedger).toHaveBeenCalledWith(
      expect.objectContaining({ movement_type: "PURCHASE_RECEIPT" }),
      expect.any(AbortSignal),
    );

    inventory.fetchStockValuation.mockResolvedValue({
      valuation_method: "MOVING_WEIGHTED_AVERAGE",
      total_quantity: 20,
      total_valuation: "11000.00",
      by_category: [{ category_id: "c1", category_name: "Boots", qty_on_hand: 20, stock_valuation: "11000.00" }],
      by_product: [
        { product_id: "p1", product_name: "Chelsea Boot", brand_name: "Red Tape", category_name: "Boots", qty_on_hand: 20, stock_valuation: "11000.00" },
      ],
      variants: [BALANCE],
    });
    renderApp(<App />, "/inventory/valuation");
    expect(await screen.findByText("Category-Level Valuation")).toBeInTheDocument();
    expect(screen.getAllByText("₹11,000.00").length).toBeGreaterThanOrEqual(1);
  });

  it("blocks staff from opening stock and valuation", async () => {
    auth.fetchCurrentUser.mockResolvedValue(STAFF);
    renderApp(<App />, "/inventory/opening-stock");
    expect(await screen.findByText("You don't have access to this page")).toBeInTheDocument();

    renderApp(<App />, "/inventory/valuation");
    expect(screen.getAllByText("You don't have access to this page").length).toBeGreaterThanOrEqual(1);
  });
});
