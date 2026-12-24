import type { PaginatedResponse, Supplier } from "../types/api";
import { apiFetch } from "./http";

export interface SupplierInput {
  name: string;
  contact_person?: string;
  phone?: string;
  email?: string;
  address?: string;
  gstin?: string;
  notes?: string;
}

export function fetchSuppliers(
  params: { search?: string; is_active?: string; page?: number; page_size?: number } = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<Supplier>> {
  const q = new URLSearchParams();
  if (params.search) q.set("search", params.search);
  if (params.is_active) q.set("is_active", params.is_active);
  if (params.page && params.page > 1) q.set("page", String(params.page));
  if (params.page_size) q.set("page_size", String(params.page_size));
  const suffix = q.toString() ? `?${q.toString()}` : "";
  return apiFetch<PaginatedResponse<Supplier>>(`/suppliers/${suffix}`, { signal });
}

export function createSupplier(payload: SupplierInput): Promise<Supplier> {
  return apiFetch<Supplier>("/suppliers/", { method: "POST", body: payload });
}

export function updateSupplier(id: string, payload: Partial<SupplierInput> & { is_active?: boolean }): Promise<Supplier> {
  return apiFetch<Supplier>(`/suppliers/${id}/`, { method: "PATCH", body: payload });
}
