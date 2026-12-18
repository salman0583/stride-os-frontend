import type { ApiErrorBody } from "../types/api";
import { getCookie } from "../utils/cookies";

const API_BASE: string = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, code: string, message: string, details: unknown = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type UnauthorizedHandler = () => void;
let onUnauthorized: UnauthorizedHandler | null = null;

/** Called when any request (other than login / current-user) gets a 401, e.g. an expired session. */
export function makeIdempotencyKey(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  onUnauthorized = handler;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** Do not trigger the global "session expired" handler on 401. */
  ignoreUnauthorized?: boolean;
}

async function ensureCsrfCookie(): Promise<void> {
  if (getCookie("csrftoken")) return;
  await fetch(`${API_BASE}/auth/csrf/`, { credentials: "same-origin" });
}

function parseErrorBody(data: unknown): ApiErrorBody["error"] | null {
  if (data && typeof data === "object" && "error" in data) {
    const err = (data as ApiErrorBody).error;
    if (err && typeof err.code === "string" && typeof err.message === "string") return err;
  }
  return null;
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = { Accept: "application/json", ...options.headers };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    if (!SAFE_METHODS.has(method)) {
      await ensureCsrfCookie();
      const token = getCookie("csrftoken");
      if (token) headers["X-CSRFToken"] = token;
    }
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      credentials: "same-origin",
      signal: options.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new ApiError(0, "network_error", "Can't reach the server. Check your internet connection and try again.");
  }

  if (response.status === 204) return undefined as T;

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    if (response.status === 401 && !options.ignoreUnauthorized) onUnauthorized?.();
    const parsed = parseErrorBody(data);
    throw new ApiError(
      response.status,
      parsed?.code ?? "unexpected_error",
      parsed?.message ?? "Something went wrong. Please try again.",
      parsed?.details ?? null,
    );
  }
  return data as T;
}
