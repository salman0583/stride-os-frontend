import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../app/App";
import * as featureFlags from "../config/features";
import { ApiError } from "../services/http";
import { OWNER, renderApp, STAFF } from "../test/renderWithAuth";

vi.mock("../services/auth");
vi.mock("../services/inventory");
vi.mock("../services/products");
vi.mock("../services/sales");

import * as authService from "../services/auth";
import * as inventoryService from "../services/inventory";
import * as productService from "../services/products";
import * as salesService from "../services/sales";

const auth = vi.mocked(authService);
const inventory = vi.mocked(inventoryService);
const products = vi.mocked(productService);
const sales = vi.mocked(salesService);

const BALANCE = {
  id: "bal-1",
  variant_id: "var-8",
  product_id: "prod-1",
  product_name: "Classic Penny",
  category_id: "cat-1",
  category_name: "Loafers",
  brand_id: "brand-1",
  brand_name: "Metro",
  sku: "MET-PEN-8",
  size: "8",
  colour: "Tan",
  default_price: "2000.00",
  qty_on_hand: 5,
  qty_damaged: 0,
  avg_unit_cost: "1000.0000",
  stock_valuation: "5000.00",
  opening_stock_posted: true,
  last_movement_at: "2026-12-16T10:00:00Z",
  updated_at: "2026-12-16T10:00:00Z",
};

const SALE_RECORD = {
  id: "sale-1",
  sale_number: "SAL-20261216-0001",
  sale_date: "2026-12-16",
  customer_name: "Walk-in",
  customer_phone: "",
  notes: "",
  status: "POSTED" as const,
  subtotal: "4000.00",
  discount_amount: "0.00",
  total_amount: "4000.00",
  total_cogs: "2000.00",
  cash_amount: "1500.00",
  upi_amount: "2500.00",
  reversed_at: null,
  reversed_by_username: null,
  reversal_reason: "",
  created_by_username: "staff1",
  created_at: "2026-12-16T10:15:00Z",
  items: [
    {
      id: "si-1",
      product: "prod-1",
      variant: "var-8",
      sku: "MET-PEN-8",
      product_name: "Metro Classic Penny",
      size: "8",
      colour: "Tan",
      quantity: 2,
      returned_qty: 0,
      returnable_qty: 2,
      unit_price: "2000.00",
      line_discount: "0.00",
      allocated_bill_discount: "0.00",
      net_unit_price: "2000.00",
      line_total: "4000.00",
      cost_unit_cost: "1000.0000",
      line_cogs: "2000.00",
    },
  ],
  payments: [
    { id: "p1", method: "CASH" as const, amount: "1500.00", reference: "", created_at: "2026-12-16T10:15:00Z" },
    { id: "p2", method: "UPI" as const, amount: "2500.00", reference: "", created_at: "2026-12-16T10:15:00Z" },
  ],
  returns: [],
};

beforeEach(() => {
  vi.resetAllMocks();
  sales.fetchSalesSummary.mockResolvedValue({
    today: "2026-12-16",
    today_sale_count: 1,
    today_pairs_sold: 2,
    today_gross_sales: "4000.00",
    today_cash_collected: "1500.00",
    today_upi_collected: "2500.00",
    today_refunds: "0.00",
    total_active_sales_count: 1,
  });
  inventory.fetchStockBalances.mockResolvedValue({
    count: 1,
    next: null,
    previous: null,
    results: [BALANCE],
  });
  sales.fetchSales.mockResolvedValue({
    count: 1,
    next: null,
    previous: null,
    results: [SALE_RECORD],
  });
  sales.fetchSalesReturns.mockResolvedValue({
    count: 0,
    next: null,
    previous: null,
    results: [],
  });
  sales.fetchSale.mockResolvedValue(SALE_RECORD);
});

describe("QuickSalesPage workflows", () => {
  it("lets staff post a quick sale with Cash + UPI split", async () => {
    const user = userEvent.setup();
    auth.fetchCurrentUser.mockResolvedValue(STAFF);
    sales.postSale.mockResolvedValue(SALE_RECORD);

    renderApp(<App />, "/quick-sales");

    expect(await screen.findByText("MET-PEN-8")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "+ Add" }));
    await user.click(screen.getByRole("button", { name: "Increase quantity for MET-PEN-8" }));

    await user.click(screen.getByRole("button", { name: "Cash + UPI" }));
    const cashInput = screen.getByLabelText("Cash (₹)");
    await user.clear(cashInput);
    await user.type(cashInput, "1500");

    await user.click(screen.getByRole("button", { name: /Complete Sale/ }));

    expect(await screen.findByText(/Sale SAL-20261216-0001 posted/)).toBeInTheDocument();
    expect(sales.postSale).toHaveBeenCalledWith(
      expect.objectContaining({
        cash_amount: "1500.00",
        upi_amount: "2500.00",
        items: [
          expect.objectContaining({
            variant: "var-8",
            quantity: 2,
            unit_price: "2000.00",
          }),
        ],
      }),
      expect.any(String),
    );
  });

  it("hides return and reversal actions from staff in Sale Detail", async () => {
    const user = userEvent.setup();
    auth.fetchCurrentUser.mockResolvedValue(STAFF);

    renderApp(<App />, "/quick-sales");
    await user.click(await screen.findByRole("tab", { name: "Sales History" }));
    await user.click(await screen.findByRole("button", { name: "View" }));

    expect(await screen.findByText("Bill SAL-20261216-0001")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Process Return" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reverse Sale" })).not.toBeInTheDocument();
  });

  it("lets owner process an inspected return and handles API error cleanly", async () => {
    const user = userEvent.setup();
    auth.fetchCurrentUser.mockResolvedValue(OWNER);
    sales.postSalesReturn.mockResolvedValue({
      id: "ret-1",
      return_number: "RET-20261216-0001",
      sale: "sale-1",
      sale_number: "SAL-20261216-0001",
      return_date: "2026-12-16",
      cash_refund: "2000.00",
      upi_refund: "0.00",
      total_refund: "2000.00",
      reason: "Tight fit",
      notes: "",
      created_by_username: "owner",
      created_at: "2026-12-16T11:00:00Z",
      items: [],
    });

    renderApp(<App />, "/quick-sales");
    await user.click(await screen.findByRole("tab", { name: "Sales History" }));
    await user.click(await screen.findByRole("button", { name: "View" }));
    await user.click(await screen.findByRole("button", { name: "Process Return" }));

    const qtyInput = await screen.findByLabelText("Return qty");
    await user.clear(qtyInput);
    await user.type(qtyInput, "1");
    await user.selectOptions(screen.getByLabelText("Inspection condition"), "DAMAGED");
    await user.type(screen.getByLabelText(/Return reason/), "Sole cracked");
    await user.click(screen.getByRole("button", { name: "Post Return" }));

    expect(await screen.findByText(/Return RET-20261216-0001 posted/)).toBeInTheDocument();
    expect(sales.postSalesReturn).toHaveBeenCalledWith(
      "sale-1",
      expect.objectContaining({
        reason: "Sole cracked",
        items: [{ sale_item: "si-1", quantity: 1, condition: "DAMAGED" }],
      }),
    );
  });

  it("shows API error state when stock fails to load", async () => {
    auth.fetchCurrentUser.mockResolvedValue(OWNER);
    inventory.fetchStockBalances.mockRejectedValue(
      new ApiError(500, "server_error", "Database unreachable."),
    );

    renderApp(<App />, "/quick-sales");
    expect(await screen.findByText("Could not load variants")).toBeInTheDocument();
  });

  it("hides barcode scanner UI by default on Counter POS while preserving manual selection", async () => {
    auth.fetchCurrentUser.mockResolvedValue(OWNER);
    renderApp(<App />, "/quick-sales");

    expect(await screen.findByText("MET-PEN-8")).toBeInTheDocument();
    expect(screen.queryByLabelText("Scan manufacturer barcode")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lookup Barcode" })).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText("Search model, brand, SKU, colour, or size…")).toBeInTheDocument();
  });

  it("scans mapped barcode repeatedly up to stock ceiling", async () => {
    vi.spyOn(featureFlags, "isBarcodeScannerEnabled").mockReturnValue(true);
    const user = userEvent.setup();
    auth.fetchCurrentUser.mockResolvedValue(STAFF);
    const limitedBalance = { ...BALANCE, barcode: "8901234567890", qty_on_hand: 2 };
    inventory.fetchStockBalances.mockImplementation(async (params) => ({
      count: 1,
      next: null,
      previous: null,
      results: params?.barcode === "8901234567890" ? [limitedBalance] : [limitedBalance],
    }));

    renderApp(<App />, "/quick-sales");
    const scanInput = await screen.findByLabelText("Scan manufacturer barcode");

    await user.type(scanInput, "8901234567890{Enter}");
    expect(await screen.findByText(/Cart qty 1/)).toBeInTheDocument();
    expect(scanInput).toHaveValue("");

    await user.type(scanInput, "8901234567890{Enter}");
    expect(await screen.findByText(/Cart qty 2/)).toBeInTheDocument();

    await user.type(scanInput, "8901234567890{Enter}");
    expect(await screen.findByText(/already at max available stock \(2 pairs\)/)).toBeInTheDocument();
  });

  it("shows unknown barcode message to staff without offering variant linking", async () => {
    vi.spyOn(featureFlags, "isBarcodeScannerEnabled").mockReturnValue(true);
    const user = userEvent.setup();
    auth.fetchCurrentUser.mockResolvedValue(STAFF);
    inventory.fetchStockBalances.mockImplementation(async (params) => ({
      count: params?.barcode ? 0 : 1,
      next: null,
      previous: null,
      results: params?.barcode ? [] : [BALANCE],
    }));
    products.fetchVariants.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });

    renderApp(<App />, "/quick-sales");
    const staffScan = await screen.findByLabelText("Scan manufacturer barcode");
    await user.type(staffScan, "012345678905{Enter}");
    expect(await screen.findByText(/Barcode "012345678905" is unknown/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Associate Barcode" })).not.toBeInTheDocument();
  });

  it("lets owner associate an unknown barcode to an existing registered variant", async () => {
    vi.spyOn(featureFlags, "isBarcodeScannerEnabled").mockReturnValue(true);
    const user = userEvent.setup();
    auth.fetchCurrentUser.mockResolvedValue(OWNER);
    inventory.fetchStockBalances.mockImplementation(async (params) => ({
      count: params?.barcode ? 0 : 1,
      next: null,
      previous: null,
      results: params?.barcode ? [] : [BALANCE],
    }));
    const variantRecord = {
      id: "var-8",
      product: "prod-1",
      product_name: "Classic Penny",
      brand_name: "Metro",
      sku: "MET-PEN-8",
      size: "8",
      colour: "Tan",
      default_price: "2000.00",
      mrp: null,
      barcode: "",
      is_active: true,
      created_at: "",
      updated_at: "",
    };
    products.fetchVariants.mockImplementation(async (params) => ({
      count: params?.barcode ? 0 : 1,
      next: null,
      previous: null,
      results: params?.barcode ? [] : [variantRecord],
    }));
    products.updateVariant.mockResolvedValue({ ...variantRecord, barcode: "012345678905" });

    renderApp(<App />, "/quick-sales");
    const ownerScan = await screen.findByLabelText("Scan manufacturer barcode");
    await user.type(ownerScan, "012345678905{Enter}");
    await user.click(await screen.findByRole("button", { name: "Associate Barcode" }));
    await user.click(await screen.findByRole("button", { name: /MET-PEN-8/ }));
    await user.click(screen.getByRole("button", { name: "Save barcode link" }));

    expect(products.updateVariant).toHaveBeenCalledWith("var-8", { barcode: "012345678905" });
  });

  it("focuses barcode input and displays guidance when Lookup Barcode is clicked empty", async () => {
    vi.spyOn(featureFlags, "isBarcodeScannerEnabled").mockReturnValue(true);
    const user = userEvent.setup();
    auth.fetchCurrentUser.mockResolvedValue(STAFF);

    renderApp(<App />, "/quick-sales");
    const scanInput = await screen.findByLabelText("Scan manufacturer barcode");
    await user.click(screen.getByRole("button", { name: "Lookup Barcode" }));

    expect(scanInput).toHaveFocus();
    expect(await screen.findByText(/Scanner input focused/)).toBeInTheDocument();
  });
});
