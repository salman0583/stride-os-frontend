import type { Brand, Category, PaginatedResponse, Product, ProductVariant } from "../types/api";
import { apiFetch } from "./http";

function buildQuery(params: Record<string, string | number | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "" && !(k === "page" && v === 1)) {
      q.set(k, String(v));
    }
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}

export function fetchCategories(params: { search?: string; is_active?: string; page?: number } = {}, signal?: AbortSignal) {
  return apiFetch<PaginatedResponse<Category>>(`/categories/${buildQuery(params)}`, { signal });
}

export function createCategory(payload: { name: string; description?: string }) {
  return apiFetch<Category>("/categories/", { method: "POST", body: payload });
}

export function updateCategory(id: string, payload: Partial<{ name: string; description: string; is_active: boolean }>) {
  return apiFetch<Category>(`/categories/${id}/`, { method: "PATCH", body: payload });
}

export function fetchBrands(params: { search?: string; is_active?: string; page?: number } = {}, signal?: AbortSignal) {
  return apiFetch<PaginatedResponse<Brand>>(`/brands/${buildQuery(params)}`, { signal });
}

export function createBrand(payload: { name: string }) {
  return apiFetch<Brand>("/brands/", { method: "POST", body: payload });
}

export function updateBrand(id: string, payload: Partial<{ name: string; is_active: boolean }>) {
  return apiFetch<Brand>(`/brands/${id}/`, { method: "PATCH", body: payload });
}

export function fetchProducts(
  params: { search?: string; category?: string; brand?: string; is_active?: string; page?: number; page_size?: number } = {},
  signal?: AbortSignal,
) {
  return apiFetch<PaginatedResponse<Product>>(`/products/${buildQuery(params)}`, { signal });
}

export function createProduct(payload: {
  name: string;
  style_code?: string;
  category: string;
  brand: string;
  description?: string;
}) {
  return apiFetch<Product>("/products/", { method: "POST", body: payload });
}

export function updateProduct(
  id: string,
  payload: Partial<{ name: string; style_code: string; category: string; brand: string; description: string; is_active: boolean }>,
) {
  return apiFetch<Product>(`/products/${id}/`, { method: "PATCH", body: payload });
}

export function createVariant(payload: {
  product: string;
  sku: string;
  size: string;
  colour: string;
  default_price: string;
  mrp?: string | null;
  barcode?: string;
}) {
  return apiFetch<ProductVariant>("/variants/", { method: "POST", body: payload });
}

export function updateVariant(
  id: string,
  payload: Partial<{
    sku: string;
    size: string;
    colour: string;
    default_price: string;
    mrp: string | null;
    barcode: string;
    is_active: boolean;
  }>,
) {
  return apiFetch<ProductVariant>(`/variants/${id}/`, { method: "PATCH", body: payload });
}

export function fetchVariants(
  params: { search?: string; barcode?: string; product?: string; is_active?: string; page?: number } = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<ProductVariant>> {
  return apiFetch<PaginatedResponse<ProductVariant>>(`/variants/${buildQuery(params)}`, { signal });
}
