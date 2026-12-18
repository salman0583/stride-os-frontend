import type {
  AccountCode,
  Designation,
  Employee,
  EmploymentStatus,
  PaginatedResponse,
  SalaryPayment,
  SalaryRecord,
} from "../types/api";
import { apiFetch, makeIdempotencyKey } from "./http";

export interface EmployeeInput {
  full_name: string;
  phone: string;
  address?: string;
  joining_date: string;
  leaving_date?: string | null;
  designation: Designation;
  status: EmploymentStatus;
  monthly_salary: string;
  payment_frequency: "MONTHLY" | "WEEKLY" | "BIWEEKLY";
  notes?: string;
}

export interface SalaryPaymentInput {
  salary_period: string;
  payment_date: string;
  amount: string;
  amount_payable?: string;
  payment_method: AccountCode;
  reference_number?: string;
  notes?: string;
}

export function fetchEmployees(
  params: { search?: string; status?: string; page?: number } = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<Employee>> {
  const q = new URLSearchParams();
  if (params.search) q.set("search", params.search);
  if (params.status) q.set("status", params.status);
  if (params.page && params.page > 1) q.set("page", String(params.page));
  const suffix = q.toString() ? `?${q.toString()}` : "";
  return apiFetch<PaginatedResponse<Employee>>(`/employees/${suffix}`, { signal });
}

export function fetchEmployee(id: string, signal?: AbortSignal): Promise<Employee> {
  return apiFetch<Employee>(`/employees/${id}/`, { signal });
}

export function createEmployee(payload: EmployeeInput): Promise<Employee> {
  return apiFetch<Employee>("/employees/", { method: "POST", body: payload });
}

export function updateEmployee(id: string, payload: Partial<EmployeeInput>): Promise<Employee> {
  return apiFetch<Employee>(`/employees/${id}/`, { method: "PATCH", body: payload });
}

export function createSalaryRecord(
  employeeId: string,
  payload: { salary_period: string; amount_payable?: string; notes?: string },
): Promise<SalaryRecord> {
  return apiFetch<SalaryRecord>(`/employees/${employeeId}/salaries/`, { method: "POST", body: payload });
}

export function postSalaryPayment(
  employeeId: string,
  payload: SalaryPaymentInput,
  idempotencyKey = makeIdempotencyKey(),
): Promise<SalaryPayment> {
  return apiFetch<SalaryPayment>(`/employees/${employeeId}/pay-salary/`, {
    method: "POST",
    body: payload,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function fetchSalaryPayments(
  params: { employee?: string; period?: string; page?: number } = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<SalaryPayment>> {
  const q = new URLSearchParams();
  if (params.employee) q.set("employee", params.employee);
  if (params.period) q.set("period", params.period);
  if (params.page && params.page > 1) q.set("page", String(params.page));
  const suffix = q.toString() ? `?${q.toString()}` : "";
  return apiFetch<PaginatedResponse<SalaryPayment>>(`/employees/salary-payments/${suffix}`, { signal });
}
