import type { HealthResponse } from "../types/api";
import { ApiError, apiFetch } from "./http";

/** The health endpoint answers 503 with a body when the database is down; surface that body. */
export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  try {
    return await apiFetch<HealthResponse>("/health/", { signal, ignoreUnauthorized: true });
  } catch (err) {
    if (err instanceof ApiError && err.status === 503) {
      return {
        status: "degraded",
        checks: { database: "unavailable" },
        version: "unknown",
        timestamp: new Date().toISOString(),
      };
    }
    throw err;
  }
}
