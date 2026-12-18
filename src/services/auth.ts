import type { CurrentUser } from "../types/api";
import { apiFetch } from "./http";

export function fetchCurrentUser(signal?: AbortSignal): Promise<CurrentUser> {
  return apiFetch<CurrentUser>("/auth/me/", { signal, ignoreUnauthorized: true });
}

export async function login(username: string, password: string): Promise<CurrentUser> {
  return apiFetch<CurrentUser>("/auth/login/", {
    method: "POST",
    body: { username, password },
    ignoreUnauthorized: true,
  });
}

export function logout(): Promise<void> {
  return apiFetch<void>("/auth/logout/", { method: "POST", ignoreUnauthorized: true });
}
