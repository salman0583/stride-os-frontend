import type { ShopProfile, ShopSettings, ShopSettingsInput } from "../types/api";
import { apiFetch } from "./http";

export function fetchPublicShopProfile(signal?: AbortSignal): Promise<ShopProfile> {
  return apiFetch<ShopProfile>("/shop/", { signal });
}

export function fetchShopSettings(signal?: AbortSignal): Promise<ShopSettings> {
  return apiFetch<ShopSettings>("/settings/shop/", { signal });
}

export function saveShopSettings(payload: ShopSettingsInput): Promise<ShopSettings> {
  return apiFetch<ShopSettings>("/settings/shop/", {
    method: "PUT",
    body: payload,
  });
}
