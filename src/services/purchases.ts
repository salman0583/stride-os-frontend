import type { PaginatedResponse, Purchase, PurchaseReceipt } from "../types/api";
import { apiFetch } from "./http";

export interface PurchaseItemInput {
  variant: string;
  ordered_qty: number;
  unit_cost: string;
  line_discount?: string;
}

export interface PurchaseInput {
  supplier: string;
  supplier_invoice_number?: string;
  purchase_date: string;
  expected_arrival_date?: string | null;
  notes?: string;
  discount_amount?: string;
  freight_cost?: string;
  other_landed_cost?: string;
  items: PurchaseItemInput[];
}

export interface ReceivePurchaseInput {
  receipt_date: string;
  supplier_invoice_number?: string;
  notes?: string;
  items: Array<{ purchase_item: string; quantity_received: number }>;
}

function makeIdempotencyKey(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function fetchPurchases(
  params: { search?: string; status?: string; date_from?: string; date_to?: string; page?: number } = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<Purchase>> {
  const q = new URLSearchParams();
  if (params.search) q.set("search", params.search);
  if (params.status) q.set("status", params.status);
  if (params.date_from) q.set("date_from", params.date_from);
  if (params.date_to) q.set("date_to", params.date_to);
  if (params.page && params.page > 1) q.set("page", String(params.page));
  const suffix = q.toString() ? `?${q.toString()}` : "";
  return apiFetch<PaginatedResponse<Purchase>>(`/purchases/${suffix}`, { signal });
}

export function fetchPurchase(id: string, signal?: AbortSignal): Promise<Purchase> {
  return apiFetch<Purchase>(`/purchases/${id}/`, { signal });
}

export function createPurchase(payload: PurchaseInput): Promise<Purchase> {
  return apiFetch<Purchase>("/purchases/", { method: "POST", body: payload });
}

export function updatePurchase(id: string, payload: Partial<PurchaseInput>): Promise<Purchase> {
  return apiFetch<Purchase>(`/purchases/${id}/`, { method: "PATCH", body: payload });
}

export function receivePurchase(
  id: string,
  payload: ReceivePurchaseInput,
  idempotencyKey = makeIdempotencyKey(),
): Promise<PurchaseReceipt> {
  return apiFetch<PurchaseReceipt>(`/purchases/${id}/receive/`, {
    method: "POST",
    body: payload,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function cancelPurchase(id: string, reason = ""): Promise<Purchase> {
  return apiFetch<Purchase>(`/purchases/${id}/cancel/`, {
    method: "POST",
    body: { reason },
  });
}
