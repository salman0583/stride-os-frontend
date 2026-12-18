import { ApiError } from "../services/http";

export function extractFieldErrors(err: unknown): Record<string, string> {
  if (!(err instanceof ApiError) || !err.details || typeof err.details !== "object") {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(err.details as Record<string, unknown>)) {
    if (Array.isArray(val) && val.length > 0) {
      result[key] = String(val[0]);
    } else if (typeof val === "string") {
      result[key] = val;
    }
  }
  return result;
}

export function extractErrorMessage(err: unknown, fallback = "Something went wrong. Please try again."): string {
  if (err instanceof ApiError) {
    const fieldErrors = extractFieldErrors(err);
    const firstField = Object.values(fieldErrors)[0];
    if (err.code === "validation_error" && firstField) {
      return `${err.message} ${firstField}`;
    }
    return err.message;
  }
  return fallback;
}
