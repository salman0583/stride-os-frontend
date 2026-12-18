import type {
  AccountCode,
  CashbookAccount,
  CashbookTransaction,
  DailyCashClosing,
  DailyClosingPreview,
  PaginatedResponse,
} from "../types/api";
import { apiFetch, makeIdempotencyKey } from "./http";

export function fetchCashbookAccounts(signal?: AbortSignal): Promise<{ accounts: CashbookAccount[] }> {
  return apiFetch<{ accounts: CashbookAccount[] }>("/cashbook/accounts/", { signal });
}

export function setCashbookOpeningBalance(
  payload: { account: AccountCode; opening_balance: string; effective_date: string },
  idempotencyKey = makeIdempotencyKey(),
): Promise<CashbookAccount> {
  return apiFetch<CashbookAccount>("/cashbook/accounts/", {
    method: "POST",
    body: payload,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function fetchCashbookTransactions(
  params: {
    account?: string;
    transaction_type?: string;
    search?: string;
    date_from?: string;
    date_to?: string;
    page?: number;
  } = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<CashbookTransaction>> {
  const q = new URLSearchParams();
  if (params.account) q.set("account", params.account);
  if (params.transaction_type) q.set("transaction_type", params.transaction_type);
  if (params.search) q.set("search", params.search);
  if (params.date_from) q.set("date_from", params.date_from);
  if (params.date_to) q.set("date_to", params.date_to);
  if (params.page && params.page > 1) q.set("page", String(params.page));
  const suffix = q.toString() ? `?${q.toString()}` : "";
  return apiFetch<PaginatedResponse<CashbookTransaction>>(`/cashbook/transactions/${suffix}`, { signal });
}

export function postManualCashbookEntry(
  payload: {
    account: AccountCode;
    transaction_type: "OWNER_CAPITAL" | "OTHER_INCOME" | "OWNER_DRAWING" | "OTHER_OUTFLOW";
    amount: string;
    transaction_date: string;
    description: string;
    reference?: string;
  },
  idempotencyKey = makeIdempotencyKey(),
): Promise<CashbookTransaction> {
  return apiFetch<CashbookTransaction>("/cashbook/transactions/", {
    method: "POST",
    body: payload,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function postSupplierPayment(
  payload: {
    supplier: string;
    purchase?: string | null;
    account: AccountCode;
    amount: string;
    transaction_date: string;
    description?: string;
    reference?: string;
  },
  idempotencyKey = makeIdempotencyKey(),
): Promise<CashbookTransaction> {
  return apiFetch<CashbookTransaction>("/cashbook/supplier-payments/", {
    method: "POST",
    body: payload,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function postAccountTransfer(
  payload: {
    from_account: AccountCode;
    to_account: AccountCode;
    amount: string;
    transaction_date: string;
    description?: string;
    reference?: string;
  },
  idempotencyKey = makeIdempotencyKey(),
): Promise<{ out_transaction: CashbookTransaction; in_transaction: CashbookTransaction }> {
  return apiFetch("/cashbook/transfers/", {
    method: "POST",
    body: payload,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function reverseCashbookTransaction(id: string, reason: string): Promise<CashbookTransaction> {
  return apiFetch<CashbookTransaction>(`/cashbook/transactions/${id}/reverse/`, {
    method: "POST",
    body: { reason },
  });
}

export function fetchDailyClosingPreview(date: string, signal?: AbortSignal): Promise<DailyClosingPreview> {
  return apiFetch<DailyClosingPreview>(`/cashbook/daily-closing/preview/?date=${encodeURIComponent(date)}`, {
    signal,
  });
}

export function fetchDailyClosings(
  page = 1,
  signal?: AbortSignal,
): Promise<PaginatedResponse<DailyCashClosing>> {
  const suffix = page > 1 ? `?page=${page}` : "";
  return apiFetch<PaginatedResponse<DailyCashClosing>>(`/cashbook/daily-closing/${suffix}`, { signal });
}

export function postDailyCashClosing(
  payload: {
    closing_date: string;
    actual_counted_cash: string;
    closing_notes?: string;
    approve_now?: boolean;
  },
  idempotencyKey = makeIdempotencyKey(),
): Promise<DailyCashClosing> {
  return apiFetch<DailyCashClosing>("/cashbook/daily-closing/", {
    method: "POST",
    body: payload,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function approveDailyClosing(id: string): Promise<DailyCashClosing> {
  return apiFetch<DailyCashClosing>(`/cashbook/daily-closing/${id}/approve/`, {
    method: "POST",
    body: {},
  });
}
