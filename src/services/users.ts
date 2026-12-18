import type {
  CreateStaffInput,
  ManagedUser,
  PaginatedResponse,
  UpdateUserInput,
} from "../types/api";
import { apiFetch } from "./http";

export interface UserQueryParams {
  search?: string;
  role?: string;
  is_active?: string;
  page?: number;
}

export function fetchUsers(params: UserQueryParams = {}, signal?: AbortSignal): Promise<PaginatedResponse<ManagedUser>> {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.role) query.set("role", params.role);
  if (params.is_active) query.set("is_active", params.is_active);
  if (params.page && params.page > 1) query.set("page", String(params.page));
  const suffix = query.toString() ? `?${query.toString()}` : "";
  return apiFetch<PaginatedResponse<ManagedUser>>(`/users/${suffix}`, { signal });
}

export function createStaffUser(payload: CreateStaffInput): Promise<ManagedUser> {
  return apiFetch<ManagedUser>("/users/", {
    method: "POST",
    body: payload,
  });
}

export function updateUser(userId: string, payload: UpdateUserInput): Promise<ManagedUser> {
  return apiFetch<ManagedUser>(`/users/${userId}/`, {
    method: "PATCH",
    body: payload,
  });
}

export function resetStaffPassword(userId: string, newPassword: string): Promise<{ detail: string }> {
  return apiFetch<{ detail: string }>(`/users/${userId}/reset-password/`, {
    method: "POST",
    body: { new_password: newPassword },
  });
}
