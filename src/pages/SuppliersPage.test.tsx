import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../app/App";
import { OWNER, renderApp, STAFF } from "../test/renderWithAuth";

vi.mock("../services/auth");
vi.mock("../services/suppliers");

import * as authService from "../services/auth";
import * as supplierService from "../services/suppliers";

const auth = vi.mocked(authService);
const suppliers = vi.mocked(supplierService);

const SAMPLE_SUPPLIER = {
  id: "s1",
  name: "Agra Footwear Wholesale",
  contact_person: "Ramesh",
  phone: "+91 98111 22334",
  email: "",
  address: "Agra",
  gstin: "09AAACH7409R1ZZ",
  notes: "",
  is_active: true,
  created_at: "",
  updated_at: "",
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe("SuppliersPage", () => {
  it("lists suppliers, creates a supplier, and confirms deactivation", async () => {
    auth.fetchCurrentUser.mockResolvedValue(OWNER);
    suppliers.fetchSuppliers.mockResolvedValue({ count: 1, next: null, previous: null, results: [SAMPLE_SUPPLIER] });
    suppliers.createSupplier.mockResolvedValue({ ...SAMPLE_SUPPLIER, id: "s2", name: "Delhi Shoes Hub" });
    suppliers.updateSupplier.mockResolvedValue({ ...SAMPLE_SUPPLIER, is_active: false });

    renderApp(<App />, "/suppliers");
    expect(await screen.findByText("Agra Footwear Wholesale")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Add Supplier" }));
    await userEvent.type(screen.getByLabelText(/Supplier name/), "Delhi Shoes Hub");
    await userEvent.click(screen.getByRole("button", { name: "Save supplier" }));
    expect(await screen.findByText("Supplier 'Delhi Shoes Hub' added.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Deactivate" }));
    expect(await screen.findByText("Deactivate Agra Footwear Wholesale?")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Confirm deactivate" }));
    expect(suppliers.updateSupplier).toHaveBeenCalledWith("s1", { is_active: false });
  });

  it("blocks staff from viewing suppliers page", async () => {
    auth.fetchCurrentUser.mockResolvedValue(STAFF);
    renderApp(<App />, "/suppliers");
    expect(await screen.findByText("You don't have access to this page")).toBeInTheDocument();
  });
});
