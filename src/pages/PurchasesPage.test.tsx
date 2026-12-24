import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../app/App";
import * as featureFlags from "../config/features";
import { ApiError } from "../services/http";
import { OWNER, renderApp, STAFF } from "../test/renderWithAuth";

vi.mock("../services/auth");
vi.mock("../services/purchases");
vi.mock("../services/products");
vi.mock("../services/suppliers");

import * as authService from "../services/auth";
import * as productService from "../services/products";
import * as purchaseService from "../services/purchases";
import * as supplierService from "../services/suppliers";

const auth = vi.mocked(authService);
const purchases = vi.mocked(purchaseService);
const products = vi.mocked(productService);
const suppliers = vi.mocked(supplierService);

const SAMPLE_PURCHASE = {
  id: "po-1",
  purchase_number: "PO-20261215-0001",
  supplier: "s1",
  supplier_name: "ABC Footwear",
  supplier_invoice_number: "INV-101",
  purchase_date: "2026-12-15",
  expected_arrival_date: null,
  notes: "",
  status: "PARTIALLY_RECEIVED" as const,
  subtotal: "10000.00",
  discount_amount: "0.00",
  freight_cost: "0.00",
  other_landed_cost: "0.00",
  total_cost: "10000.00",
  total_ordered_qty: 20,
  total_received_qty: 12,
  total_pending_qty: 8,
  created_by_username: "syed",
  created_at: "",
  updated_at: "",
  items: [
    {
      id: "pi-1",
      product: "p1",
      product_name: "Casual Shoe",
      brand_name: "Woodland",
      variant: "v1",
      sku: "WL-CS-8-BLK",
      size: "8",
      colour: "Black",
      ordered_qty: 20,
      received_qty: 12,
      pending_qty: 8,
      unit_cost: "500.0000",
      line_discount: "0.00",
      allocated_landed_cost: "0.00",
      landed_unit_cost: "500.0000",
      line_total: "10000.00",
    },
  ],
  receipts: [],
};

beforeEach(() => {
  vi.resetAllMocks();
  auth.fetchCurrentUser.mockResolvedValue(OWNER);
});

describe("Purchases workflows", () => {
  it("lists purchases with pending quantities and handles search/error", async () => {
    purchases.fetchPurchases.mockRejectedValueOnce(new ApiError(500, "server_error", "DB down"));
    renderApp(<App />, "/purchases");
    expect(await screen.findByText("Couldn't load purchases")).toBeInTheDocument();

    purchases.fetchPurchases.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [SAMPLE_PURCHASE],
    });
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("PO-20261215-0001")).toBeInTheDocument();
    expect(screen.getByText(/8 pending/)).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("Search purchases"), "ABC");
    expect(purchases.fetchPurchases).toHaveBeenCalledWith(expect.objectContaining({ search: "ABC" }), expect.any(AbortSignal));
  });

  it("creates a purchase with variant selection", async () => {
    suppliers.fetchSuppliers.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: "s1",
          name: "ABC Footwear",
          contact_person: "",
          phone: "",
          email: "",
          address: "",
          gstin: "",
          notes: "",
          is_active: true,
          created_at: "",
          updated_at: "",
        },
      ],
    });
    products.fetchProducts.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: "p1",
          name: "Casual Shoe",
          style_code: "",
          category: "c1",
          category_name: "Casual",
          brand: "b1",
          brand_name: "Woodland",
          description: "",
          is_active: true,
          variants: [
            {
              id: "v1",
              sku: "WL-CS-8-BLK",
              size: "8",
              colour: "Black",
              default_price: "2200.00",
              mrp: null,
              barcode: "",
              is_active: true,
            },
          ],
          created_at: "",
          updated_at: "",
        },
      ],
    });
    purchases.createPurchase.mockResolvedValue(SAMPLE_PURCHASE);
    purchases.fetchPurchases.mockResolvedValue({ count: 1, next: null, previous: null, results: [SAMPLE_PURCHASE] });

    renderApp(<App />, "/purchases/new");
    expect(await screen.findByRole("heading", { name: "Create Purchase" })).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("Qty"));
    await userEvent.type(screen.getByLabelText("Qty"), "10");
    await userEvent.clear(screen.getByLabelText("Unit Cost (₹)"));
    await userEvent.type(screen.getByLabelText("Unit Cost (₹)"), "500.00");
    await userEvent.click(screen.getByRole("button", { name: "Save draft purchase" }));

    expect(purchases.createPurchase).toHaveBeenCalledWith(
      expect.objectContaining({
        supplier: "s1",
        items: [expect.objectContaining({ variant: "v1", ordered_qty: 10, unit_cost: "500.00" })],
      }),
    );
  });

  it("supports partial stock receiving with confirmation", async () => {
    purchases.fetchPurchase.mockResolvedValue(SAMPLE_PURCHASE);
    purchases.receivePurchase.mockResolvedValue({
      id: "r1",
      purchase: "po-1",
      receipt_date: "2026-12-15",
      supplier_invoice_number: "INV-101",
      notes: "",
      received_by_username: "syed",
      created_at: "",
      items: [],
    });
    purchases.fetchPurchases.mockResolvedValue({ count: 1, next: null, previous: null, results: [SAMPLE_PURCHASE] });

    renderApp(<App />, "/purchases/po-1/receive");
    const qtyInput = await screen.findByLabelText("Receive quantity for WL-CS-8-BLK");
    expect(qtyInput).toHaveValue(8);
    await userEvent.clear(qtyInput);
    await userEvent.type(qtyInput, "5");
    await userEvent.click(screen.getByRole("button", { name: "Post stock receipt" }));
    expect(await screen.findByText(/remaining pending: 3/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Confirm receive" }));

    expect(purchases.receivePurchase).toHaveBeenCalledWith(
      "po-1",
      expect.objectContaining({
        items: [{ purchase_item: "pi-1", quantity_received: 5 }],
      }),
    );
  });

  it("blocks staff from accessing purchases", async () => {
    auth.fetchCurrentUser.mockResolvedValue(STAFF);
    renderApp(<App />, "/purchases");
    expect(await screen.findByText("You don't have access to this page")).toBeInTheDocument();
  });

  it("hides barcode scanner UI on Purchase Receiving by default while preserving manual receiving", async () => {
    purchases.fetchPurchase.mockResolvedValue(SAMPLE_PURCHASE);

    renderApp(<App />, "/purchases/po-1/receive");
    const qtyInput = await screen.findByLabelText("Receive quantity for WL-CS-8-BLK");
    expect(qtyInput).toHaveValue(8);
    expect(screen.queryByLabelText("Scan box barcode (EAN-13 / UPC-A)")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Match Barcode" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reset Qtys to 0" })).not.toBeInTheDocument();
  });

  it("scans mapped barcode on purchase receiving and flags off-PO or unknown barcodes", async () => {
    vi.spyOn(featureFlags, "isBarcodeScannerEnabled").mockReturnValue(true);
    const user = userEvent.setup();
    const PO_WITH_BARCODE = {
      ...SAMPLE_PURCHASE,
      items: [{ ...SAMPLE_PURCHASE.items[0], barcode: "8901234567890" }],
    };
    purchases.fetchPurchase.mockResolvedValue(PO_WITH_BARCODE);

    renderApp(<App />, "/purchases/po-1/receive");
    const qtyInput = await screen.findByLabelText("Receive quantity for WL-CS-8-BLK");
    await user.click(screen.getByRole("button", { name: "Reset Qtys to 0" }));
    expect(qtyInput).toHaveValue(0);

    const scanInput = screen.getByLabelText("Scan box barcode (EAN-13 / UPC-A)");
    await user.type(scanInput, "8901234567890{Enter}");
    expect(qtyInput).toHaveValue(1);
    expect(await screen.findByText(/Receive Now: 1 \/ 8 pending/)).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Confirm Stock Receipt" })).not.toBeInTheDocument();

    // Unknown barcode
    products.fetchVariants.mockResolvedValueOnce({ count: 0, next: null, previous: null, results: [] });
    await user.type(scanInput, "9999999999999{Enter}");
    expect(await screen.findByText(/not registered to any product variant yet/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Associate Barcode" })).toBeInTheDocument();

    // Barcode belonging to another registered variant not on this PO
    products.fetchVariants.mockResolvedValueOnce({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: "v-other",
          product: "p2",
          product_name: "Trail Boot",
          brand_name: "Woodland",
          sku: "WL-TB-9-BRN",
          size: "9",
          colour: "Brown",
          default_price: "3499.00",
          mrp: null,
          barcode: "012345678905",
          is_active: true,
          created_at: "",
          updated_at: "",
        },
      ],
    });
    await user.type(scanInput, "012345678905{Enter}");
    expect(await screen.findByText(/which is not on this purchase/)).toBeInTheDocument();

    // Clicking Match Barcode while input is empty focuses input and shows guidance
    await user.click(screen.getByRole("button", { name: "Match Barcode" }));
    expect(scanInput).toHaveFocus();
    expect(await screen.findByText(/Scanner input focused/)).toBeInTheDocument();
  });
});
