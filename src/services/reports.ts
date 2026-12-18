import type {
  BusinessDashboardResponse,
  CashbookReportResponse,
  ExpenseReportResponse,
  InventoryReportResponse,
  ProfitAndLossResponse,
  PurchaseReportResponse,
  SalesReportResponse,
} from "../types/api";
import { apiFetch } from "./http";

const API_BASE: string = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

function toQuery(params: Record<string, string | number | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

export function fetchBusinessDashboard(
  params: { date?: string; date_from?: string; date_to?: string; low_stock_threshold?: number } = {},
  signal?: AbortSignal,
): Promise<BusinessDashboardResponse> {
  return apiFetch<BusinessDashboardResponse>(`/reports/dashboard/${toQuery(params)}`, { signal });
}

export function fetchSalesReport(
  params: { date_from?: string; date_to?: string; period?: string } = {},
  signal?: AbortSignal,
): Promise<SalesReportResponse> {
  return apiFetch<SalesReportResponse>(`/reports/sales/${toQuery(params)}`, { signal });
}

export function fetchInventoryReport(
  params: { date_from?: string; date_to?: string; low_stock_threshold?: number; fast_moving_min_qty?: number } = {},
  signal?: AbortSignal,
): Promise<InventoryReportResponse> {
  return apiFetch<InventoryReportResponse>(`/reports/inventory/${toQuery(params)}`, { signal });
}

export function fetchPurchaseReport(
  params: { date_from?: string; date_to?: string; supplier_id?: string } = {},
  signal?: AbortSignal,
): Promise<PurchaseReportResponse> {
  return apiFetch<PurchaseReportResponse>(`/reports/purchases/${toQuery(params)}`, { signal });
}

export function fetchExpenseReport(
  params: { date_from?: string; date_to?: string } = {},
  signal?: AbortSignal,
): Promise<ExpenseReportResponse> {
  return apiFetch<ExpenseReportResponse>(`/reports/expenses/${toQuery(params)}`, { signal });
}

export function fetchCashbookReport(
  params: { date_from?: string; date_to?: string } = {},
  signal?: AbortSignal,
): Promise<CashbookReportResponse> {
  return apiFetch<CashbookReportResponse>(`/reports/cashbook/${toQuery(params)}`, { signal });
}

export function fetchProfitAndLossReport(
  params: { date_from?: string; date_to?: string } = {},
  signal?: AbortSignal,
): Promise<ProfitAndLossResponse> {
  return apiFetch<ProfitAndLossResponse>(`/reports/profit-and-loss/${toQuery(params)}`, { signal });
}

export type ExportableReportKey =
  | "profit-and-loss"
  | "sales"
  | "inventory"
  | "purchases"
  | "expenses"
  | "cashbook";

export function buildReportExportUrl(
  report: ExportableReportKey,
  format: "xlsx" | "pdf",
  params: { date_from?: string; date_to?: string; period?: string; supplier_id?: string } = {},
): string {
  return `${API_BASE}/reports/export/${toQuery({ report, export_format: format, ...params })}`;
}

export async function downloadReportFile(
  report: ExportableReportKey,
  format: "xlsx" | "pdf",
  params: { date_from?: string; date_to?: string; period?: string; supplier_id?: string } = {},
): Promise<void> {
  const url = buildReportExportUrl(report, format, params);
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) {
    throw new Error(`Export failed with HTTP ${res.status}`);
  }
  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] ?? `stride_os_${report}.${format}`;
  const objectUrl = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
