import type {
  AccountCode,
  Expense,
  ExpenseCategory,
  PaginatedResponse,
  RecurringExpenseTemplate,
} from "../types/api";
import { apiFetch, makeIdempotencyKey } from "./http";

export interface ExpenseInput {
  expense_date: string;
  category: string;
  description: string;
  amount: string;
  payment_method: AccountCode;
  paid_to?: string;
  reference_number?: string;
  attachment_reference?: string;
  notes?: string;
  employee?: string | null;
  post_immediately?: boolean;
}

export function fetchExpenseCategories(
  params: { is_active?: boolean; page?: number } = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<ExpenseCategory>> {
  const q = new URLSearchParams();
  if (params.is_active !== undefined) q.set("is_active", String(params.is_active));
  if (params.page && params.page > 1) q.set("page", String(params.page));
  const suffix = q.toString() ? `?${q.toString()}` : "";
  return apiFetch<PaginatedResponse<ExpenseCategory>>(`/expenses/categories/${suffix}`, { signal });
}

export function createExpenseCategory(payload: {
  name: string;
  group?: string;
  is_active?: boolean;
}): Promise<ExpenseCategory> {
  return apiFetch<ExpenseCategory>("/expenses/categories/", { method: "POST", body: payload });
}

export function updateExpenseCategory(
  id: string,
  payload: Partial<{ name: string; group: string; is_active: boolean }>,
): Promise<ExpenseCategory> {
  return apiFetch<ExpenseCategory>(`/expenses/categories/${id}/`, { method: "PATCH", body: payload });
}

export function fetchExpenses(
  params: {
    search?: string;
    category?: string;
    employee?: string;
    payment_method?: string;
    status?: string;
    date_from?: string;
    date_to?: string;
    page?: number;
  } = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<Expense>> {
  const q = new URLSearchParams();
  if (params.search) q.set("search", params.search);
  if (params.category) q.set("category", params.category);
  if (params.employee) q.set("employee", params.employee);
  if (params.payment_method) q.set("payment_method", params.payment_method);
  if (params.status) q.set("status", params.status);
  if (params.date_from) q.set("date_from", params.date_from);
  if (params.date_to) q.set("date_to", params.date_to);
  if (params.page && params.page > 1) q.set("page", String(params.page));
  const suffix = q.toString() ? `?${q.toString()}` : "";
  return apiFetch<PaginatedResponse<Expense>>(`/expenses/${suffix}`, { signal });
}

export function createExpense(
  payload: ExpenseInput,
  idempotencyKey = makeIdempotencyKey(),
): Promise<Expense> {
  return apiFetch<Expense>("/expenses/", {
    method: "POST",
    body: payload,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function updateExpense(id: string, payload: Partial<ExpenseInput>): Promise<Expense> {
  return apiFetch<Expense>(`/expenses/${id}/`, { method: "PATCH", body: payload });
}

export function postDraftExpense(id: string): Promise<Expense> {
  return apiFetch<Expense>(`/expenses/${id}/post/`, { method: "POST", body: {} });
}

export function reverseExpense(id: string, reason: string): Promise<Expense> {
  return apiFetch<Expense>(`/expenses/${id}/reverse/`, { method: "POST", body: { reason } });
}

export function fetchRecurringTemplates(
  signal?: AbortSignal,
): Promise<PaginatedResponse<RecurringExpenseTemplate>> {
  return apiFetch<PaginatedResponse<RecurringExpenseTemplate>>("/expenses/recurring/", { signal });
}

export function createRecurringTemplate(payload: {
  title: string;
  category: string;
  description: string;
  amount: string;
  payment_method: AccountCode;
  paid_to?: string;
  day_of_month?: number;
  employee?: string | null;
  notes?: string;
}): Promise<RecurringExpenseTemplate> {
  return apiFetch<RecurringExpenseTemplate>("/expenses/recurring/", { method: "POST", body: payload });
}

export function postRecurringExpense(
  templateId: string,
  payload: {
    period: string;
    expense_date?: string;
    amount?: string;
    payment_method?: AccountCode;
    reference_number?: string;
    notes?: string;
  },
  idempotencyKey = makeIdempotencyKey(),
): Promise<Expense> {
  return apiFetch<Expense>(`/expenses/recurring/${templateId}/post/`, {
    method: "POST",
    body: payload,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}
