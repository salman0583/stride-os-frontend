import type { PaginatedResponse, ReturnCondition, Sale, SalesReturn, SalesSummary } from "../types/api";
import { apiFetch, makeIdempotencyKey } from "./http";

export interface SaleCreateInput {
  sale_date?: string;
  customer_name?: string;
  customer_phone?: string;
  notes?: string;
  discount_amount?: string;
  cash_amount: string;
  upi_amount: string;
  upi_reference?: string;
  items: Array<{
    variant: string;
    quantity: number;
    unit_price: string;
    line_discount?: string;
  }>;
}

export interface SalesReturnInput {
  return_date?: string;
  cash_refund?: string;
  upi_refund?: string;
  reason: string;
  notes?: string;
  items: Array<{
    sale_item: string;
    quantity: number;
    condition: ReturnCondition;
    refund_amount?: string;
  }>;
}

export function fetchSalesSummary(signal?: AbortSignal): Promise<SalesSummary> {
  return apiFetch<SalesSummary>("/sales/summary/", { signal });
}

export function fetchSales(
  params: {
    search?: string;
    status?: string;
    payment_method?: string;
    date_from?: string;
    date_to?: string;
    page?: number;
  } = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<Sale>> {
  const q = new URLSearchParams();
  if (params.search) q.set("search", params.search);
  if (params.status) q.set("status", params.status);
  if (params.payment_method) q.set("payment_method", params.payment_method);
  if (params.date_from) q.set("date_from", params.date_from);
  if (params.date_to) q.set("date_to", params.date_to);
  if (params.page && params.page > 1) q.set("page", String(params.page));
  const suffix = q.toString() ? `?${q.toString()}` : "";
  return apiFetch<PaginatedResponse<Sale>>(`/sales/${suffix}`, { signal });
}

export function fetchSale(id: string, signal?: AbortSignal): Promise<Sale> {
  return apiFetch<Sale>(`/sales/${id}/`, { signal });
}

export function postSale(
  payload: SaleCreateInput,
  idempotencyKey = makeIdempotencyKey(),
): Promise<Sale> {
  return apiFetch<Sale>("/sales/", {
    method: "POST",
    body: payload,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function fetchSalesReturns(
  params: { search?: string; date_from?: string; date_to?: string; page?: number } = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<SalesReturn>> {
  const q = new URLSearchParams();
  if (params.search) q.set("search", params.search);
  if (params.date_from) q.set("date_from", params.date_from);
  if (params.date_to) q.set("date_to", params.date_to);
  if (params.page && params.page > 1) q.set("page", String(params.page));
  const suffix = q.toString() ? `?${q.toString()}` : "";
  return apiFetch<PaginatedResponse<SalesReturn>>(`/sales/returns/${suffix}`, { signal });
}

export function postSalesReturn(
  saleId: string,
  payload: SalesReturnInput,
  idempotencyKey = makeIdempotencyKey(),
): Promise<SalesReturn> {
  return apiFetch<SalesReturn>(`/sales/${saleId}/return/`, {
    method: "POST",
    body: payload,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function reverseSale(
  saleId: string,
  reason: string,
  idempotencyKey = makeIdempotencyKey(),
): Promise<Sale> {
  return apiFetch<Sale>(`/sales/${saleId}/reverse/`, {
    method: "POST",
    body: { reason },
    headers: { "Idempotency-Key": idempotencyKey },
  });
}
