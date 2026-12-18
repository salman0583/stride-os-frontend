import { useCallback, useState, type FormEvent } from "react";

import { Button } from "../components/Button";
import { EmptyState, ErrorState, LoadingState } from "../components/states";
import {
  Badge,
  Banner,
  Card,
  FormField,
  INPUT_CLASS,
  Modal,
  PageHeader,
  PaginationBar,
  SELECT_CLASS,
  StatCard,
  TABLE_BODY_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_CLASS,
  TABLE_SHELL_CLASS,
  TEXTAREA_CLASS,
} from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { useAuth } from "../modules/auth/AuthContext";
import {
  createEmployee,
  createSalaryRecord,
  fetchEmployee,
  fetchEmployees,
  postSalaryPayment,
  updateEmployee,
} from "../services/employees";
import { extractErrorMessage } from "../utils/errors";
import type {
  AccountCode,
  Designation,
  Employee,
  EmploymentStatus,
} from "../types/api";
import { formatDate, formatINR } from "../utils/format";

const DESIGNATION_LABELS: Record<Designation, string> = {
  SHOP_MANAGER: "Shop Manager",
  SALES_ASSISTANT: "Sales Assistant",
  CASHIER: "Cashier",
  STOCK_HANDLER: "Stock Handler",
  SHOP_ASSISTANT: "Shop Assistant",
};

const STATUS_BADGE: Record<EmploymentStatus, { label: string; variant: "success" | "warning" | "danger" }> = {
  ACTIVE: { label: "Active", variant: "success" },
  INACTIVE: { label: "Inactive", variant: "warning" },
  RESIGNED: { label: "Resigned", variant: "danger" },
};

function currentMonthPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function EmployeesPage() {
  const { can } = useAuth();
  const canManage = can("employees.manage");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [banner, setBanner] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const loader = useCallback(
    (signal: AbortSignal) =>
      fetchEmployees({ search: search.trim() || undefined, status: statusFilter || undefined, page }, signal),
    [search, statusFilter, page],
  );
  const employees = useAsync(loader);

  // Add/Edit employee modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [joiningDate, setJoiningDate] = useState(todayISO());
  const [leavingDate, setLeavingDate] = useState("");
  const [designation, setDesignation] = useState<Designation>("SALES_ASSISTANT");
  const [empStatus, setEmpStatus] = useState<EmploymentStatus>("ACTIVE");
  const [monthlySalary, setMonthlySalary] = useState("");
  const [frequency, setFrequency] = useState<"MONTHLY" | "WEEKLY" | "BIWEEKLY">("MONTHLY");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Detail & Salary Register modal
  const [selected, setSelected] = useState<Employee | null>(null);
  const [payPeriod, setPayPeriod] = useState(currentMonthPeriod());
  const [payDate, setPayDate] = useState(todayISO());
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<AccountCode>("CASH");
  const [payRef, setPayRef] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [paying, setPaying] = useState(false);

  const [recPeriod, setRecPeriod] = useState(currentMonthPeriod());
  const [recPayable, setRecPayable] = useState("");

  function openCreate() {
    setEditing(null);
    setFullName("");
    setPhone("");
    setAddress("");
    setJoiningDate(todayISO());
    setLeavingDate("");
    setDesignation("SALES_ASSISTANT");
    setEmpStatus("ACTIVE");
    setMonthlySalary("");
    setFrequency("MONTHLY");
    setNotes("");
    setModalError(null);
    setFormOpen(true);
  }

  function openEdit(emp: Employee) {
    setEditing(emp);
    setFullName(emp.full_name);
    setPhone(emp.phone);
    setAddress(emp.address);
    setJoiningDate(emp.joining_date);
    setLeavingDate(emp.leaving_date ?? "");
    setDesignation(emp.designation);
    setEmpStatus(emp.status);
    setMonthlySalary(emp.monthly_salary);
    setFrequency(emp.payment_frequency);
    setNotes(emp.notes);
    setModalError(null);
    setFormOpen(true);
  }

  function openDetails(emp: Employee) {
    setSelected(emp);
    setPayPeriod(currentMonthPeriod());
    setPayDate(todayISO());
    setPayAmount(emp.monthly_salary);
    setPayMethod("CASH");
    setPayRef("");
    setPayNotes("");
    setRecPeriod(currentMonthPeriod());
    setRecPayable(emp.monthly_salary);
    setModalError(null);
  }

  async function handleSaveEmployee(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setModalError(null);
    try {
      const payload = {
        full_name: fullName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        joining_date: joiningDate,
        leaving_date: leavingDate || null,
        designation,
        status: empStatus,
        monthly_salary: monthlySalary || "0.00",
        payment_frequency: frequency,
        notes: notes.trim(),
      };
      if (editing) {
        await updateEmployee(editing.id, payload);
        setBanner({ kind: "success", text: `Updated employee ${fullName.trim()}.` });
      } else {
        await createEmployee(payload);
        setBanner({ kind: "success", text: `Added employee ${fullName.trim()}.` });
      }
      setFormOpen(false);
      employees.reload();
    } catch (err) {
      setModalError(extractErrorMessage(err, "Could not save employee."));
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateSalaryRecord(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setPaying(true);
    setModalError(null);
    try {
      await createSalaryRecord(selected.id, {
        salary_period: recPeriod,
        amount_payable: recPayable || selected.monthly_salary,
      });
      const fresh = await fetchEmployee(selected.id);
      setSelected(fresh);
      employees.reload();
      setBanner({ kind: "success", text: `Salary register created for ${fresh.full_name} (${recPeriod}).` });
    } catch (err) {
      setModalError(extractErrorMessage(err, "Could not create salary record."));
    } finally {
      setPaying(false);
    }
  }

  async function handlePaySalary(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setPaying(true);
    setModalError(null);
    try {
      const res = await postSalaryPayment(selected.id, {
        salary_period: payPeriod,
        payment_date: payDate,
        amount: payAmount,
        payment_method: payMethod,
        reference_number: payRef.trim(),
        notes: payNotes.trim(),
      });
      const fresh = await fetchEmployee(selected.id);
      setSelected(fresh);
      employees.reload();
      setBanner({
        kind: "success",
        text: `Salary payment ${res.receipt_number} (${formatINR(res.amount)}) recorded as expense ${res.expense_number}.`,
      });
      setPayRef("");
      setPayNotes("");
    } catch (err) {
      setModalError(extractErrorMessage(err, "Could not record salary payment."));
    } finally {
      setPaying(false);
    }
  }

  const rows = employees.status === "success" ? employees.data.results : [];
  const activeCount = rows.filter((r) => r.status === "ACTIVE").length;
  const monthlyPayroll = rows
    .filter((r) => r.status === "ACTIVE")
    .reduce((sum, r) => sum + Number(r.monthly_salary || 0), 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Employees"
        subtitle="Maintain staff records, monthly salary agreements, and salary payouts."
        actions={canManage ? <Button leftIcon="plus" onClick={openCreate}>Add Employee</Button> : undefined}
      />

      {banner && <Banner variant={banner.kind}>{banner.text}</Banner>}

      {employees.status === "success" && (
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label="Total Employees" icon="users" value={employees.data.count} tone="forest" />
          <StatCard label="Active on Page" icon="check" value={activeCount} hint="Eligible for active duty" />
          <StatCard
            label="Monthly Agreed Payroll"
            icon="wallet"
            value={formatINR(monthlyPayroll)}
            hint="Basic salary register (non-statutory)"
            tone="bronze"
          />
        </div>
      )}

      <Card className="grid gap-2.5 px-3 py-2.5 sm:grid-cols-[1fr_12rem]">
        <input
          aria-label="Search employees"
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search by code, name, phone, or designation…"
          className={INPUT_CLASS}
        />
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className={SELECT_CLASS}
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="RESIGNED">Resigned</option>
        </select>
      </Card>

      {employees.status === "loading" && <LoadingState label="Loading employees" />}
      {employees.status === "error" && (
        <ErrorState title="Could not load employees" message={employees.error.message} onRetry={employees.reload} />
      )}
      {employees.status === "success" && rows.length === 0 && (
        <EmptyState
          title="No employees recorded yet"
          description="Add shop employees separately from application users to track designations, joining dates, and salary payments."
          action={canManage ? <Button onClick={openCreate}>Add Employee</Button> : undefined}
        />
      )}
      {employees.status === "success" && rows.length > 0 && (
        <div className="space-y-3">
          <div className={TABLE_SHELL_CLASS}>
            <table className="w-full min-w-[680px] text-left">
              <thead className={TABLE_HEAD_CLASS}>
                <tr>
                  <th className="px-3 py-2">Employee</th>
                  <th className="px-3 py-2">Designation</th>
                  <th className="px-3 py-2">Phone</th>
                  <th className="px-3 py-2">Joined</th>
                  <th className="px-3 py-2 text-right">Monthly Salary</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className={TABLE_BODY_CLASS}>
                {rows.map((emp) => {
                  const st = STATUS_BADGE[emp.status];
                  return (
                    <tr key={emp.id} className={TABLE_ROW_CLASS}>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-text">{emp.full_name}</div>
                        <div className="font-mono text-[11px] text-muted">{emp.employee_code}</div>
                      </td>
                      <td className="px-3 py-2 text-text">{DESIGNATION_LABELS[emp.designation]}</td>
                      <td className="px-3 py-2 whitespace-nowrap text-muted">{emp.phone}</td>
                      <td className="px-3 py-2 whitespace-nowrap text-muted">{formatDate(emp.joining_date)}</td>
                      <td className="px-3 py-2 text-right whitespace-nowrap font-semibold tabular-nums text-text">
                        {formatINR(emp.monthly_salary)}
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button size="sm" variant="soft" leftIcon="wallet" onClick={() => openDetails(emp)}>
                            Salary &amp; History
                          </Button>
                          {canManage && (
                            <Button size="sm" variant="secondary" leftIcon="edit" onClick={() => openEdit(emp)}>
                              Edit
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PaginationBar
            count={employees.data.count}
            noun="employees"
            hasPrev={Boolean(employees.data.previous)}
            hasNext={Boolean(employees.data.next)}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => p + 1)}
          />
        </div>
      )}

      {formOpen && (
        <Modal
          title={editing ? `Edit Employee · ${editing.employee_code}` : "Add Shop Employee"}
          maxWidth="max-w-xl"
          onClose={() => setFormOpen(false)}
        >
          <form onSubmit={handleSaveEmployee} className="space-y-4">
            {modalError && <Banner variant="error">{modalError}</Banner>}
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="emp-name" label="Full name" required>
                <input id="emp-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} className={INPUT_CLASS} />
              </FormField>
              <FormField id="emp-phone" label="Phone number" required>
                <input id="emp-phone" required value={phone} onChange={(e) => setPhone(e.target.value)} className={INPUT_CLASS} />
              </FormField>
              <FormField id="emp-desig" label="Designation" required>
                <select id="emp-desig" value={designation} onChange={(e) => setDesignation(e.target.value as Designation)} className={SELECT_CLASS}>
                  {Object.entries(DESIGNATION_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </FormField>
              <FormField id="emp-status" label="Employment status" required>
                <select id="emp-status" value={empStatus} onChange={(e) => setEmpStatus(e.target.value as EmploymentStatus)} className={SELECT_CLASS}>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="RESIGNED">Resigned</option>
                </select>
              </FormField>
              <FormField id="emp-join" label="Joining date" required>
                <input id="emp-join" type="date" required value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} className={INPUT_CLASS} />
              </FormField>
              <FormField id="emp-leave" label="Leaving date (optional)">
                <input id="emp-leave" type="date" value={leavingDate} onChange={(e) => setLeavingDate(e.target.value)} className={INPUT_CLASS} />
              </FormField>
              <FormField id="emp-salary" label="Monthly agreed salary (₹)" required>
                <input id="emp-salary" type="number" step="0.01" min="0" required value={monthlySalary} onChange={(e) => setMonthlySalary(e.target.value)} className={INPUT_CLASS} />
              </FormField>
              <FormField id="emp-freq" label="Payment frequency">
                <select id="emp-freq" value={frequency} onChange={(e) => setFrequency(e.target.value as "MONTHLY" | "WEEKLY" | "BIWEEKLY")} className={SELECT_CLASS}>
                  <option value="MONTHLY">Monthly</option>
                  <option value="BIWEEKLY">Biweekly</option>
                  <option value="WEEKLY">Weekly</option>
                </select>
              </FormField>
            </div>
            <FormField id="emp-addr" label="Address">
              <textarea id="emp-addr" rows={2} value={address} onChange={(e) => setAddress(e.target.value)} className={TEXTAREA_CLASS} />
            </FormField>
            <FormField id="emp-notes" label="Notes">
              <input id="emp-notes" value={notes} onChange={(e) => setNotes(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <div className="flex justify-end gap-2 border-t border-line pt-3">
              <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>{editing ? "Save Changes" : "Create Employee"}</Button>
            </div>
          </form>
        </Modal>
      )}

      {selected && (
        <Modal
          title={`${selected.full_name} (${selected.employee_code})`}
          subtitle={`${DESIGNATION_LABELS[selected.designation]} · Monthly Salary: ${formatINR(selected.monthly_salary)} · Basic Salary Register (non-statutory)`}
          maxWidth="max-w-3xl"
          onClose={() => setSelected(null)}
        >
          <div className="space-y-5 text-sm">
            {modalError && <Banner variant="error">{modalError}</Banner>}

            {canManage && (
              <div className="grid gap-4 rounded-lg border border-line bg-paper/70 p-4 lg:grid-cols-2">
                <form onSubmit={handlePaySalary} className="space-y-3">
                  <h3 className="font-display text-sm font-bold text-text">Record Salary Payout</h3>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <FormField id="pay-period" label="Period (YYYY-MM)" required>
                      <input id="pay-period" required pattern="\d{4}-(0[1-9]|1[0-2])" value={payPeriod} onChange={(e) => setPayPeriod(e.target.value)} className={INPUT_CLASS} />
                    </FormField>
                    <FormField id="pay-date" label="Payment date" required>
                      <input id="pay-date" type="date" required value={payDate} onChange={(e) => setPayDate(e.target.value)} className={INPUT_CLASS} />
                    </FormField>
                    <FormField id="pay-amt" label="Amount (₹)" required>
                      <input id="pay-amt" type="number" step="0.01" min="0.01" required value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className={INPUT_CLASS} />
                    </FormField>
                    <FormField id="pay-method" label="Account" required>
                      <select id="pay-method" value={payMethod} onChange={(e) => setPayMethod(e.target.value as AccountCode)} className={SELECT_CLASS}>
                        <option value="CASH">Physical Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="BANK">Bank Account</option>
                      </select>
                    </FormField>
                  </div>
                  <FormField id="pay-ref" label="Reference / Voucher #">
                    <input id="pay-ref" value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="Optional bank/cash ref" className={INPUT_CLASS} />
                  </FormField>
                  <Button type="submit" size="sm" loading={paying}>Post Salary Payment</Button>
                </form>

                <form onSubmit={handleCreateSalaryRecord} className="space-y-3 border-t border-line pt-3 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
                  <h3 className="font-display text-sm font-bold text-text">Open Monthly Salary Register</h3>
                  <p className="text-xs text-muted">
                    Optional: pre-register an adjusted payable amount for a month before paying.
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <FormField id="rec-period" label="Period (YYYY-MM)" required>
                      <input id="rec-period" required pattern="\d{4}-(0[1-9]|1[0-2])" value={recPeriod} onChange={(e) => setRecPeriod(e.target.value)} className={INPUT_CLASS} />
                    </FormField>
                    <FormField id="rec-payable" label="Payable (₹)" required>
                      <input id="rec-payable" type="number" step="0.01" min="0.01" required value={recPayable} onChange={(e) => setRecPayable(e.target.value)} className={INPUT_CLASS} />
                    </FormField>
                  </div>
                  <Button type="submit" size="sm" variant="outline" loading={paying}>Create Monthly Entry</Button>
                </form>
              </div>
            )}

            <div>
              <h3 className="mb-2 font-display text-sm font-bold text-text">Monthly Salary Summary</h3>
              {selected.salary_records.length === 0 ? (
                <p className="text-xs text-muted">No monthly salary records yet.</p>
              ) : (
                <div className={TABLE_SHELL_CLASS}>
                  <table className="w-full min-w-[480px] text-left text-xs">
                    <thead className={TABLE_HEAD_CLASS}>
                      <tr>
                        <th className="px-3 py-2">Period</th>
                        <th className="px-3 py-2 text-right">Payable</th>
                        <th className="px-3 py-2 text-right">Paid</th>
                        <th className="px-3 py-2 text-right">Remaining</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className={TABLE_BODY_CLASS}>
                      {selected.salary_records.map((sr) => (
                        <tr key={sr.id}>
                          <td className="px-3 py-2 font-mono font-semibold">{sr.salary_period}</td>
                          <td className="px-3 py-2 text-right">{formatINR(sr.amount_payable)}</td>
                          <td className="px-3 py-2 text-right text-moss">{formatINR(sr.amount_paid)}</td>
                          <td className="px-3 py-2 text-right font-semibold">{formatINR(sr.remaining_payable)}</td>
                          <td className="px-3 py-2">
                            <Badge variant={sr.status === "PAID" ? "success" : sr.status === "PARTIAL" ? "warning" : "neutral"}>
                              {sr.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <h3 className="mb-2 font-display text-sm font-bold text-text">Payment Receipts ({selected.payments.length})</h3>
              {selected.payments.length === 0 ? (
                <p className="text-xs text-muted">No salary payouts recorded yet.</p>
              ) : (
                <div className={TABLE_SHELL_CLASS}>
                  <table className="w-full min-w-[540px] text-left text-xs">
                    <thead className={TABLE_HEAD_CLASS}>
                      <tr>
                        <th className="px-3 py-2">Receipt #</th>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Period</th>
                        <th className="px-3 py-2">Method</th>
                        <th className="px-3 py-2 text-right">Amount</th>
                        <th className="px-3 py-2">Linked Expense</th>
                      </tr>
                    </thead>
                    <tbody className={TABLE_BODY_CLASS}>
                      {selected.payments.map((p) => (
                        <tr key={p.id}>
                          <td className="px-3 py-2 font-mono font-semibold">{p.receipt_number}</td>
                          <td className="px-3 py-2">{formatDate(p.payment_date)}</td>
                          <td className="px-3 py-2 font-mono">{p.salary_period}</td>
                          <td className="px-3 py-2">{p.payment_method}</td>
                          <td className="px-3 py-2 text-right font-semibold">{formatINR(p.amount)}</td>
                          <td className="px-3 py-2 font-mono text-muted">{p.expense_number}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
