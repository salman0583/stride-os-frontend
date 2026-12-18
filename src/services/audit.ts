import type { AuditLogEntry, PaginatedResponse } from "../types/api";
import { apiFetch } from "./http";

export interface AuditQueryParams {
  search?: string;
  event?: string;
  outcome?: string;
  actor?: string;
  page?: number;
}

export function fetchAuditLogs(
  params: AuditQueryParams = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<AuditLogEntry>> {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.event) query.set("event", params.event);
  if (params.outcome) query.set("outcome", params.outcome);
  if (params.actor) query.set("actor", params.actor);
  if (params.page && params.page > 1) query.set("page", String(params.page));
  const suffix = query.toString() ? `?${query.toString()}` : "";
  return apiFetch<PaginatedResponse<AuditLogEntry>>(`/audit/${suffix}`, { signal });
}
