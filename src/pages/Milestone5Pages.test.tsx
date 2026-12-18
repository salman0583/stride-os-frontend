import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../app/App";
import { OWNER, renderApp, STAFF } from "../test/renderWithAuth";

vi.mock("../services/auth");
vi.mock("../services/employees");
vi.mock("../services/expenses");
vi.mock("../services/cashbook");
vi.mock("../services/suppliers");
vi.mock("../services/purchases");

import * as authService from "../services/auth";
import * as cashbookService from "../services/cashbook";
import * as employeesService from "../services/employees";
import * as expensesService from "../services/expenses";
import * as purchasesService from "../services/purchases";
import * as suppliersService from "../services/suppliers";

const auth = vi.mocked(authService);
const empApi = vi.mocked(employeesService);
const expApi = vi.mocked(expensesService);
const cbApi = vi.mocked(cashbookService);
const supApi = vi.mocked(suppliersService);
const poApi = vi.mocked(purchasesService);

const EMP = {
  id: "emp-1",
  employee_code: "EMP-0001",
  full_name: "Karthik Nair",
  phone: "+91 90000 11111",
  address: "Bengaluru",
  joining_date: "2026-10-01",
  leaving_date: null,
  designation: "CASHIER" as const,
  status: "ACTIVE" as const,
  monthly_salary: "15000.00",
  payment_frequency: "MONTHLY" as const,
  notes: "",
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-01T00:00:00Z",
  salary_records: [],
  payments: [],
};

const CAT = {
  id: "cat-rent",
  name: "Shop Rent",
  group: "RENT",
  is_system: true,
  is_active: true,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
};

beforeEach(() => {
  vi.resetAllMocks();
  empApi.fetchEmployees.mockResolvedValue({ count: 1, next: null, previous: null, results: [EMP] });
  empApi.fetchEmployee.mockResolvedValue(EMP);
  expApi.fetchExpenseCategories.mockResolvedValue({ count: 1, next: null, previous: null, results: [CAT] });
  expApi.fetchExpenses.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
  expApi.fetchRecurringTemplates.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
  cbApi.fetchCashbookAccounts.mockResolvedValue({
    accounts: [
      { id: "a1", code: "CASH", name: "Physical Cash", opening_balance: "5000.00", opening_date: "2026-12-01", opening_set: true, current_balance: "12500.00", updated_at: "2026-12-16T00:00:00Z" },
      { id: "a2", code: "UPI", name: "UPI Collections", opening_balance: "0.00", opening_date: "2026-12-01", opening_set: true, current_balance: "8200.00", updated_at: "2026-12-16T00:00:00Z" },
      { id: "a3", code: "BANK", name: "Bank Account", opening_balance: "50000.00", opening_date: "2026-12-01", opening_set: true, current_balance: "50000.00", updated_at: "2026-12-16T00:00:00Z" },
    ],
  });
  cbApi.fetchCashbookTransactions.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
  cbApi.fetchDailyClosingPreview.mockResolvedValue({
    closing_date: "2026-12-16",
    opening_cash: "5000.00",
    cash_sales: "7500.00",
    other_cash_in: "0.00",
    cash_expenses: "0.00",
    supplier_cash_payments: "0.00",
    cash_refunds: "0.00",
    bank_deposits: "0.00",
    expected_closing_cash: "12500.00",
    upi_balance: "8200.00",
    bank_balance: "50000.00",
    already_closed: false,
  });
  cbApi.fetchDailyClosings.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
  supApi.fetchSuppliers.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
  poApi.fetchPurchases.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
});

describe("Milestone 5 pages & RBAC", () => {
  it("renders employees register and posts a salary payment", async () => {
    const user = userEvent.setup();
    auth.fetchCurrentUser.mockResolvedValue(OWNER);
    empApi.postSalaryPayment.mockResolvedValue({
      id: "sp1",
      receipt_number: "SALPAY-20261216-0001",
      salary_record: "sr1",
      salary_period: "2026-12",
      employee: "emp-1",
      employee_code: "EMP-0001",
      employee_name: "Karthik Nair",
      payment_date: "2026-12-16",
      amount: "15000.00",
      payment_method: "CASH",
      reference_number: "",
      notes: "",
      expense: "exp-1",
      expense_number: "EXP-20261216-0001",
      created_by_username: "owner",
      created_at: "2026-12-16T00:00:00Z",
    });

    renderApp(<App />, "/employees");
    expect(await screen.findByText("Karthik Nair")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Salary & History" }));
    expect(await screen.findByText(/Basic Salary Register/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Post Salary Payment" }));
    expect(await screen.findByText(/SALPAY-20261216-0001/)).toBeInTheDocument();
  });

  it("renders expenses page and records an expense", async () => {
    const user = userEvent.setup();
    auth.fetchCurrentUser.mockResolvedValue(OWNER);
    expApi.createExpense.mockResolvedValue({
      id: "exp-2",
      expense_number: "EXP-20261216-0002",
      expense_date: "2026-12-16",
      category: "cat-rent",
      category_name: "Shop Rent",
      category_group: "RENT",
      description: "Shop rent",
      amount: "20000.00",
      payment_method: "BANK",
      paid_to: "Landlord",
      reference_number: "",
      attachment_reference: "",
      notes: "",
      status: "POSTED",
      employee: null,
      employee_name: null,
      recurring_template: null,
      recurring_period: "",
      reversed_at: null,
      reversed_by_username: null,
      reversal_reason: "",
      created_by_username: "owner",
      created_at: "2026-12-16T00:00:00Z",
      updated_at: "2026-12-16T00:00:00Z",
    });

    renderApp(<App />, "/expenses");
    await user.click(await screen.findByRole("button", { name: "Record Expense" }));
    await user.type(screen.getByLabelText(/Amount/), "20000");
    await user.type(screen.getByLabelText(/Description/), "Shop rent");
    await user.click(screen.getByRole("button", { name: "Post Expense" }));
    expect(await screen.findByText(/Posted EXP-20261216-0002/)).toBeInTheDocument();
  });

  it("renders cashbook accounts and blocks unauthorized staff", async () => {
    const user = userEvent.setup();
    auth.fetchCurrentUser.mockResolvedValue(OWNER);

    renderApp(<App />, "/cashbook");
    expect(await screen.findByText("Physical Cash")).toBeInTheDocument();
    expect(screen.getByText("UPI Collections")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Daily Cash Closing" }));
    expect(await screen.findByText("Daily Cash Reconciliation")).toBeInTheDocument();

    auth.fetchCurrentUser.mockResolvedValue(STAFF);
    renderApp(<App />, "/employees");
    expect(await screen.findByText("You don't have access to this page")).toBeInTheDocument();
  });
});
