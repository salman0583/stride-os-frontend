import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../app/App";
import { OWNER, renderApp, STAFF } from "../test/renderWithAuth";

vi.mock("../services/auth");
vi.mock("../services/products");

import * as authService from "../services/auth";
import * as productService from "../services/products";

const auth = vi.mocked(authService);
const products = vi.mocked(productService);

const CAT = { id: "c1", name: "Running Shoes", description: "", is_active: true, created_at: "", updated_at: "" };
const BRAND = { id: "b1", name: "Campus", is_active: true, created_at: "", updated_at: "" };
const PRODUCT = {
  id: "p1",
  name: "Nitro Runner",
  style_code: "NR-01",
  category: "c1",
  category_name: "Running Shoes",
  brand: "b1",
  brand_name: "Campus",
  description: "",
  is_active: true,
  variants: [
    {
      id: "v1",
      sku: "CAM-NR01-8-BLK",
      size: "8",
      colour: "Black",
      default_price: "1499.00",
      mrp: "1799.00",
      barcode: "",
      is_active: true,
    },
  ],
  created_at: "",
  updated_at: "",
};

beforeEach(() => {
  vi.resetAllMocks();
  products.fetchCategories.mockResolvedValue({ count: 1, next: null, previous: null, results: [CAT] });
  products.fetchBrands.mockResolvedValue({ count: 1, next: null, previous: null, results: [BRAND] });
  products.fetchProducts.mockResolvedValue({ count: 1, next: null, previous: null, results: [PRODUCT] });
});

describe("ProductsPage", () => {
  it("shows catalog and lets owner add a variant", async () => {
    auth.fetchCurrentUser.mockResolvedValue(OWNER);
    products.createVariant.mockResolvedValue({
      id: "v2",
      product: "p1",
      product_name: "Nitro Runner",
      brand_name: "Campus",
      sku: "CAM-NR01-9-BLU",
      size: "9",
      colour: "Blue",
      default_price: "1599.00",
      mrp: null,
      barcode: "",
      is_active: true,
      created_at: "",
      updated_at: "",
    });

    renderApp(<App />, "/products");
    expect(await screen.findByText("Nitro Runner")).toBeInTheDocument();
    expect(screen.getAllByText("Campus").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("CAM-NR01-8-BLK").length).toBeGreaterThanOrEqual(1);

    await userEvent.click(screen.getByRole("button", { name: "Add Variant" }));
    await userEvent.type(screen.getByLabelText(/^SKU/), "cam-nr01-9-blu");
    await userEvent.type(screen.getByLabelText(/^Size/), "9");
    await userEvent.type(screen.getByLabelText(/^Colour/), "Blue");
    await userEvent.type(screen.getByLabelText(/Selling price/), "1599.00");
    await userEvent.click(screen.getByRole("button", { name: "Save variant" }));

    expect(await screen.findByText("Variant 'CAM-NR01-9-BLU' added.")).toBeInTheDocument();
    expect(products.createVariant).toHaveBeenCalledWith(
      expect.objectContaining({ product: "p1", sku: "CAM-NR01-9-BLU", size: "9", colour: "Blue", default_price: "1599.00" }),
    );
  });

  it("confirms destructive product deactivation via contextual action menu", async () => {
    auth.fetchCurrentUser.mockResolvedValue(OWNER);
    products.updateProduct.mockResolvedValue({ ...PRODUCT, is_active: false });

    renderApp(<App />, "/products");
    expect(await screen.findByText("Nitro Runner")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Actions for Nitro Runner" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Deactivate Product" }));
    expect(await screen.findByText("Deactivate Nitro Runner?")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Deactivate Product" }));
    expect(products.updateProduct).toHaveBeenCalledWith("p1", { is_active: false });
  });

  it("allows staff to view catalog but hides management buttons", async () => {
    auth.fetchCurrentUser.mockResolvedValue(STAFF);
    renderApp(<App />, "/products");
    expect(await screen.findByText("Nitro Runner")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add Product" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add Variant" })).not.toBeInTheDocument();
  });

  it("lets owner save and view a manufacturer barcode on a variant", async () => {
    auth.fetchCurrentUser.mockResolvedValue(OWNER);
    products.fetchProducts.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          ...PRODUCT,
          variants: [{ ...PRODUCT.variants[0], barcode: "8901234567890" }],
        },
      ],
    });
    products.createVariant.mockResolvedValue({
      id: "v2",
      product: "p1",
      product_name: "Nitro Runner",
      brand_name: "Campus",
      sku: "CAM-NR01-9-BLK",
      size: "9",
      colour: "Black",
      default_price: "1499.00",
      mrp: null,
      barcode: "012345678905",
      is_active: true,
      created_at: "",
      updated_at: "",
    });

    renderApp(<App />, "/products");
    expect((await screen.findAllByText("Barcode: 8901234567890")).length).toBeGreaterThanOrEqual(1);

    await userEvent.click(screen.getByRole("button", { name: "Add Variant" }));
    await userEvent.type(screen.getByLabelText(/^SKU/), "CAM-NR01-9-BLK");
    await userEvent.type(screen.getByLabelText(/^Size/), "9");
    await userEvent.type(screen.getByLabelText(/^Colour/), "Black");
    await userEvent.type(screen.getByLabelText(/Selling price/), "1499.00");
    await userEvent.type(screen.getByLabelText(/Manufacturer barcode/), "012345678905");
    await userEvent.click(screen.getByRole("button", { name: "Save variant" }));

    expect(await screen.findByText("Variant 'CAM-NR01-9-BLK' added.")).toBeInTheDocument();
    expect(products.createVariant).toHaveBeenCalledWith(
      expect.objectContaining({
        sku: "CAM-NR01-9-BLK",
        barcode: "012345678905",
      }),
    );
  });
});
