import type {
  InventoryBalance,
  OpeningStockResponse,
  PaginatedResponse,
  StockMovement,
  StockValuationResponse,
} from "../types/api";
import { apiFetch } from "./http";

function makeIdempotencyKey(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function fetchStockBalances(
  params: {
    search?: string;
    barcode?: string;
    product?: string;
    category?: string;
    brand?: string;
    size?: string;
    in_stock?: string;
    page?: number;
  } = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<InventoryBalance>> {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "" && !(k === "page" && v === 1)) {
      q.set(k, String(v));
    }
  }
  const suffix = q.toString() ? `?${q.toString()}` : "";
  return apiFetch<PaginatedResponse<InventoryBalance>>(`/inventory/stock/${suffix}`, { signal });
}

export function fetchStockLedger(
  params: { search?: string; variant?: string; movement_type?: string; date_from?: string; date_to?: string; page?: number } = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<StockMovement>> {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "" && !(k === "page" && v === 1)) {
      q.set(k, String(v));
    }
  }
  const suffix = q.toString() ? `?${q.toString()}` : "";
  return apiFetch<PaginatedResponse<StockMovement>>(`/inventory/ledger/${suffix}`, { signal });
}

export function fetchOpeningStock(signal?: AbortSignal): Promise<OpeningStockResponse> {
  return apiFetch<OpeningStockResponse>("/inventory/opening-stock/", { signal });
}

export function postOpeningStock(
  items: Array<{
    variant: string;
    quantity: number;
    unit_cost: string;
    valuation_date: string;
    supplier?: string | null;
    reference_note?: string;
  }>,
  idempotencyKey = makeIdempotencyKey(),
) {
  return apiFetch("/inventory/opening-stock/", {
    method: "POST",
    body: { items },
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function fetchStockValuation(signal?: AbortSignal): Promise<StockValuationResponse> {
  return apiFetch<StockValuationResponse>("/inventory/valuation/", { signal });
}

export function postStockAdjustment(
  payload: {
    variant: string;
    direction: "IN" | "OUT";
    quantity: number;
    unit_cost?: string | null;
    reason: string;
    adjustment_date: string;
  },
  idempotencyKey = makeIdempotencyKey(),
) {
  return apiFetch("/inventory/adjustments/", {
    method: "POST",
    body: payload,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function reverseStockMovement(movementId: string, reason: string) {
  return apiFetch(`/inventory/ledger/${movementId}/reverse/`, {
    method: "POST",
    body: { reason },
  });
}
