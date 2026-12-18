import { useCallback, useState, type FormEvent } from "react";

import { Button } from "../components/Button";
import { EmptyState, ErrorState, LoadingState } from "../components/states";
import { Tabs } from "../components/Tabs";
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
  TABLE_BODY_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_CLASS,
  TABLE_SHELL_CLASS,
  TEXTAREA_CLASS,
} from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { useAuth } from "../modules/auth/AuthContext";
import { fetchEmployees } from "../services/employees";
import {
  createExpense,
  createExpenseCategory,
  createRecurringTemplate,
  fetchExpenseCategories,
  fetchExpenses,
  fetchRecurringTemplates,
  postDraftExpense,
  postRecurringExpense,
  reverseExpense,
  updateExpense,
  updateExpenseCategory,
} from "../services/expenses";
import { extractErrorMessage } from "../utils/errors";
import type { AccountCode, Expense, ExpenseCategory, RecurringExpenseTemplate } from "../types/api";
import { formatDate, formatINR } from "../utils/format";

type Tab = "expenses" | "recurring" | "categories";

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function currentPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function ExpensesPage() {
  const { can } = useAuth();
  const canManage = can("expenses.manage");
  const canEmployees = can("employees.view");

  const [tab, setTab] = useState<Tab>("expenses");
  const [banner, setBanner] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [methodFilter, setMethodFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [page, setPage] = useState(1);

  const categoriesLoader = useCallback((signal: AbortSignal) => fetchExpenseCategories({}, signal), []);
  const categories = useAsync(categoriesLoader);

  const employeesLoader = useCallback(
    (signal: AbortSignal) => (canEmployees ? fetchEmployees({}, signal) : Promise.resolve(null)),
    [canEmployees],
  );
  const employees = useAsync(employeesLoader);

  const expensesLoader = useCallback(
    (signal: AbortSignal) =>
      fetchExpenses(
        {
          search: search.trim() || undefined,
          category: categoryFilter || undefined,
          payment_method: methodFilter || undefined,
          status: statusFilter || undefined,
          employee: employeeFilter || undefined,
          page,
        },
        signal,
      ),
    [search, categoryFilter, methodFilter, statusFilter, employeeFilter, page],
  );
  const expenses = useAsync(expensesLoader);

  const recurringLoader = useCallback((signal: AbortSignal) => fetchRecurringTemplates(signal), []);
  const recurring = useAsync(recurringLoader);

  // Expense form modal
  const [expModalOpen, setExpModalOpen] = useState(false);
  const [editingExp, setEditingExp] = useState<Expense | null>(null);
  const [expDate, setExpDate] = useState(todayISO());
  const [expCategory, setExpCategory] = useState("");
  const [expDesc, setExpDesc] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expMethod, setExpMethod] = useState<AccountCode>("CASH");
  const [expPaidTo, setExpPaidTo] = useState("");
  const [expRef, setExpRef] = useState("");
  const [expAttachment, setExpAttachment] = useState("");
  const [expEmployee, setExpEmployee] = useState("");
  const [expNotes, setExpNotes] = useState("");
  const [postNow, setPostNow] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Reverse modal
  const [reverseTarget, setReverseTarget] = useState<Expense | null>(null);
  const [reverseReason, setReverseReason] = useState("");

  // Category modal
  const [catOpen, setCatOpen] = useState(false);
  const [catName, setCatName] = useState("");
  const [catGroup, setCatGroup] = useState("OTHER");

  // Recurring template modal + post recurring modal
  const [tplOpen, setTplOpen] = useState(false);
  const [tplTitle, setTplTitle] = useState("");
  const [tplCat, setTplCat] = useState("");
  const [tplDesc, setTplDesc] = useState("");
  const [tplAmount, setTplAmount] = useState("");
  const [tplMethod, setTplMethod] = useState<AccountCode>("BANK");
  const [tplPaidTo, setTplPaidTo] = useState("");
  const [tplDay, setTplDay] = useState("5");

  const [postTplTarget, setPostTplTarget] = useState<RecurringExpenseTemplate | null>(null);
  const [postTplPeriod, setPostTplPeriod] = useState(currentPeriod());
  const [postTplDate, setPostTplDate] = useState(todayISO());
  const [postTplAmount, setPostTplAmount] = useState("");

  const catList = categories.status === "success" ? categories.data.results : [];
  const activeCats = catList.filter((c) => c.is_active);
  const empList = employees.status === "success" && employees.data ? employees.data.results : [];

  function openNewExpense() {
    setEditingExp(null);
    setExpDate(todayISO());
    setExpCategory(activeCats[0]?.id ?? "");
    setExpDesc("");
    setExpAmount("");
    setExpMethod("CASH");
    setExpPaidTo("");
    setExpRef("");
    setExpAttachment("");
    setExpEmployee("");
    setExpNotes("");
    setPostNow(true);
    setModalError(null);
    setExpModalOpen(true);
  }

  function openEditDraft(exp: Expense) {
    setEditingExp(exp);
    setExpDate(exp.expense_date);
    setExpCategory(exp.category);
    setExpDesc(exp.description);
    setExpAmount(exp.amount);
    setExpMethod(exp.payment_method);
    setExpPaidTo(exp.paid_to);
    setExpRef(exp.reference_number);
    setExpAttachment(exp.attachment_reference);
    setExpEmployee(exp.employee ?? "");
    setExpNotes(exp.notes);
    setPostNow(false);
    setModalError(null);
    setExpModalOpen(true);
  }

  async function handleSaveExpense(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setModalError(null);
    try {
      const payload = {
        expense_date: expDate,
        category: expCategory,
        description: expDesc.trim(),
        amount: expAmount,
        payment_method: expMethod,
        paid_to: expPaidTo.trim(),
        reference_number: expRef.trim(),
        attachment_reference: expAttachment.trim(),
        notes: expNotes.trim(),
        employee: expEmployee || null,
        post_immediately: postNow,
      };
      if (editingExp) {
        await updateExpense(editingExp.id, payload);
        setBanner({ kind: "success", text: `Updated draft ${editingExp.expense_number}.` });
      } else {
        const created = await createExpense(payload);
        setBanner({
          kind: "success",
          text: `${created.status === "POSTED" ? "Posted" : "Saved draft"} ${created.expense_number} (${formatINR(created.amount)}).`,
        });
      }
      setExpModalOpen(false);
      expenses.reload();
    } catch (err) {
      setModalError(extractErrorMessage(err, "Could not save expense."));
    } finally {
      setSaving(false);
    }
  }

  async function handlePostDraft(exp: Expense) {
    setBanner(null);
    try {
      const res = await postDraftExpense(exp.id);
      setBanner({ kind: "success", text: `Posted expense ${res.expense_number} to Cashbook.` });
      expenses.reload();
    } catch (err) {
      setBanner({ kind: "error", text: extractErrorMessage(err, "Could not post draft expense.") });
    }
  }

  async function handleReverseExpense(e: FormEvent) {
    e.preventDefault();
    if (!reverseTarget) return;
    setSaving(true);
    setModalError(null);
    try {
      const res = await reverseExpense(reverseTarget.id, reverseReason.trim());
      setBanner({ kind: "success", text: `Reversed ${res.expense_number} and restored Cashbook.` });
      setReverseTarget(null);
      setReverseReason("");
      expenses.reload();
    } catch (err) {
      setModalError(extractErrorMessage(err, "Could not reverse expense."));
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateCategory(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setModalError(null);
    try {
      const cat = await createExpenseCategory({ name: catName.trim(), group: catGroup });
      setBanner({ kind: "success", text: `Created category '${cat.name}'.` });
      setCatOpen(false);
      setCatName("");
      categories.reload();
    } catch (err) {
      setModalError(extractErrorMessage(err, "Could not create category."));
    } finally {
      setSaving(false);
    }
  }

  async function toggleCategoryActive(cat: ExpenseCategory) {
    try {
      await updateExpenseCategory(cat.id, { is_active: !cat.is_active });
      categories.reload();
    } catch (err) {
      setBanner({ kind: "error", text: extractErrorMessage(err, "Could not update category.") });
    }
  }

  async function handleCreateTemplate(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setModalError(null);
    try {
      const tpl = await createRecurringTemplate({
        title: tplTitle.trim(),
        category: tplCat || activeCats[0]?.id,
        description: tplDesc.trim(),
        amount: tplAmount,
        payment_method: tplMethod,
        paid_to: tplPaidTo.trim(),
        day_of_month: Number(tplDay) || 1,
      });
      setBanner({ kind: "success", text: `Created recurring template '${tpl.title}'.` });
      setTplOpen(false);
      setTplTitle("");
      setTplDesc("");
      setTplAmount("");
      setTplPaidTo("");
      recurring.reload();
    } catch (err) {
      setModalError(extractErrorMessage(err, "Could not create template."));
    } finally {
      setSaving(false);
    }
  }

  async function handlePostRecurring(e: FormEvent) {
    e.preventDefault();
    if (!postTplTarget) return;
    setSaving(true);
    setModalError(null);
    try {
      const res = await postRecurringExpense(postTplTarget.id, {
        period: postTplPeriod,
        expense_date: postTplDate,
        amount: postTplAmount || postTplTarget.amount,
      });
      setBanner({
        kind: "success",
        text: `Posted recurring expense ${res.expense_number} for ${postTplPeriod}.`,
      });
      setPostTplTarget(null);
      expenses.reload();
    } catch (err) {
      setModalError(extractErrorMessage(err, "Could not post recurring expense."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Expenses"
        subtitle="Manage operating costs, recurring templates, and reversals."
        actions={
          canManage ? (
            <>
              {tab === "expenses" && (
                <Button leftIcon="plus" onClick={openNewExpense}>
                  Record Expense
                </Button>
              )}
              {tab === "recurring" && (
                <Button
                  leftIcon="plus"
                  onClick={() => {
                    setTplCat(activeCats[0]?.id ?? "");
                    setModalError(null);
                    setTplOpen(true);
                  }}
                >
                  New Template
                </Button>
              )}
              {tab === "categories" && (
                <Button
                  leftIcon="plus"
                  onClick={() => {
                    setModalError(null);
                    setCatOpen(true);
                  }}
                >
                  Add Category
                </Button>
              )}
            </>
          ) : undefined
        }
      />

      <Tabs
        ariaLabel="Expense sections"
        active={tab}
        onChange={setTab}
        items={[
          { key: "expenses", label: "Expense Entries", icon: "expenses" },
          { key: "recurring", label: "Recurring Templates", icon: "clock" },
          { key: "categories", label: "Categories", icon: "sliders" },
        ]}
      />

      {banner && <Banner variant={banner.kind}>{banner.text}</Banner>}

      {tab === "expenses" && (
        <div className="space-y-3.5">
          <Card className="grid gap-2.5 px-3 py-2.5 sm:grid-cols-2 xl:grid-cols-[1fr_11rem_9.5rem_9.5rem_11rem]">
            <input
              aria-label="Search expenses"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search expense #, description, paid to…"
              className={INPUT_CLASS}
            />
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className={SELECT_CLASS}
            >
              <option value="">All categories</option>
              {catList.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              aria-label="Filter by payment method"
              value={methodFilter}
              onChange={(e) => {
                setMethodFilter(e.target.value);
                setPage(1);
              }}
              className={SELECT_CLASS}
            >
              <option value="">All methods</option>
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="BANK">Bank</option>
            </select>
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
              <option value="POSTED">Posted</option>
              <option value="DRAFT">Draft</option>
              <option value="REVERSED">Reversed</option>
            </select>
            <select
              aria-label="Filter by employee"
              value={employeeFilter}
              onChange={(e) => {
                setEmployeeFilter(e.target.value);
                setPage(1);
              }}
              className={SELECT_CLASS}
            >
              <option value="">All employees</option>
              {empList.map((emp) => (
                <option key={emp.id} value={emp.id}>{emp.full_name}</option>
              ))}
            </select>
          </Card>

          {expenses.status === "loading" && <LoadingState label="Loading expenses" />}
          {expenses.status === "error" && (
            <ErrorState title="Could not load expenses" message={expenses.error.message} onRetry={expenses.reload} />
          )}
          {expenses.status === "success" && expenses.data.results.length === 0 && (
            <EmptyState
              title="No expenses found"
              description="Record shop rent, electricity, transport, packaging, or salaries to reflect operating outflows."
            />
          )}
          {expenses.status === "success" && expenses.data.results.length > 0 && (
            <div className="space-y-3">
              <div className={TABLE_SHELL_CLASS}>
                <table className="w-full min-w-[700px] text-left">
                  <thead className={TABLE_HEAD_CLASS}>
                    <tr>
                      <th className="px-3 py-2">Expense #</th>
                      <th className="px-2.5 py-2">Date</th>
                      <th className="px-2.5 py-2">Category &amp; Description</th>
                      <th className="px-2.5 py-2">Method / Paid To</th>
                      <th className="px-2.5 py-2 text-right">Amount</th>
                      <th className="px-2.5 py-2">Status</th>
                      {canManage && <th className="px-3 py-2 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className={TABLE_BODY_CLASS}>
                    {expenses.data.results.map((exp) => (
                      <tr key={exp.id} className={TABLE_ROW_CLASS}>
                        <td className="px-3 py-2 whitespace-nowrap font-mono text-xs font-semibold text-text">{exp.expense_number}</td>
                        <td className="px-2.5 py-2 whitespace-nowrap text-muted">{formatDate(exp.expense_date)}</td>
                        <td className="px-2.5 py-2">
                          <div className="font-medium text-text">{exp.category_name}</div>
                          <div className="text-xs text-muted">{exp.description}</div>
                        </td>
                        <td className="px-2.5 py-2 text-xs text-muted">
                          <div>{exp.payment_method}</div>
                          {exp.paid_to && <div>{exp.paid_to}</div>}
                        </td>
                        <td className="px-2.5 py-2 text-right whitespace-nowrap font-semibold tabular-nums text-text">{formatINR(exp.amount)}</td>
                        <td className="px-2.5 py-2">
                          <Badge variant={exp.status === "POSTED" ? "success" : exp.status === "DRAFT" ? "warning" : "danger"}>
                            {exp.status === "POSTED" ? "Posted" : exp.status === "DRAFT" ? "Draft" : "Reversed"}
                          </Badge>
                        </td>
                        {canManage && (
                          <td className="px-3 py-2 text-right">
                            <div className="flex justify-end gap-1.5">
                              {exp.status === "DRAFT" && (
                                <>
                                  <Button size="sm" variant="secondary" leftIcon="edit" onClick={() => openEditDraft(exp)}>Edit</Button>
                                  <Button size="sm" variant="primary" leftIcon="check" onClick={() => handlePostDraft(exp)}>Post</Button>
                                </>
                              )}
                              {exp.status === "POSTED" && exp.category_name === "Employee Salaries" && (
                                <Badge variant="neutral">Via Employees</Badge>
                              )}
                              {exp.status === "POSTED" && exp.category_name !== "Employee Salaries" && (
                                <Button
                                  size="sm"
                                  variant="dangerOutline"
                                  leftIcon="rotateCcw"
                                  onClick={() => {
                                    setReverseTarget(exp);
                                    setReverseReason("");
                                    setModalError(null);
                                  }}
                                >
                                  Reverse
                                </Button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                count={expenses.data.count}
                noun="expenses"
                hasPrev={Boolean(expenses.data.previous)}
                hasNext={Boolean(expenses.data.next)}
                onPrev={() => setPage((p) => Math.max(1, p - 1))}
                onNext={() => setPage((p) => p + 1)}
              />
            </div>
          )}
        </div>
      )}

      {tab === "recurring" && (
        <div className="space-y-4">
          {recurring.status === "loading" && <LoadingState label="Loading recurring templates" />}
          {recurring.status === "success" && recurring.data.results.length === 0 && (
            <EmptyState
              title="No recurring expense templates yet"
              description="Add recurring templates for monthly rent, electricity, or internet. Templates require explicit Owner posting each month and never auto-pay."
            />
          )}
          {recurring.status === "success" && recurring.data.results.length > 0 && (
            <div className={TABLE_SHELL_CLASS}>
              <table className="w-full min-w-[660px] text-left text-sm">
                <thead className={TABLE_HEAD_CLASS}>
                  <tr>
                    <th className="px-3 py-2">Template Title</th>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2">Account / Due Day</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                    {canManage && <th className="px-3 py-2 text-right">Explicit Post</th>}
                  </tr>
                </thead>
                <tbody className={TABLE_BODY_CLASS}>
                  {recurring.data.results.map((tpl) => (
                    <tr key={tpl.id} className={TABLE_ROW_CLASS}>
                      <td className="px-3 py-2">
                        <div className="font-medium text-text">{tpl.title}</div>
                        <div className="text-xs text-muted">{tpl.description}</div>
                      </td>
                      <td className="px-3 py-2 text-muted">{tpl.category_name}</td>
                      <td className="px-3 py-2 text-xs text-muted">
                        {tpl.payment_method} · Day {tpl.day_of_month}
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap font-semibold tabular-nums">{formatINR(tpl.amount)}</td>
                      {canManage && (
                        <td className="px-3 py-2 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setPostTplTarget(tpl);
                              setPostTplPeriod(currentPeriod());
                              setPostTplDate(todayISO());
                              setPostTplAmount(tpl.amount);
                              setModalError(null);
                            }}
                          >
                            Post Period
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "categories" && (
        <div className={TABLE_SHELL_CLASS}>
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead className={TABLE_HEAD_CLASS}>
              <tr>
                <th className="px-3 py-2">Category Name</th>
                <th className="px-3 py-2">P&amp;L Group</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Status</th>
                {canManage && <th className="px-3 py-2 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className={TABLE_BODY_CLASS}>
              {catList.map((c) => (
                <tr key={c.id} className={TABLE_ROW_CLASS}>
                  <td className="px-3 py-2 font-medium text-text">{c.name}</td>
                  <td className="px-3 py-2 text-xs text-muted">{c.group}</td>
                  <td className="px-3 py-2">
                    <Badge variant={c.is_system ? "forest" : "neutral"}>{c.is_system ? "System" : "Custom"}</Badge>
                  </td>
                  <td className="px-3 py-2">
                    <Badge variant={c.is_active ? "success" : "danger"}>{c.is_active ? "Active" : "Inactive"}</Badge>
                  </td>
                  {canManage && (
                    <td className="px-3 py-2 text-right">
                      <Button size="sm" variant="secondary" onClick={() => toggleCategoryActive(c)}>
                        {c.is_active ? "Deactivate" : "Activate"}
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {expModalOpen && (
        <Modal
          title={editingExp ? `Edit Draft · ${editingExp.expense_number}` : "Record Expense"}
          maxWidth="max-w-xl"
          onClose={() => setExpModalOpen(false)}
        >
          <form onSubmit={handleSaveExpense} className="space-y-4">
            {modalError && <Banner variant="error">{modalError}</Banner>}
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="exp-date" label="Expense date" required>
                <input id="exp-date" type="date" required value={expDate} onChange={(e) => setExpDate(e.target.value)} className={INPUT_CLASS} />
              </FormField>
              <FormField id="exp-cat" label="Category" required>
                <select id="exp-cat" required value={expCategory} onChange={(e) => setExpCategory(e.target.value)} className={SELECT_CLASS}>
                  {activeCats.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </FormField>
              <FormField id="exp-amt" label="Amount (₹)" required>
                <input id="exp-amt" type="number" step="0.01" min="0.01" required value={expAmount} onChange={(e) => setExpAmount(e.target.value)} className={INPUT_CLASS} />
              </FormField>
              <FormField id="exp-method" label="Payment account" required>
                <select id="exp-method" value={expMethod} onChange={(e) => setExpMethod(e.target.value as AccountCode)} className={SELECT_CLASS}>
                  <option value="CASH">Physical Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK">Bank Account</option>
                </select>
              </FormField>
            </div>
            <FormField id="exp-desc" label="Description" required>
              <input id="exp-desc" required value={expDesc} onChange={(e) => setExpDesc(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="exp-paidto" label="Paid to">
                <input id="exp-paidto" value={expPaidTo} onChange={(e) => setExpPaidTo(e.target.value)} className={INPUT_CLASS} />
              </FormField>
              <FormField id="exp-ref" label="Reference / Invoice #">
                <input id="exp-ref" value={expRef} onChange={(e) => setExpRef(e.target.value)} className={INPUT_CLASS} />
              </FormField>
              <FormField id="exp-emp" label="Employee (optional)">
                <select id="exp-emp" value={expEmployee} onChange={(e) => setExpEmployee(e.target.value)} className={SELECT_CLASS}>
                  <option value="">None</option>
                  {empList.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.full_name}</option>
                  ))}
                </select>
              </FormField>
              <FormField id="exp-att" label="Bill / Attachment note">
                <input id="exp-att" value={expAttachment} onChange={(e) => setExpAttachment(e.target.value)} className={INPUT_CLASS} />
              </FormField>
            </div>
            <FormField id="exp-notes" label="Notes">
              <textarea id="exp-notes" rows={2} value={expNotes} onChange={(e) => setExpNotes(e.target.value)} className={TEXTAREA_CLASS} />
            </FormField>
            {!editingExp && (
              <label className="flex items-center gap-2 text-sm text-text">
                <input type="checkbox" checked={postNow} onChange={(e) => setPostNow(e.target.checked)} className="size-4 accent-ink" />
                Post immediately (writes outflow to Cashbook)
              </label>
            )}
            <div className="flex justify-end gap-2 border-t border-line pt-3">
              <Button type="button" variant="secondary" onClick={() => setExpModalOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>{editingExp ? "Save Draft" : postNow ? "Post Expense" : "Save Draft"}</Button>
            </div>
          </form>
        </Modal>
      )}

      {reverseTarget && (
        <Modal title={`Reverse ${reverseTarget.expense_number}?`} onClose={() => setReverseTarget(null)}>
          <form onSubmit={handleReverseExpense} className="space-y-4">
            {modalError && <Banner variant="error">{modalError}</Banner>}
            <p className="text-sm text-muted">
              Reversing restores {formatINR(reverseTarget.amount)} back into {reverseTarget.payment_method} via an auditable Cashbook reversal entry.
            </p>
            <FormField id="rev-exp-reason" label="Reversal reason" required>
              <input id="rev-exp-reason" required value={reverseReason} onChange={(e) => setReverseReason(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setReverseTarget(null)}>Cancel</Button>
              <Button type="submit" variant="danger" loading={saving}>Confirm Reversal</Button>
            </div>
          </form>
        </Modal>
      )}

      {catOpen && (
        <Modal title="Add Expense Category" onClose={() => setCatOpen(false)}>
          <form onSubmit={handleCreateCategory} className="space-y-4">
            {modalError && <Banner variant="error">{modalError}</Banner>}
            <FormField id="cat-name" label="Category name" required>
              <input id="cat-name" required value={catName} onChange={(e) => setCatName(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <FormField id="cat-group" label="P&L Group">
              <select id="cat-group" value={catGroup} onChange={(e) => setCatGroup(e.target.value)} className={SELECT_CLASS}>
                <option value="RENT">Rent</option>
                <option value="UTILITIES">Utilities</option>
                <option value="SALARIES">Salaries</option>
                <option value="TRANSPORT">Transport</option>
                <option value="PACKAGING">Packaging</option>
                <option value="MAINTENANCE">Maintenance &amp; Cleaning</option>
                <option value="OTHER">Other Operating</option>
              </select>
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setCatOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Create Category</Button>
            </div>
          </form>
        </Modal>
      )}

      {tplOpen && (
        <Modal title="New Recurring Expense Template" onClose={() => setTplOpen(false)}>
          <form onSubmit={handleCreateTemplate} className="space-y-3">
            {modalError && <Banner variant="error">{modalError}</Banner>}
            <FormField id="tpl-title" label="Template title" required>
              <input id="tpl-title" required value={tplTitle} onChange={(e) => setTplTitle(e.target.value)} placeholder="e.g. Monthly Shop Rent" className={INPUT_CLASS} />
            </FormField>
            <FormField id="tpl-cat" label="Category" required>
              <select id="tpl-cat" value={tplCat} onChange={(e) => setTplCat(e.target.value)} className={SELECT_CLASS}>
                {activeCats.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </FormField>
            <FormField id="tpl-desc" label="Description" required>
              <input id="tpl-desc" required value={tplDesc} onChange={(e) => setTplDesc(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <div className="grid gap-3 sm:grid-cols-3">
              <FormField id="tpl-amt" label="Amount (₹)" required>
                <input id="tpl-amt" type="number" step="0.01" min="0.01" required value={tplAmount} onChange={(e) => setTplAmount(e.target.value)} className={INPUT_CLASS} />
              </FormField>
              <FormField id="tpl-method" label="Account">
                <select id="tpl-method" value={tplMethod} onChange={(e) => setTplMethod(e.target.value as AccountCode)} className={SELECT_CLASS}>
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK">Bank</option>
                </select>
              </FormField>
              <FormField id="tpl-day" label="Day (1–28)">
                <input id="tpl-day" type="number" min="1" max="28" value={tplDay} onChange={(e) => setTplDay(e.target.value)} className={INPUT_CLASS} />
              </FormField>
            </div>
            <FormField id="tpl-paid" label="Paid to">
              <input id="tpl-paid" value={tplPaidTo} onChange={(e) => setTplPaidTo(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setTplOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Save Template</Button>
            </div>
          </form>
        </Modal>
      )}

      {postTplTarget && (
        <Modal title={`Post Recurring: ${postTplTarget.title}`} onClose={() => setPostTplTarget(null)}>
          <form onSubmit={handlePostRecurring} className="space-y-4">
            {modalError && <Banner variant="error">{modalError}</Banner>}
            <p className="text-xs text-muted">
              Explicit confirmation prevents duplicate billing within the same period ({postTplPeriod}).
            </p>
            <FormField id="post-tpl-period" label="Period (YYYY-MM)" required>
              <input id="post-tpl-period" required pattern="\d{4}-(0[1-9]|1[0-2])" value={postTplPeriod} onChange={(e) => setPostTplPeriod(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <FormField id="post-tpl-date" label="Posting date" required>
              <input id="post-tpl-date" type="date" required value={postTplDate} onChange={(e) => setPostTplDate(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <FormField id="post-tpl-amt" label="Amount (₹)" required>
              <input id="post-tpl-amt" type="number" step="0.01" min="0.01" required value={postTplAmount} onChange={(e) => setPostTplAmount(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setPostTplTarget(null)}>Cancel</Button>
              <Button type="submit" loading={saving}>Post Expense Now</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
