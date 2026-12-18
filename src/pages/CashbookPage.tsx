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
  StatCard,
  TABLE_BODY_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_CLASS,
  TABLE_SHELL_CLASS,
} from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { useAuth } from "../modules/auth/AuthContext";
import {
  approveDailyClosing,
  fetchCashbookAccounts,
  fetchCashbookTransactions,
  fetchDailyClosingPreview,
  fetchDailyClosings,
  postAccountTransfer,
  postDailyCashClosing,
  postManualCashbookEntry,
  postSupplierPayment,
  reverseCashbookTransaction,
  setCashbookOpeningBalance,
} from "../services/cashbook";
import { extractErrorMessage } from "../utils/errors";
import { fetchPurchases } from "../services/purchases";
import { fetchSuppliers } from "../services/suppliers";
import type { AccountCode, CashbookTransaction } from "../types/api";
import { formatDate, formatINR } from "../utils/format";

type Tab = "ledger" | "flows" | "closing";

const PROTECTED_TYPES = new Set([
  "SALE_COLLECTION",
  "SALES_REFUND",
  "SALE_REVERSAL_OUT",
  "SHOP_EXPENSE",
  "SALARY_PAYMENT",
  "TRANSFER_IN",
  "TRANSFER_OUT",
  "OPENING_BALANCE",
]);

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function CashbookPage() {
  const { can } = useAuth();
  const canManage = can("cashbook.manage");
  const canSuppliers = can("suppliers.manage");
  const canPurchases = can("purchases.view");

  const [tab, setTab] = useState<Tab>("ledger");
  const [banner, setBanner] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const accountsLoader = useCallback((signal: AbortSignal) => fetchCashbookAccounts(signal), []);
  const accounts = useAsync(accountsLoader);

  // Filters for ledger
  const [accFilter, setAccFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const txLoader = useCallback(
    (signal: AbortSignal) =>
      fetchCashbookTransactions(
        {
          account: accFilter || undefined,
          transaction_type: typeFilter || undefined,
          search: search.trim() || undefined,
          page,
        },
        signal,
      ),
    [accFilter, typeFilter, search, page],
  );
  const txs = useAsync(txLoader);

  const supLoader = useCallback(
    (signal: AbortSignal) => (canSuppliers ? fetchSuppliers({ is_active: "true" }, signal) : Promise.resolve(null)),
    [canSuppliers],
  );
  const suppliers = useAsync(supLoader);

  const poLoader = useCallback(
    (signal: AbortSignal) => (canPurchases ? fetchPurchases({}, signal) : Promise.resolve(null)),
    [canPurchases],
  );
  const purchases = useAsync(poLoader);

  // Daily closing date & preview
  const [closingDate, setClosingDate] = useState(todayISO());
  const previewLoader = useCallback(
    (signal: AbortSignal) => fetchDailyClosingPreview(closingDate, signal),
    [closingDate],
  );
  const closingPreview = useAsync(previewLoader);
  const closingsLoader = useCallback((signal: AbortSignal) => fetchDailyClosings(1, signal), []);
  const closings = useAsync(closingsLoader);

  const [actualCash, setActualCash] = useState("");
  const [closingNotes, setClosingNotes] = useState("");

  // Opening balance modal
  const [openingModalAcc, setOpeningModalAcc] = useState<AccountCode | null>(null);
  const [openingAmt, setOpeningAmt] = useState("0.00");
  const [openingDate, setOpeningDate] = useState(todayISO());

  // Manual cash flow form
  const [manAccount, setManAccount] = useState<AccountCode>("CASH");
  const [manType, setManType] = useState<"OWNER_CAPITAL" | "OTHER_INCOME" | "OWNER_DRAWING" | "OTHER_OUTFLOW">("OWNER_CAPITAL");
  const [manAmount, setManAmount] = useState("");
  const [manDate, setManDate] = useState(todayISO());
  const [manDesc, setManDesc] = useState("");
  const [manRef, setManRef] = useState("");

  // Supplier payment form
  const [spSupplier, setSpSupplier] = useState("");
  const [spPurchase, setSpPurchase] = useState("");
  const [spAccount, setSpAccount] = useState<AccountCode>("BANK");
  const [spAmount, setSpAmount] = useState("");
  const [spDate, setSpDate] = useState(todayISO());
  const [spRef, setSpRef] = useState("");

  // Account transfer form
  const [trFrom, setTrFrom] = useState<AccountCode>("CASH");
  const [trTo, setTrTo] = useState<AccountCode>("BANK");
  const [trAmount, setTrAmount] = useState("");
  const [trDate, setTrDate] = useState(todayISO());
  const [trDesc, setTrDesc] = useState("Bank deposit");

  // Reversal modal
  const [revTarget, setRevTarget] = useState<CashbookTransaction | null>(null);
  const [revReason, setRevReason] = useState("");
  const [busy, setBusy] = useState(false);

  const accList = accounts.status === "success" ? accounts.data.accounts : [];
  const supList = suppliers.status === "success" && suppliers.data ? suppliers.data.results : [];
  const poList = purchases.status === "success" && purchases.data ? purchases.data.results.filter((p) => p.status !== "CANCELLED") : [];

  function reloadAll() {
    accounts.reload();
    txs.reload();
    closingPreview.reload();
    closings.reload();
  }

  async function handleSetOpening(e: FormEvent) {
    e.preventDefault();
    if (!openingModalAcc) return;
    setBusy(true);
    setBanner(null);
    try {
      await setCashbookOpeningBalance({
        account: openingModalAcc,
        opening_balance: openingAmt || "0.00",
        effective_date: openingDate,
      });
      setBanner({ kind: "success", text: `Opening balance saved for ${openingModalAcc}.` });
      setOpeningModalAcc(null);
      reloadAll();
    } catch (err) {
      setBanner({ kind: "error", text: extractErrorMessage(err, "Could not save opening balance.") });
    } finally {
      setBusy(false);
    }
  }

  async function handleManualEntry(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    try {
      const tx = await postManualCashbookEntry({
        account: manAccount,
        transaction_type: manType,
        amount: manAmount,
        transaction_date: manDate,
        description: manDesc.trim(),
        reference: manRef.trim(),
      });
      setBanner({ kind: "success", text: `Posted ${tx.transaction_number} (${tx.transaction_type}).` });
      setManAmount("");
      setManDesc("");
      setManRef("");
      reloadAll();
    } catch (err) {
      setBanner({ kind: "error", text: extractErrorMessage(err, "Could not post cashbook entry.") });
    } finally {
      setBusy(false);
    }
  }

  async function handleSupplierPayment(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    try {
      const tx = await postSupplierPayment({
        supplier: spSupplier,
        purchase: spPurchase || null,
        account: spAccount,
        amount: spAmount,
        transaction_date: spDate,
        reference: spRef.trim(),
      });
      setBanner({ kind: "success", text: `Supplier payment ${tx.transaction_number} (${formatINR(tx.amount_out)}) recorded.` });
      setSpAmount("");
      setSpRef("");
      reloadAll();
    } catch (err) {
      setBanner({ kind: "error", text: extractErrorMessage(err, "Could not record supplier payment.") });
    } finally {
      setBusy(false);
    }
  }

  async function handleTransfer(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    try {
      await postAccountTransfer({
        from_account: trFrom,
        to_account: trTo,
        amount: trAmount,
        transaction_date: trDate,
        description: trDesc.trim(),
      });
      setBanner({ kind: "success", text: `Transferred ${formatINR(trAmount)} from ${trFrom} to ${trTo}.` });
      setTrAmount("");
      reloadAll();
    } catch (err) {
      setBanner({ kind: "error", text: extractErrorMessage(err, "Could not transfer between accounts.") });
    } finally {
      setBusy(false);
    }
  }

  async function handlePostClosing(approveNow: boolean) {
    setBusy(true);
    setBanner(null);
    try {
      const res = await postDailyCashClosing({
        closing_date: closingDate,
        actual_counted_cash: actualCash || "0.00",
        closing_notes: closingNotes.trim(),
        approve_now: approveNow,
      });
      setBanner({
        kind: "success",
        text: `Daily closing ${res.closing_number} recorded (${res.status}). Difference: ${formatINR(res.difference)}.`,
      });
      setActualCash("");
      setClosingNotes("");
      reloadAll();
    } catch (err) {
      setBanner({ kind: "error", text: extractErrorMessage(err, "Could not close daily cash.") });
    } finally {
      setBusy(false);
    }
  }

  async function handleApproveClosing(id: string) {
    setBusy(true);
    setBanner(null);
    try {
      const res = await approveDailyClosing(id);
      setBanner({ kind: "success", text: `Daily closing ${res.closing_number} approved and locked.` });
      reloadAll();
    } catch (err) {
      setBanner({ kind: "error", text: extractErrorMessage(err, "Could not approve closing.") });
    } finally {
      setBusy(false);
    }
  }

  async function handleReverseTx(e: FormEvent) {
    e.preventDefault();
    if (!revTarget) return;
    setBusy(true);
    setBanner(null);
    try {
      const comp = await reverseCashbookTransaction(revTarget.id, revReason.trim());
      setBanner({ kind: "success", text: `Posted reversal ${comp.transaction_number}.` });
      setRevTarget(null);
      setRevReason("");
      reloadAll();
    } catch (err) {
      setBanner({ kind: "error", text: extractErrorMessage(err, "Could not reverse transaction.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Cashbook"
        subtitle="Track Cash, UPI, and Bank balances, transfers, and daily cash closing."
      />

      {banner && <Banner variant={banner.kind}>{banner.text}</Banner>}

      {/* Separate account balance cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        {accList.map((acc) => (
          <Card key={acc.id} className={`px-3.5 py-2.5 ${acc.code === "CASH" ? "border-l-4 border-l-ink" : acc.code === "UPI" ? "border-l-4 border-l-bronze" : ""}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">{acc.name}</div>
                <div className="mt-1 font-display text-lg font-bold tabular-nums text-text sm:text-xl">{formatINR(acc.current_balance)}</div>
              </div>
              <Badge variant={acc.code === "CASH" ? "forest" : acc.code === "UPI" ? "bronze" : "neutral"}>
                {acc.code}
              </Badge>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
              <span>
                {acc.opening_set
                  ? `Opening: ${formatINR(acc.opening_balance)} (${formatDate(acc.opening_date)})`
                  : "Opening balance not set"}
              </span>
              {canManage && !acc.opening_set && (
                <Button
                  size="sm"
                  variant="soft"
                  onClick={() => {
                    setOpeningModalAcc(acc.code);
                    setOpeningAmt("0.00");
                    setOpeningDate(todayISO());
                  }}
                >
                  Set Opening
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>

      <Tabs
        ariaLabel="Cashbook workspace"
        active={tab}
        onChange={setTab}
        items={[
          { key: "ledger", label: "Ledger Entries", icon: "cashbook" },
          { key: "flows", label: "Record & Transfers", icon: "wallet" },
          { key: "closing", label: "Daily Cash Closing", icon: "check" },
        ]}
      />

      {tab === "ledger" && (
        <div className="space-y-3.5">
          <Card className="grid gap-2.5 px-3 py-2.5 sm:grid-cols-2 xl:grid-cols-[1fr_11rem_13rem]">
            <input
              aria-label="Search cashbook"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search tx #, description, reference, supplier…"
              className={INPUT_CLASS}
            />
            <select
              aria-label="Filter account"
              value={accFilter}
              onChange={(e) => {
                setAccFilter(e.target.value);
                setPage(1);
              }}
              className={SELECT_CLASS}
            >
              <option value="">All accounts</option>
              <option value="CASH">Physical Cash</option>
              <option value="UPI">UPI Collections</option>
              <option value="BANK">Bank Account</option>
            </select>
            <select
              aria-label="Filter transaction type"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className={SELECT_CLASS}
            >
              <option value="">All types</option>
              <option value="SALE_COLLECTION">Sale Collection</option>
              <option value="SHOP_EXPENSE">Shop Expense</option>
              <option value="SALARY_PAYMENT">Salary Payment</option>
              <option value="SUPPLIER_PAYMENT">Supplier Payment</option>
              <option value="SALES_REFUND">Customer Refund</option>
              <option value="TRANSFER_OUT">Transfer Out</option>
              <option value="TRANSFER_IN">Transfer In</option>
              <option value="OWNER_CAPITAL">Owner Capital</option>
              <option value="OWNER_DRAWING">Owner Drawing</option>
            </select>
          </Card>

          {txs.status === "loading" && <LoadingState label="Loading cashbook ledger" />}
          {txs.status === "error" && (
            <ErrorState title="Could not load cashbook" message={txs.error.message} onRetry={txs.reload} />
          )}
          {txs.status === "success" && txs.data.results.length === 0 && (
            <EmptyState
              title="No cashbook transactions yet"
              description="Counter sales, shop expenses, supplier payments, transfers, and opening balances appear here automatically."
            />
          )}
          {txs.status === "success" && txs.data.results.length > 0 && (
            <div className="space-y-3">
              <div className={TABLE_SHELL_CLASS}>
                <table className="w-full min-w-[640px] text-left">
                  <thead className={TABLE_HEAD_CLASS}>
                    <tr>
                      <th className="px-2.5 py-2 xl:px-3">Tx #</th>
                      <th className="px-2.5 py-2">Date</th>
                      <th className="px-2.5 py-2">Account &amp; Type</th>
                      <th className="px-2.5 py-2">Description</th>
                      <th className="px-2.5 py-2 text-right">Money In</th>
                      <th className="px-2.5 py-2 text-right">Money Out</th>
                      <th className="px-2.5 py-2 text-right">Balance</th>
                      {canManage && <th className="px-2.5 py-2 text-right xl:px-3">Action</th>}
                    </tr>
                  </thead>
                  <tbody className={TABLE_BODY_CLASS}>
                    {txs.data.results.map((t) => {
                      const isProt = PROTECTED_TYPES.has(t.transaction_type) || t.is_reversed || Boolean(t.reversed_transaction);
                      return (
                        <tr key={t.id} className={TABLE_ROW_CLASS}>
                          <td className="px-2.5 py-2 whitespace-nowrap font-mono text-xs font-semibold xl:px-3">{t.transaction_number}</td>
                          <td className="px-2.5 py-2 whitespace-nowrap text-muted">{formatDate(t.transaction_date)}</td>
                          <td className="px-2.5 py-2">
                            <div className="text-xs font-semibold text-text">{t.account_code}</div>
                            <div className="text-[11px] text-muted">{t.transaction_type.replaceAll("_", " ")}</div>
                          </td>
                          <td className="px-2.5 py-2 text-xs text-text">
                            <div>{t.description}</div>
                            {t.reference && <div className="font-mono text-[11px] text-muted">Ref: {t.reference}</div>}
                          </td>
                          <td className="px-2.5 py-2 text-right whitespace-nowrap font-medium tabular-nums text-moss">
                            {Number(t.amount_in) > 0 ? formatINR(t.amount_in) : "—"}
                          </td>
                          <td className="px-2.5 py-2 text-right whitespace-nowrap font-medium tabular-nums text-brick">
                            {Number(t.amount_out) > 0 ? formatINR(t.amount_out) : "—"}
                          </td>
                          <td className="px-2.5 py-2 text-right whitespace-nowrap font-semibold tabular-nums text-text">{formatINR(t.balance_after)}</td>
                          {canManage && (
                            <td className="px-2.5 py-2 text-right xl:px-3">
                              {!isProt ? (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => {
                                    setRevTarget(t);
                                    setRevReason("");
                                  }}
                                >
                                  Reverse
                                </Button>
                              ) : (
                                <Badge variant="neutral">{t.is_reversed ? "Reversed" : "Linked"}</Badge>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                count={txs.data.count}
                noun="transactions"
                hasPrev={Boolean(txs.data.previous)}
                hasNext={Boolean(txs.data.next)}
                onPrev={() => setPage((p) => Math.max(1, p - 1))}
                onNext={() => setPage((p) => p + 1)}
              />
            </div>
          )}
        </div>
      )}

      {tab === "flows" && canManage && (
        <div className="grid min-w-0 gap-4 xl:grid-cols-3">
          {/* 1. Manual Capital / Drawing / Other */}
          <Card className="p-4">
            <h2 className="font-display text-base font-bold text-text">1. Capital, Drawings &amp; Other Flows</h2>
            <p className="mt-1 text-xs text-muted">
              Owner capital introduced and drawings stay separate from Sales Revenue and Operating Expenses.
            </p>
            <form onSubmit={handleManualEntry} className="mt-4 space-y-3">
              <FormField id="man-acc" label="Account">
                <select id="man-acc" value={manAccount} onChange={(e) => setManAccount(e.target.value as AccountCode)} className={SELECT_CLASS}>
                  <option value="CASH">Physical Cash</option>
                  <option value="UPI">UPI Collections</option>
                  <option value="BANK">Bank Account</option>
                </select>
              </FormField>
              <FormField id="man-type" label="Flow Type">
                <select
                  id="man-type"
                  value={manType}
                  onChange={(e) =>
                    setManType(
                      e.target.value as "OWNER_CAPITAL" | "OTHER_INCOME" | "OWNER_DRAWING" | "OTHER_OUTFLOW",
                    )
                  }
                  className={SELECT_CLASS}
                >
                  <option value="OWNER_CAPITAL">Owner Cash/Capital Introduced (+)</option>
                  <option value="OTHER_INCOME">Other Approved Income (+)</option>
                  <option value="OWNER_DRAWING">Owner Withdrawal / Drawing (−)</option>
                  <option value="OTHER_OUTFLOW">Other Approved Outflow (−)</option>
                </select>
              </FormField>
              <div className="grid gap-2 sm:grid-cols-2">
                <FormField id="man-amt" label="Amount (₹)" required>
                  <input id="man-amt" type="number" step="0.01" min="0.01" required value={manAmount} onChange={(e) => setManAmount(e.target.value)} className={INPUT_CLASS} />
                </FormField>
                <FormField id="man-date" label="Date" required>
                  <input id="man-date" type="date" required value={manDate} onChange={(e) => setManDate(e.target.value)} className={INPUT_CLASS} />
                </FormField>
              </div>
              <FormField id="man-desc" label="Description" required>
                <input id="man-desc" required value={manDesc} onChange={(e) => setManDesc(e.target.value)} className={INPUT_CLASS} />
              </FormField>
              <FormField id="man-ref" label="Reference">
                <input id="man-ref" value={manRef} onChange={(e) => setManRef(e.target.value)} className={INPUT_CLASS} />
              </FormField>
              <Button type="submit" loading={busy} className="w-full">Post Cashbook Flow</Button>
            </form>
          </Card>

          {/* 2. Supplier Payment */}
          <Card className="p-4">
            <h2 className="font-display text-base font-bold text-text">2. Supplier Payment</h2>
            <p className="mt-1 text-xs text-muted">
              Settles purchase payables from Cash, UPI, or Bank without double-counting inventory purchases as expenses.
            </p>
            <form onSubmit={handleSupplierPayment} className="mt-4 space-y-3">
              <FormField id="sp-sup" label="Supplier" required>
                <select id="sp-sup" required value={spSupplier} onChange={(e) => setSpSupplier(e.target.value)} className={SELECT_CLASS}>
                  <option value="">Select supplier…</option>
                  {supList.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </FormField>
              <FormField id="sp-po" label="Purchase Order (optional)">
                <select id="sp-po" value={spPurchase} onChange={(e) => setSpPurchase(e.target.value)} className={SELECT_CLASS}>
                  <option value="">General supplier account payment</option>
                  {poList
                    .filter((p) => !spSupplier || p.supplier === spSupplier)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.purchase_number} ({formatINR(p.total_cost)})
                      </option>
                    ))}
                </select>
              </FormField>
              <div className="grid gap-2 sm:grid-cols-2">
                <FormField id="sp-acc" label="Paid From">
                  <select id="sp-acc" value={spAccount} onChange={(e) => setSpAccount(e.target.value as AccountCode)} className={SELECT_CLASS}>
                    <option value="CASH">Physical Cash</option>
                    <option value="UPI">UPI Collections</option>
                    <option value="BANK">Bank Account</option>
                  </select>
                </FormField>
                <FormField id="sp-date" label="Date" required>
                  <input id="sp-date" type="date" required value={spDate} onChange={(e) => setSpDate(e.target.value)} className={INPUT_CLASS} />
                </FormField>
              </div>
              <FormField id="sp-amt" label="Amount (₹)" required>
                <input id="sp-amt" type="number" step="0.01" min="0.01" required value={spAmount} onChange={(e) => setSpAmount(e.target.value)} className={INPUT_CLASS} />
              </FormField>
              <FormField id="sp-ref" label="Reference / UTR">
                <input id="sp-ref" value={spRef} onChange={(e) => setSpRef(e.target.value)} className={INPUT_CLASS} />
              </FormField>
              <Button type="submit" loading={busy} className="w-full">Record Supplier Payment</Button>
            </form>
          </Card>

          {/* 3. Bank Deposit / Account Transfer */}
          <Card className="p-4">
            <h2 className="font-display text-base font-bold text-text">3. Bank Deposits &amp; Transfers</h2>
            <p className="mt-1 text-xs text-muted">
              Moves funds between Cash, UPI, and Bank without inflating Sales or Operating Expenses.
            </p>
            <form onSubmit={handleTransfer} className="mt-4 space-y-3">
              <FormField id="tr-from" label="From Account">
                <select id="tr-from" value={trFrom} onChange={(e) => setTrFrom(e.target.value as AccountCode)} className={SELECT_CLASS}>
                  <option value="CASH">Physical Cash</option>
                  <option value="UPI">UPI Collections</option>
                  <option value="BANK">Bank Account</option>
                </select>
              </FormField>
              <FormField id="tr-to" label="To Account">
                <select id="tr-to" value={trTo} onChange={(e) => setTrTo(e.target.value as AccountCode)} className={SELECT_CLASS}>
                  <option value="BANK">Bank Account</option>
                  <option value="CASH">Physical Cash</option>
                  <option value="UPI">UPI Collections</option>
                </select>
              </FormField>
              <div className="grid gap-2 sm:grid-cols-2">
                <FormField id="tr-amt" label="Amount (₹)" required>
                  <input id="tr-amt" type="number" step="0.01" min="0.01" required value={trAmount} onChange={(e) => setTrAmount(e.target.value)} className={INPUT_CLASS} />
                </FormField>
                <FormField id="tr-date" label="Transfer Date" required>
                  <input id="tr-date" type="date" required value={trDate} onChange={(e) => setTrDate(e.target.value)} className={INPUT_CLASS} />
                </FormField>
              </div>
              <FormField id="tr-desc" label="Description">
                <input id="tr-desc" value={trDesc} onChange={(e) => setTrDesc(e.target.value)} className={INPUT_CLASS} />
              </FormField>
              <Button type="submit" loading={busy} className="w-full">Transfer Funds</Button>
            </form>
          </Card>
        </div>
      )}

      {tab === "closing" && (
        <div className="space-y-4">
          <div className="grid min-w-0 gap-4 xl:grid-cols-12">
            <Card className="min-w-0 p-4 xl:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
                <h2 className="font-display text-base font-bold text-text">Daily Cash Reconciliation</h2>
                <input
                  aria-label="Closing date"
                  type="date"
                  value={closingDate}
                  onChange={(e) => setClosingDate(e.target.value)}
                  className={`${INPUT_CLASS} w-44`}
                />
              </div>

              {closingPreview.status === "success" && (
                <div className="mt-4 space-y-4">
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between"><dt className="text-muted">Opening Cash</dt><dd className="font-medium">{formatINR(closingPreview.data.opening_cash)}</dd></div>
                    <div className="flex justify-between"><dt className="text-moss">+ Cash Sales Received</dt><dd className="font-medium text-moss">{formatINR(closingPreview.data.cash_sales)}</dd></div>
                    <div className="flex justify-between"><dt className="text-moss">+ Other Cash In (Capital / Withdrawals)</dt><dd className="font-medium text-moss">{formatINR(closingPreview.data.other_cash_in)}</dd></div>
                    <div className="flex justify-between"><dt className="text-brick">− Cash Expenses &amp; Salaries</dt><dd className="font-medium text-brick">{formatINR(closingPreview.data.cash_expenses)}</dd></div>
                    <div className="flex justify-between"><dt className="text-brick">− Supplier Cash Payments</dt><dd className="font-medium text-brick">{formatINR(closingPreview.data.supplier_cash_payments)}</dd></div>
                    <div className="flex justify-between"><dt className="text-brick">− Cash Refunds</dt><dd className="font-medium text-brick">{formatINR(closingPreview.data.cash_refunds)}</dd></div>
                    <div className="flex justify-between"><dt className="text-brick">− Bank Deposits</dt><dd className="font-medium text-brick">{formatINR(closingPreview.data.bank_deposits)}</dd></div>
                    <div className="flex justify-between border-t border-line pt-2 font-display text-base font-bold text-text">
                      <dt>Expected Closing Cash</dt>
                      <dd>{formatINR(closingPreview.data.expected_closing_cash)}</dd>
                    </div>
                  </dl>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <StatCard label="UPI Balance (Separate)" value={formatINR(closingPreview.data.upi_balance)} />
                    <StatCard label="Bank Balance (Separate)" value={formatINR(closingPreview.data.bank_balance)} />
                  </div>

                  {canManage && !closingPreview.data.already_closed && (
                    <div className="space-y-3 border-t border-line pt-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <FormField id="actual-cash" label="Actual Counted Cash (₹)" required>
                          <input
                            id="actual-cash"
                            type="number"
                            step="0.01"
                            min="0"
                            value={actualCash}
                            onChange={(e) => setActualCash(e.target.value)}
                            className={INPUT_CLASS}
                          />
                        </FormField>
                        <FormField id="closing-notes" label="Closing notes">
                          <input
                            id="closing-notes"
                            value={closingNotes}
                            onChange={(e) => setClosingNotes(e.target.value)}
                            className={INPUT_CLASS}
                          />
                        </FormField>
                      </div>
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button type="button" variant="outline" loading={busy} onClick={() => handlePostClosing(false)}>
                          Save Draft Closing
                        </Button>
                        <Button type="button" loading={busy} onClick={() => handlePostClosing(true)}>
                          Approve &amp; Close Day
                        </Button>
                      </div>
                    </div>
                  )}

                  {closingPreview.data.already_closed && (
                    <Banner variant="info">
                      A daily closing record already exists for {closingDate}.
                    </Banner>
                  )}
                </div>
              )}
            </Card>

            <Card className="min-w-0 p-5 xl:col-span-6">
              <h2 className="font-display text-base font-bold text-text">Daily Closing History</h2>
              {closings.status === "success" && closings.data.results.length === 0 && (
                <p className="mt-4 text-xs text-muted">No daily cash closings recorded yet.</p>
              )}
              {closings.status === "success" && closings.data.results.length > 0 && (
                <div className={`mt-4 ${TABLE_SHELL_CLASS}`}>
                  <table className="w-full min-w-[540px] text-left text-xs">
                    <thead className={TABLE_HEAD_CLASS}>
                      <tr>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2 text-right">Expected</th>
                        <th className="px-3 py-2 text-right">Actual</th>
                        <th className="px-3 py-2 text-right">Diff</th>
                        <th className="px-3 py-2">Status</th>
                        {canManage && <th className="px-3 py-2 text-right">Action</th>}
                      </tr>
                    </thead>
                    <tbody className={TABLE_BODY_CLASS}>
                      {closings.data.results.map((c) => (
                        <tr key={c.id}>
                          <td className="px-3 py-2 font-medium">{formatDate(c.closing_date)}</td>
                          <td className="px-3 py-2 text-right">{formatINR(c.expected_closing_cash)}</td>
                          <td className="px-3 py-2 text-right font-semibold">{formatINR(c.actual_counted_cash)}</td>
                          <td className={`px-3 py-2 text-right font-semibold ${Number(c.difference) === 0 ? "text-moss" : "text-brick"}`}>
                            {formatINR(c.difference)}
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant={c.status === "CLOSED" ? "success" : "warning"}>{c.status}</Badge>
                          </td>
                          {canManage && (
                            <td className="px-3 py-2 text-right">
                              {c.status === "DRAFT" ? (
                                <Button size="sm" variant="primary" onClick={() => handleApproveClosing(c.id)}>
                                  Approve
                                </Button>
                              ) : (
                                <span className="text-[11px] text-muted">Locked</span>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {openingModalAcc && (
        <Modal title={`Set Opening Balance · ${openingModalAcc}`} onClose={() => setOpeningModalAcc(null)}>
          <form onSubmit={handleSetOpening} className="space-y-4">
            <p className="text-xs text-muted">
              Opening balances can be configured once per account and cannot be silently overwritten.
            </p>
            <FormField id="open-amt" label="Opening balance (₹)" required>
              <input id="open-amt" type="number" step="0.01" min="0" required value={openingAmt} onChange={(e) => setOpeningAmt(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <FormField id="open-date" label="Effective date" required>
              <input id="open-date" type="date" required value={openingDate} onChange={(e) => setOpeningDate(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setOpeningModalAcc(null)}>Cancel</Button>
              <Button type="submit" loading={busy}>Save Opening Balance</Button>
            </div>
          </form>
        </Modal>
      )}

      {revTarget && (
        <Modal title={`Reverse ${revTarget.transaction_number}?`} onClose={() => setRevTarget(null)}>
          <form onSubmit={handleReverseTx} className="space-y-4">
            <FormField id="rev-tx-reason" label="Mandatory reversal reason" required>
              <input id="rev-tx-reason" required value={revReason} onChange={(e) => setRevReason(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setRevTarget(null)}>Cancel</Button>
              <Button type="submit" variant="danger" loading={busy}>Confirm Reversal</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
