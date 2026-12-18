import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../app/App";
import { ApiError } from "../services/http";
import { OWNER, renderApp, STAFF } from "../test/renderWithAuth";

vi.mock("../services/auth");
vi.mock("../services/shop");

import * as authService from "../services/auth";
import * as shopService from "../services/shop";

const auth = vi.mocked(authService);
const shop = vi.mocked(shopService);

const SAMPLE_SETTINGS = {
  id: "s-1",
  shop_name: "Salman Footwear",
  business_display_name: "Salman Footwear & Co",
  owner_name: "Syed Salman",
  shop_phone: "+91 98765 43210",
  email: "",
  address: "",
  country: "India",
  currency: "INR",
  currency_symbol: "₹",
  timezone: "Asia/Kolkata",
  gstin: "",
  business_logo: "",
  updated_by_username: "syed",
  created_at: "2026-12-15T06:00:00Z",
  updated_at: "2026-12-15T06:00:00Z",
};

beforeEach(() => {
  vi.resetAllMocks();
  auth.fetchCurrentUser.mockResolvedValue(OWNER);
});

describe("ShopSettingsPage", () => {
  it("loads and saves shop settings", async () => {
    shop.fetchShopSettings.mockResolvedValue(SAMPLE_SETTINGS);
    shop.saveShopSettings.mockResolvedValue({ ...SAMPLE_SETTINGS, shop_name: "Salman Shoes" });

    renderApp(<App />, "/settings");
    const nameInput = await screen.findByLabelText(/Shop name/);
    expect(nameInput).toHaveValue("Salman Footwear");

    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, "Salman Shoes");
    await userEvent.click(screen.getByRole("button", { name: "Save settings" }));

    expect(await screen.findByText(/Shop settings saved/)).toBeInTheDocument();
    expect(shop.saveShopSettings).toHaveBeenCalledWith(
      expect.objectContaining({ shop_name: "Salman Shoes", currency: "INR", currency_symbol: "₹" }),
    );
  });

  it("displays validation error banner when save fails", async () => {
    shop.fetchShopSettings.mockResolvedValue(SAMPLE_SETTINGS);
    shop.saveShopSettings.mockRejectedValue(
      new ApiError(400, "validation_error", "Some fields are invalid.", {
        gstin: ["Enter a valid 15-character GSTIN or leave it blank."],
      }),
    );

    renderApp(<App />, "/settings");
    await screen.findByLabelText(/Shop name/);
    await userEvent.click(screen.getByRole("button", { name: "Save settings" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a valid 15-character GSTIN");
  });

  it("blocks staff from viewing settings route", async () => {
    auth.fetchCurrentUser.mockResolvedValue(STAFF);
    renderApp(<App />, "/settings");
    expect(await screen.findByText("You don't have access to this page")).toBeInTheDocument();
  });
});
