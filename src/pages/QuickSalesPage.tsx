import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";

import { AssociateBarcodeModal } from "../components/AssociateBarcodeModal";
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
import { isBarcodeScannerEnabled } from "../config/features";
import { useAsync } from "../hooks/useAsync";
import { useAuth } from "../modules/auth/AuthContext";
import { ApiError, makeIdempotencyKey } from "../services/http";
import { fetchStockBalances } from "../services/inventory";
import { fetchVariants } from "../services/products";
import {
  fetchSale,
  fetchSales,
  fetchSalesReturns,
  fetchSalesSummary,
  postSale,
  postSalesReturn,
  reverseSale,
} from "../services/sales";
import type {
  InventoryBalance,
  ReturnCondition,
  Sale,
  SaleStatus,
} from "../types/api";
import { formatDate, formatDateTime, formatINR } from "../utils/format";

type ActiveTab = "pos" | "history" | "returns";
type PaymentMode = "CASH" | "UPI" | "SPLIT";

interface CartLine {
  balance: InventoryBalance;
  quantity: number;
  unitPrice: string;
  lineDiscount: string;
}

interface ReturnLineDraft {
  sale_item: string;
  sku: string;
  label: string;
  returnable_qty: number;
  line_total: number;
  quantity: number;
  condition: ReturnCondition;
}

const STATUS_BADGE: Record<SaleStatus, { label: string; variant: "success" | "warning" | "neutral" | "danger" }> = {
  POSTED: { label: "Posted", variant: "success" },
  PARTIALLY_RETURNED: { label: "Partial Return", variant: "warning" },
  RETURNED: { label: "Returned", variant: "neutral" },
  REVERSED: { label: "Reversed", variant: "danger" },
};

function parseMoney(value: string): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
}

function toMoneyStr(amount: number): string {
  return (Math.round(amount * 100) / 100).toFixed(2);
}

export function QuickSalesPage() {
  const { can } = useAuth();
  const canCreate = can("sales.create");
  const canView = can("sales.view") || canCreate;
  const canReturn = can("sales.return");
  const canReverse = can("sales.reverse");
  const canValuation = can("valuation.view");
  const canAssociateBarcode = can("products.manage");
  const barcodeScannerEnabled = isBarcodeScannerEnabled();

  const [tab, setTab] = useState<ActiveTab>(canCreate ? "pos" : "history");
  const [banner, setBanner] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [barcodeInput, setBarcodeInput] = useState("");
  const [barcodeScanning, setBarcodeScanning] = useState(false);
  const [barcodeFeedback, setBarcodeFeedback] = useState<{ kind: "success" | "error" | "info"; text: string } | null>(null);
  const [unknownBarcode, setUnknownBarcode] = useState<string | null>(null);
  const [associateBarcodeTarget, setAssociateBarcodeTarget] = useState<string | null>(null);
  const barcodeInputRef = useRef<HTMLInputElement>(null);

  // Summary strip
  const summaryLoader = useCallback(
    (signal: AbortSignal) => (canView ? fetchSalesSummary(signal) : Promise.resolve(null)),
    [canView],
  );
  const summary = useAsync(summaryLoader);

  // POS stock lookup
  const [stockSearch, setStockSearch] = useState("");
  const [inStockOnly, setInStockOnly] = useState(true);
  const [stockPage, setStockPage] = useState(1);
  const stockLoader = useCallback(
    (signal: AbortSignal) =>
      fetchStockBalances(
        {
          search: stockSearch.trim() || undefined,
          in_stock: inStockOnly ? "true" : undefined,
          page: stockPage,
        },
        signal,
      ),
    [stockSearch, inStockOnly, stockPage],
  );
  const stock = useAsync(stockLoader);

  // Cart state
  const [cart, setCart] = useState<CartLine[]>([]);
  const [billDiscount, setBillDiscount] = useState("0.00");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("CASH");
  const [cashAmount, setCashAmount] = useState("0.00");
  const [upiAmount, setUpiAmount] = useState("0.00");
  const [upiReference, setUpiReference] = useState("");
  const [postingSale, setPostingSale] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<Sale | null>(null);
  const checkoutKeyRef = useRef<string>(makeIdempotencyKey());

  const { subtotal, netTotal } = useMemo(() => {
    const sub = cart.reduce((acc, line) => {
      const gross = line.quantity * parseMoney(line.unitPrice);
      const disc = Math.min(gross, parseMoney(line.lineDiscount));
      return acc + Math.max(0, gross - disc);
    }, 0);
    const bDisc = Math.min(sub, parseMoney(billDiscount));
    return {
      subtotal: Math.round(sub * 100) / 100,
      netTotal: Math.round(Math.max(0, sub - bDisc) * 100) / 100,
    };
  }, [cart, billDiscount]);

  // Keep Cash / UPI synchronized cleanly when preset mode or cart total changes
  useEffect(() => {
    if (paymentMode === "CASH") {
      setCashAmount(toMoneyStr(netTotal));
      setUpiAmount("0.00");
    } else if (paymentMode === "UPI") {
      setCashAmount("0.00");
      setUpiAmount(toMoneyStr(netTotal));
    } else {
      const cashVal = Math.min(netTotal, parseMoney(cashAmount));
      setCashAmount(toMoneyStr(cashVal));
      setUpiAmount(toMoneyStr(Math.max(0, netTotal - cashVal)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [netTotal, paymentMode]);

  function handleCashSplitChange(value: string) {
    setCashAmount(value);
    if (paymentMode === "SPLIT") {
      const cashVal = Math.min(netTotal, parseMoney(value));
      setUpiAmount(toMoneyStr(Math.max(0, netTotal - cashVal)));
    }
  }

  function addVariantToCart(bal: InventoryBalance) {
    setBanner(null);
    if (bal.qty_on_hand <= 0) return;
    setCart((prev) => {
      const existing = prev.find((c) => c.balance.variant_id === bal.variant_id);
      if (existing) {
        if (existing.quantity >= bal.qty_on_hand) return prev;
        return prev.map((c) =>
          c.balance.variant_id === bal.variant_id ? { ...c, quantity: c.quantity + 1 } : c,
        );
      }
      return [
        ...prev,
        {
          balance: bal,
          quantity: 1,
          unitPrice: bal.default_price,
          lineDiscount: "0.00",
        },
      ];
    });
  }

  async function processScannedBarcode(code: string) {
    const balRes = await fetchStockBalances({ barcode: code });
    if (balRes.results.length > 0) {
      const bal = balRes.results[0];
      if (bal.qty_on_hand <= 0) {
        setBarcodeFeedback({
          kind: "error",
          text: `${bal.brand_name} ${bal.product_name} (Size ${bal.size} · ${bal.colour} · ${bal.sku}) is out of stock (0 pairs · Price ${formatINR(bal.default_price)}).`,
        });
        return;
      }
      const existing = cart.find((c) => c.balance.variant_id === bal.variant_id);
      if (existing && existing.quantity >= bal.qty_on_hand) {
        setBarcodeFeedback({
          kind: "info",
          text: `${bal.brand_name} ${bal.product_name} (Size ${bal.size} · ${formatINR(bal.default_price)}) is already at max available stock (${bal.qty_on_hand} pairs).`,
        });
        return;
      }
      addVariantToCart(bal);
      const nextQty = (existing?.quantity ?? 0) + 1;
      setBarcodeFeedback({
        kind: "success",
        text: `Added ${bal.brand_name} ${bal.product_name} (Size ${bal.size} · ${bal.colour}) · Price ${formatINR(bal.default_price)} · Stock ${bal.qty_on_hand} · Cart qty ${nextQty}.`,
      });
      return;
    }

    const varRes = await fetchVariants({ barcode: code });
    if (varRes.results.length > 0) {
      const v = varRes.results[0];
      setBarcodeFeedback({
        kind: "error",
        text: `${v.brand_name} ${v.product_name} (Size ${v.size} · ${v.colour} · ${v.sku}) has no sellable stock recorded (Price ${formatINR(v.default_price)}).`,
      });
      return;
    }

    setUnknownBarcode(code);
    setBarcodeFeedback({
      kind: "info",
      text: `Barcode "${code}" is unknown — not registered to any product variant.`,
    });
  }

  async function handleBarcodeScan(e?: FormEvent) {
    e?.preventDefault();
    if (barcodeScanning) return;
    const code = barcodeInput.trim();
    if (!code) {
      setUnknownBarcode(null);
      setBarcodeFeedback({
        kind: "info",
        text: "Scanner input focused — scan with your USB/Bluetooth keyboard-wedge scanner or type a barcode and press Enter.",
      });
      barcodeInputRef.current?.focus();
      return;
    }
    setBarcodeScanning(true);
    setBarcodeFeedback(null);
    setUnknownBarcode(null);
    try {
      await processScannedBarcode(code);
      setBarcodeInput("");
    } catch (err) {
      setBarcodeFeedback({
        kind: "error",
        text: err instanceof ApiError ? err.message : "Could not look up manufacturer barcode.",
      });
    } finally {
      setBarcodeScanning(false);
      barcodeInputRef.current?.focus();
    }
  }

  function updateCartQty(variantId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.balance.variant_id !== variantId) return c;
          const next = Math.min(c.balance.qty_on_hand, c.quantity + delta);
          return next <= 0 ? null : { ...c, quantity: next };
        })
        .filter((c): c is CartLine => c !== null),
    );
  }

  function updateCartField(variantId: string, field: "unitPrice" | "lineDiscount", value: string) {
    setCart((prev) =>
      prev.map((c) => (c.balance.variant_id === variantId ? { ...c, [field]: value } : c)),
    );
  }

  function resetCheckout() {
    setCart([]);
    setBillDiscount("0.00");
    setCustomerName("");
    setCustomerPhone("");
    setNotes("");
    setPaymentMode("CASH");
    setCashAmount("0.00");
    setUpiAmount("0.00");
    setUpiReference("");
    checkoutKeyRef.current = makeIdempotencyKey();
  }

  const cashNum = parseMoney(cashAmount);
  const upiNum = parseMoney(upiAmount);
  const paymentDiff = Math.round((cashNum + upiNum - netTotal) * 100) / 100;

  async function handlePostSale(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0) {
      setBanner({ kind: "error", text: "Add at least one pair to complete a sale." });
      return;
    }
    if (Math.abs(paymentDiff) > 0.009) {
      setBanner({
        kind: "error",
        text: `Cash + UPI (${formatINR(cashNum + upiNum)}) must equal sale total (${formatINR(netTotal)}).`,
      });
      return;
    }

    setPostingSale(true);
    setBanner(null);
    try {
      const created = await postSale(
        {
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          notes: notes.trim(),
          discount_amount: toMoneyStr(Math.min(subtotal, parseMoney(billDiscount))),
          cash_amount: toMoneyStr(cashNum),
          upi_amount: toMoneyStr(upiNum),
          upi_reference: upiNum > 0 ? upiReference.trim() : "",
          items: cart.map((line) => ({
            variant: line.balance.variant_id,
            quantity: line.quantity,
            unit_price: toMoneyStr(parseMoney(line.unitPrice)),
            line_discount: toMoneyStr(parseMoney(line.lineDiscount)),
          })),
        },
        checkoutKeyRef.current,
      );
      setLastReceipt(created);
      setBanner({
        kind: "success",
        text: `Sale ${created.sale_number} posted for ${formatINR(created.total_amount)}.`,
      });
      resetCheckout();
      stock.reload();
      summary.reload();
      salesHistory.reload();
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof ApiError ? err.message : "Could not complete sale.",
      });
    } finally {
      setPostingSale(false);
    }
  }

  // Sales history filters
  const [saleSearch, setSaleSearch] = useState("");
  const [saleStatus, setSaleStatus] = useState("");
  const [salePayment, setSalePayment] = useState("");
  const [salePage, setSalePage] = useState(1);

  const salesLoader = useCallback(
    (signal: AbortSignal) =>
      canView
        ? fetchSales(
            {
              search: saleSearch.trim() || undefined,
              status: saleStatus || undefined,
              payment_method: salePayment || undefined,
              page: salePage,
            },
            signal,
          )
        : Promise.resolve(null),
    [canView, saleSearch, saleStatus, salePayment, salePage],
  );
  const salesHistory = useAsync(salesLoader);

  // Returns history filters
  const [retSearch, setRetSearch] = useState("");
  const [retPage, setRetPage] = useState(1);
  const returnsLoader = useCallback(
    (signal: AbortSignal) =>
      canView
        ? fetchSalesReturns({ search: retSearch.trim() || undefined, page: retPage }, signal)
        : Promise.resolve(null),
    [canView, retSearch, retPage],
  );
  const returnsHistory = useAsync(returnsLoader);

  // Sale detail, return inspection & reversal modal state
  const [detailSale, setDetailSale] = useState<Sale | null>(null);
  const [returnTarget, setReturnTarget] = useState<Sale | null>(null);
  const [returnDrafts, setReturnDrafts] = useState<ReturnLineDraft[]>([]);
  const [returnReason, setReturnReason] = useState("");
  const [returnCash, setReturnCash] = useState("0.00");
  const [returnUpi, setReturnUpi] = useState("0.00");
  const [submittingReturn, setSubmittingReturn] = useState(false);

  const [reverseReason, setReverseReason] = useState("");
  const [showReverseForm, setShowReverseForm] = useState(false);
  const [submittingReverse, setSubmittingReverse] = useState(false);

  function openReturnModal(sale: Sale) {
    const drafts: ReturnLineDraft[] = sale.items
      .filter((item) => item.returnable_qty > 0)
      .map((item) => ({
        sale_item: item.id,
        sku: item.sku,
        label: `${item.product_name} (${item.size} / ${item.colour})`,
        returnable_qty: item.returnable_qty,
        line_total: Number(item.line_total) / Math.max(1, item.quantity),
        quantity: 0,
        condition: "RESTOCKABLE",
      }));
    setReturnTarget(sale);
    setReturnDrafts(drafts);
    setReturnReason("");
    setReturnCash("0.00");
    setReturnUpi("0.00");
  }

  const estimatedRefund = useMemo(() => {
    const sum = returnDrafts.reduce((acc, d) => acc + d.quantity * d.line_total, 0);
    return Math.round(sum * 100) / 100;
  }, [returnDrafts]);

  useEffect(() => {
    if (returnTarget) {
      setReturnCash(toMoneyStr(estimatedRefund));
      setReturnUpi("0.00");
    }
  }, [estimatedRefund, returnTarget]);

  async function handleSubmitReturn(e: React.FormEvent) {
    e.preventDefault();
    if (!returnTarget) return;
    const selected = returnDrafts.filter((d) => d.quantity > 0);
    if (selected.length === 0) {
      setBanner({ kind: "error", text: "Enter return quantity for at least one line." });
      return;
    }
    if (!returnReason.trim()) {
      setBanner({ kind: "error", text: "Please provide a return reason." });
      return;
    }
    setSubmittingReturn(true);
    setBanner(null);
    try {
      const res = await postSalesReturn(returnTarget.id, {
        reason: returnReason.trim(),
        cash_refund: toMoneyStr(parseMoney(returnCash)),
        upi_refund: toMoneyStr(parseMoney(returnUpi)),
        items: selected.map((d) => ({
          sale_item: d.sale_item,
          quantity: d.quantity,
          condition: d.condition,
        })),
      });
      setBanner({
        kind: "success",
        text: `Return ${res.return_number} posted (${formatINR(res.total_refund)} refunded).`,
      });
      setReturnTarget(null);
      const updated = await fetchSale(res.sale);
      setDetailSale(updated);
      stock.reload();
      summary.reload();
      salesHistory.reload();
      returnsHistory.reload();
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof ApiError ? err.message : "Could not process return.",
      });
    } finally {
      setSubmittingReturn(false);
    }
  }

  async function handleSubmitReverse(e: React.FormEvent) {
    e.preventDefault();
    if (!detailSale) return;
    if (!reverseReason.trim()) {
      setBanner({ kind: "error", text: "Reversal reason is required." });
      return;
    }
    setSubmittingReverse(true);
    setBanner(null);
    try {
      const updated = await reverseSale(detailSale.id, reverseReason.trim());
      setDetailSale(updated);
      setShowReverseForm(false);
      setReverseReason("");
      setBanner({
        kind: "success",
        text: `Sale ${updated.sale_number} reversed and inventory restored.`,
      });
      stock.reload();
      summary.reload();
      salesHistory.reload();
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof ApiError ? err.message : "Could not reverse sale.",
      });
    } finally {
      setSubmittingReverse(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Quick Sales"
        subtitle="Counter POS checkout, Cash & UPI payments, and inspected returns."
      />

      <Tabs
        ariaLabel="Quick Sales workspace"
        active={tab}
        onChange={setTab}
        items={[
          ...(canCreate ? [{ key: "pos" as const, label: "Counter POS", icon: "sales" as const }] : []),
          { key: "history" as const, label: "Sales History", icon: "receipt" as const },
          { key: "returns" as const, label: "Returns Log", icon: "rotateCcw" as const },
        ]}
      />

      {banner && <Banner variant={banner.kind}>{banner.text}</Banner>}

      {/* Today's counter summary */}
      {summary.status === "success" && summary.data && (
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Today's Bills"
            icon="receipt"
            value={summary.data.today_sale_count}
            hint={`${summary.data.today_pairs_sold} pairs sold today`}
            tone="forest"
          />
          <StatCard
            label="Today's Gross Sales"
            icon="sales"
            value={formatINR(summary.data.today_gross_sales)}
            hint={`Refunds today: ${formatINR(summary.data.today_refunds)}`}
          />
          <StatCard
            label="Cash Collected"
            icon="wallet"
            value={formatINR(summary.data.today_cash_collected)}
            hint="Counter cash drawer"
          />
          <StatCard
            label="UPI Collected"
            icon="check"
            value={formatINR(summary.data.today_upi_collected)}
            hint="Expected digital receipts"
            tone="bronze"
          />
        </div>
      )}

      {tab === "pos" && canCreate && (
        <div className="grid min-w-0 gap-4 xl:grid-cols-12">
          {/* Left: Product & size lookup */}
          <div className="min-w-0 space-y-3 xl:col-span-7">
            <Card className="space-y-2.5 px-3 py-2.5">
              {barcodeScannerEnabled && (
                <>
                  <form onSubmit={handleBarcodeScan} className="flex flex-wrap items-center gap-2">
                    <div className="min-w-0 flex-1 basis-52">
                      <label htmlFor="pos-barcode-scan" className="sr-only">
                        Scan manufacturer barcode
                      </label>
                      <input
                        ref={barcodeInputRef}
                        id="pos-barcode-scan"
                        type="text"
                        value={barcodeInput}
                        onChange={(e) => setBarcodeInput(e.target.value)}
                        placeholder="Scan USB/Bluetooth box barcode or type barcode and press Enter…"
                        className={`${INPUT_CLASS} font-mono`}
                      />
                    </div>
                    <Button type="submit" variant="secondary" size="sm" loading={barcodeScanning}>
                      Lookup Barcode
                    </Button>
                  </form>

                  {barcodeFeedback && (
                    <Banner variant={barcodeFeedback.kind}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>{barcodeFeedback.text}</span>
                        {unknownBarcode && canAssociateBarcode && (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => setAssociateBarcodeTarget(unknownBarcode)}
                          >
                            Associate Barcode
                          </Button>
                        )}
                      </div>
                    </Banner>
                  )}
                </>
              )}

              <div
                className={`flex flex-wrap items-center justify-between gap-3 ${
                  barcodeScannerEnabled ? "border-t border-line/70 pt-2.5" : ""
                }`}
              >
                <div className="min-w-0 flex-1 basis-52">
                  <label htmlFor="pos-stock-search" className="sr-only">
                    Search variant by model, brand, colour, SKU, or size
                  </label>
                    <input
                      id="pos-stock-search"
                      type="search"
                      value={stockSearch}
                      onChange={(e) => {
                        setStockSearch(e.target.value);
                        setStockPage(1);
                      }}
                      placeholder={
                        barcodeScannerEnabled
                          ? "Manual search: model, brand, SKU, barcode, colour, or size…"
                          : "Search model, brand, SKU, colour, or size…"
                      }
                      className={INPUT_CLASS}
                    />
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-text">
                    <input
                      type="checkbox"
                      checked={inStockOnly}
                      onChange={(e) => {
                        setInStockOnly(e.target.checked);
                        setStockPage(1);
                      }}
                      className="size-4 rounded border-line accent-ink"
                    />
                  In stock only
                </label>
              </div>
            </Card>

            {stock.status === "loading" && <LoadingState label="Loading variant stock" />}
            {stock.status === "error" && (
              <ErrorState
                title="Could not load variants"
                message={stock.error.message}
                onRetry={stock.reload}
              />
            )}
            {stock.status === "success" && stock.data.results.length === 0 && (
              <EmptyState
                title="No sellable variants found"
                description="Post opening stock or receive a purchase batch before ringing up sales, or uncheck 'In stock only' to inspect zero-stock variants."
              />
            )}
            {stock.status === "success" && stock.data.results.length > 0 && (
              <div className="space-y-3">
                <div className={TABLE_SHELL_CLASS}>
                  <table className="w-full min-w-[440px] text-left">
                    <thead className={TABLE_HEAD_CLASS}>
                    <tr>
                      <th className="px-3 py-2">Model / SKU</th>
                      <th className="px-2.5 py-2">Size &amp; Colour</th>
                      <th className="px-2.5 py-2 text-right">Price</th>
                      <th className="px-2.5 py-2 text-right">Stock</th>
                      <th className="px-3 py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className={TABLE_BODY_CLASS}>
                    {stock.data.results.map((item) => {
                      const inCart = cart.find((c) => c.balance.variant_id === item.variant_id)?.quantity ?? 0;
                      const maxReached = item.qty_on_hand <= 0 || inCart >= item.qty_on_hand;
                      return (
                        <tr key={item.variant_id} className={TABLE_ROW_CLASS}>
                          <td className="px-3 py-2">
                            <div className="font-medium text-text">
                              {item.brand_name} {item.product_name}
                            </div>
                            <div className="font-mono text-[11px] text-muted">
                              {item.sku}
                              {barcodeScannerEnabled && item.barcode && (
                                <span className="ml-1.5">· {item.barcode}</span>
                              )}
                            </div>
                          </td>
                          <td className="px-2.5 py-2">
                            <Badge variant="forest">Size {item.size}</Badge>{" "}
                            <span className="text-xs text-muted">{item.colour}</span>
                          </td>
                          <td className="px-2.5 py-2 text-right whitespace-nowrap font-medium tabular-nums text-text">
                            {formatINR(item.default_price)}
                          </td>
                          <td className="px-2.5 py-2 text-right whitespace-nowrap">
                            <Badge variant={item.qty_on_hand > 0 ? "success" : "danger"}>
                              {item.qty_on_hand} {item.qty_on_hand === 1 ? "pair" : "pairs"}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <Button
                              type="button"
                              size="sm"
                              variant={maxReached ? "outline" : "primary"}
                              disabled={maxReached}
                              onClick={() => addVariantToCart(item)}
                            >
                              {item.qty_on_hand <= 0 ? "Out" : inCart > 0 ? `Add (${inCart})` : "+ Add"}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                    </tbody>
                  </table>
                </div>
                {stock.data.count > 25 && (
                  <PaginationBar
                    count={stock.data.count}
                    noun="variants"
                    hasPrev={Boolean(stock.data.previous)}
                    hasNext={Boolean(stock.data.next)}
                    onPrev={() => setStockPage((p) => Math.max(1, p - 1))}
                    onNext={() => setStockPage((p) => p + 1)}
                  />
                )}
              </div>
            )}
          </div>

          {/* Right: Counter Cart & Payment Split */}
          <div className="min-w-0 xl:col-span-5">
            <Card className="p-5">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h2 className="font-display text-lg font-bold text-text">Current Bill</h2>
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={resetCheckout}
                    className="text-xs font-medium text-muted hover:text-brick"
                  >
                    Clear bill
                  </button>
                )}
              </div>

              {cart.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm font-medium text-text">No pairs added yet</p>
                  <p className="mt-1 text-xs text-muted">
                    Select any available shoe size on the left to start billing.
                  </p>
                </div>
              ) : (
                <form onSubmit={handlePostSale} className="mt-4 space-y-4">
                  <div className="divide-y divide-line">
                    {cart.map((line) => {
                      const lineGross = line.quantity * parseMoney(line.unitPrice);
                      const lineNet = Math.max(0, lineGross - parseMoney(line.lineDiscount));
                      return (
                        <div key={line.balance.variant_id} className="space-y-2 py-3 first:pt-0">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-sm font-semibold text-text">
                                {line.balance.brand_name} {line.balance.product_name}
                              </div>
                              <div className="text-xs text-muted">
                                Size {line.balance.size} · {line.balance.colour} ·{" "}
                                <span className="font-mono">{line.balance.sku}</span> (Avail:{" "}
                                {line.balance.qty_on_hand})
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => updateCartQty(line.balance.variant_id, -line.quantity)}
                              className="text-xs font-medium text-muted hover:text-brick"
                            >
                              Remove
                            </button>
                          </div>

                          <div className="grid grid-cols-12 items-center gap-2">
                            <div className="col-span-5 flex items-center gap-1.5">
                              <button
                                type="button"
                                aria-label={`Decrease quantity for ${line.balance.sku}`}
                                onClick={() => updateCartQty(line.balance.variant_id, -1)}
                                className="flex size-9 items-center justify-center rounded-md border border-line bg-paper text-base font-semibold text-text hover:bg-sage"
                              >
                                −
                              </button>
                              <span className="min-w-8 text-center text-sm font-bold text-text">
                                {line.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label={`Increase quantity for ${line.balance.sku}`}
                                disabled={line.quantity >= line.balance.qty_on_hand}
                                onClick={() => updateCartQty(line.balance.variant_id, 1)}
                                className="flex size-9 items-center justify-center rounded-md border border-line bg-paper text-base font-semibold text-text hover:bg-sage disabled:opacity-40"
                              >
                                +
                              </button>
                            </div>
                            <div className="col-span-3">
                              <label className="sr-only" htmlFor={`price-${line.balance.variant_id}`}>
                                Unit price
                              </label>
                              <input
                                id={`price-${line.balance.variant_id}`}
                                type="number"
                                step="0.01"
                                min="0"
                                value={line.unitPrice}
                                onChange={(e) =>
                                  updateCartField(line.balance.variant_id, "unitPrice", e.target.value)
                                }
                                className="h-9 w-full rounded-md border border-line bg-card px-2 text-right text-xs text-text focus:border-ink focus:outline-none"
                                title="Unit selling price"
                              />
                            </div>
                            <div className="col-span-4 text-right text-sm font-semibold text-text">
                              {formatINR(lineNet)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Bill Discount & Optional Customer Info */}
                  <div className="grid gap-3 border-t border-line pt-3 sm:grid-cols-2">
                    <FormField id="sale-discount" label="Bill discount (₹)">
                      <input
                        id="sale-discount"
                        type="number"
                        step="0.01"
                        min="0"
                        value={billDiscount}
                        onChange={(e) => setBillDiscount(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </FormField>
                    <FormField id="sale-customer-name" label="Customer name (optional)">
                      <input
                        id="sale-customer-name"
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Walk-in"
                        className={INPUT_CLASS}
                      />
                    </FormField>
                  </div>

                  {/* Totals */}
                  <dl className="space-y-1.5 rounded-lg border border-line bg-paper/80 p-3 text-sm">
                    <div className="flex justify-between text-muted">
                      <dt>Subtotal</dt>
                      <dd>{formatINR(subtotal)}</dd>
                    </div>
                    {parseMoney(billDiscount) > 0 && (
                      <div className="flex justify-between text-muted">
                        <dt>Bill Discount</dt>
                        <dd>−{formatINR(Math.min(subtotal, parseMoney(billDiscount)))}</dd>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-line pt-1.5 font-display text-base font-bold text-text">
                      <dt>Net Total (Cash / UPI)</dt>
                      <dd>{formatINR(netTotal)}</dd>
                    </div>
                  </dl>

                  {/* Payment Split */}
                  <div className="space-y-3 border-t border-line pt-3">
                    <div className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Counter Payment
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(["CASH", "UPI", "SPLIT"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setPaymentMode(mode)}
                          className={`min-h-9 rounded-md border px-2 text-xs font-semibold transition-colors ${
                            paymentMode === mode
                              ? "border-ink bg-ink text-white"
                              : "border-line bg-paper text-text hover:bg-sage"
                          }`}
                        >
                          {mode === "CASH" ? "Full Cash" : mode === "UPI" ? "Full UPI" : "Cash + UPI"}
                        </button>
                      ))}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <FormField id="sale-cash-amount" label="Cash (₹)">
                        <input
                          id="sale-cash-amount"
                          type="number"
                          step="0.01"
                          min="0"
                          disabled={paymentMode === "UPI"}
                          value={cashAmount}
                          onChange={(e) => handleCashSplitChange(e.target.value)}
                          className={INPUT_CLASS}
                        />
                      </FormField>
                      <FormField id="sale-upi-amount" label="UPI (₹)">
                        <input
                          id="sale-upi-amount"
                          type="number"
                          step="0.01"
                          min="0"
                          disabled={paymentMode !== "SPLIT"}
                          value={upiAmount}
                          onChange={(e) => setUpiAmount(e.target.value)}
                          className={INPUT_CLASS}
                        />
                      </FormField>
                    </div>

                    {upiNum > 0 && (
                      <FormField id="sale-upi-ref" label="UPI reference (optional)">
                        <input
                          id="sale-upi-ref"
                          type="text"
                          value={upiReference}
                          onChange={(e) => setUpiReference(e.target.value)}
                          placeholder="e.g. GPay / PhonePe ref"
                          className={INPUT_CLASS}
                        />
                      </FormField>
                    )}

                    {Math.abs(paymentDiff) > 0.009 && (
                      <p className="text-xs font-medium text-brick">
                        Payment total differs from bill by {formatINR(Math.abs(paymentDiff))}.
                      </p>
                    )}
                  </div>

                  <Button
                    type="submit"
                    loading={postingSale}
                    disabled={Math.abs(paymentDiff) > 0.009}
                    className="w-full"
                  >
                    Complete Sale ({formatINR(netTotal)})
                  </Button>
                </form>
              )}

              {lastReceipt && (
                <div className="mt-4 flex items-center justify-between rounded-md border border-moss/25 bg-moss-soft px-3 py-2 text-xs text-moss">
                  <span>Last bill: {lastReceipt.sale_number}</span>
                  <button
                    type="button"
                    onClick={() => setDetailSale(lastReceipt)}
                    className="font-semibold underline"
                  >
                    View receipt
                  </button>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {tab === "history" && (
        <div className="space-y-4">
          <Card className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-[1fr_12rem_12rem]">
            <input
              type="search"
              aria-label="Search sales"
              value={saleSearch}
              onChange={(e) => {
                setSaleSearch(e.target.value);
                setSalePage(1);
              }}
              placeholder="Search bill #, customer, SKU…"
              className={INPUT_CLASS}
            />
            <select
              aria-label="Filter by status"
              value={saleStatus}
              onChange={(e) => {
                setSaleStatus(e.target.value);
                setSalePage(1);
              }}
              className={SELECT_CLASS}
            >
              <option value="">All statuses</option>
              <option value="POSTED">Posted</option>
              <option value="PARTIALLY_RETURNED">Partially Returned</option>
              <option value="RETURNED">Returned</option>
              <option value="REVERSED">Reversed</option>
            </select>
            <select
              aria-label="Filter by payment method"
              value={salePayment}
              onChange={(e) => {
                setSalePayment(e.target.value);
                setSalePage(1);
              }}
              className={SELECT_CLASS}
            >
              <option value="">All payments</option>
              <option value="CASH">Includes Cash</option>
              <option value="UPI">Includes UPI</option>
            </select>
          </Card>

          {salesHistory.status === "loading" && <LoadingState label="Loading sales history" />}
          {salesHistory.status === "error" && (
            <ErrorState
              title="Could not load sales"
              message={salesHistory.error.message}
              onRetry={salesHistory.reload}
            />
          )}
          {salesHistory.status === "success" && salesHistory.data && salesHistory.data.results.length === 0 && (
            <EmptyState
              title="No sales recorded yet"
              description="Sales rung up in Counter POS will appear here with payment splits and audit links."
            />
          )}
          {salesHistory.status === "success" && salesHistory.data && salesHistory.data.results.length > 0 && (
            <div className="space-y-3">
                <div className={TABLE_SHELL_CLASS}>
                  <table className="w-full min-w-[640px] text-left">
                    <thead className={TABLE_HEAD_CLASS}>
                    <tr>
                      <th className="px-3 py-2">Bill #</th>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">Customer</th>
                      <th className="px-3 py-2">Payment Split</th>
                      <th className="px-3 py-2 text-right">Total</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className={TABLE_BODY_CLASS}>
                    {salesHistory.data.results.map((sale) => {
                      const badge = STATUS_BADGE[sale.status];
                      return (
                        <tr key={sale.id} className={TABLE_ROW_CLASS}>
                          <td className="px-3 py-2 whitespace-nowrap font-mono text-xs font-semibold text-text">
                            {sale.sale_number}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-muted">{formatDate(sale.sale_date)}</td>
                          <td className="px-3 py-2 text-text">{sale.customer_name || "Walk-in"}</td>
                          <td className="px-3 py-2 text-xs text-muted">
                            {Number(sale.cash_amount) > 0 && <span>Cash {formatINR(sale.cash_amount)}</span>}
                            {Number(sale.cash_amount) > 0 && Number(sale.upi_amount) > 0 && " · "}
                            {Number(sale.upi_amount) > 0 && <span>UPI {formatINR(sale.upi_amount)}</span>}
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap font-semibold tabular-nums text-text">
                            {formatINR(sale.total_amount)}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <Badge variant={badge.variant}>{badge.label}</Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setDetailSale(sale);
                              setShowReverseForm(false);
                              setReverseReason("");
                            }}
                          >
                            View
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                count={salesHistory.data.count}
                noun="sales"
                hasPrev={Boolean(salesHistory.data.previous)}
                hasNext={Boolean(salesHistory.data.next)}
                onPrev={() => setSalePage((p) => Math.max(1, p - 1))}
                onNext={() => setSalePage((p) => p + 1)}
              />
            </div>
          )}
        </div>
      )}

      {tab === "returns" && (
        <div className="space-y-4">
          <Card className="px-3 py-2.5">
            <input
              type="search"
              aria-label="Search returns"
              value={retSearch}
              onChange={(e) => {
                setRetSearch(e.target.value);
                setRetPage(1);
              }}
              placeholder="Search return # or original bill #…"
              className={`${INPUT_CLASS} max-w-sm`}
            />
          </Card>

          {returnsHistory.status === "loading" && <LoadingState label="Loading returns history" />}
          {returnsHistory.status === "error" && (
            <ErrorState
              title="Could not load returns"
              message={returnsHistory.error.message}
              onRetry={returnsHistory.reload}
            />
          )}
          {returnsHistory.status === "success" &&
            returnsHistory.data &&
            returnsHistory.data.results.length === 0 && (
              <EmptyState
                title="No sales returns recorded"
                description="Inspected customer returns and damaged stock write-offs will appear here."
              />
            )}
          {returnsHistory.status === "success" &&
            returnsHistory.data &&
            returnsHistory.data.results.length > 0 && (
              <div className="space-y-3">
                <div className={TABLE_SHELL_CLASS}>
                  <table className="w-full min-w-[600px] text-left">
                    <thead className={TABLE_HEAD_CLASS}>
                    <tr>
                      <th className="px-3 py-2">Return #</th>
                      <th className="px-3 py-2">Bill #</th>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">Inspection Summary</th>
                      <th className="px-3 py-2 text-right">Refund</th>
                      <th className="px-3 py-2">Reason</th>
                    </tr>
                  </thead>
                  <tbody className={TABLE_BODY_CLASS}>
                    {returnsHistory.data.results.map((ret) => {
                      const restocked = ret.items
                        .filter((i) => i.condition === "RESTOCKABLE")
                        .reduce((a, b) => a + b.quantity, 0);
                      const damaged = ret.items
                        .filter((i) => i.condition === "DAMAGED")
                        .reduce((a, b) => a + b.quantity, 0);
                      return (
                        <tr key={ret.id} className={TABLE_ROW_CLASS}>
                          <td className="px-3 py-2 whitespace-nowrap font-mono text-xs font-semibold text-text">
                            {ret.return_number}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap font-mono text-xs text-muted">{ret.sale_number}</td>
                          <td className="px-3 py-2 whitespace-nowrap text-muted">{formatDate(ret.return_date)}</td>
                          <td className="px-3 py-2 space-x-1.5">
                            {restocked > 0 && <Badge variant="success">{restocked} restocked</Badge>}
                            {damaged > 0 && <Badge variant="danger">{damaged} damaged</Badge>}
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap font-semibold tabular-nums text-text">
                            {formatINR(ret.total_refund)}
                          </td>
                          <td className="px-4 py-3 text-xs text-muted">{ret.reason}</td>
                        </tr>
                      );
                    })}
                    </tbody>
                  </table>
                </div>
                <PaginationBar
                  count={returnsHistory.data.count}
                  noun="returns"
                  hasPrev={Boolean(returnsHistory.data.previous)}
                  hasNext={Boolean(returnsHistory.data.next)}
                  onPrev={() => setRetPage((p) => Math.max(1, p - 1))}
                  onNext={() => setRetPage((p) => p + 1)}
                />
              </div>
            )}
        </div>
      )}

      {/* Sale Detail Modal */}
      {detailSale && (
        <Modal
          title={`Bill ${detailSale.sale_number}`}
          maxWidth="max-w-2xl"
          onClose={() => {
            setDetailSale(null);
            setShowReverseForm(false);
          }}
        >
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <div className="font-medium text-text">
                  Customer: {detailSale.customer_name || "Walk-in"}
                </div>
                <div className="text-xs text-muted">
                  Date: {formatDate(detailSale.sale_date)} · Billed by @{detailSale.created_by_username}
                </div>
              </div>
              <Badge variant={STATUS_BADGE[detailSale.status].variant}>
                {STATUS_BADGE[detailSale.status].label}
              </Badge>
            </div>

            {detailSale.status === "REVERSED" && (
              <Banner variant="error">
                Reversed on {formatDateTime(detailSale.reversed_at)} by @{detailSale.reversed_by_username}:{" "}
                {detailSale.reversal_reason}
              </Banner>
            )}

            <div className={TABLE_SHELL_CLASS}>
              <table className="w-full text-left text-xs">
                <thead className={TABLE_HEAD_CLASS}>
                  <tr>
                    <th className="px-3 py-2">Variant</th>
                    <th className="px-2 py-2 text-right">Qty</th>
                    <th className="px-2 py-2 text-right">Returned</th>
                    <th className="px-3 py-2 text-right">Net Total</th>
                    {canValuation && <th className="px-3 py-2 text-right">COGS</th>}
                  </tr>
                </thead>
                <tbody className={TABLE_BODY_CLASS}>
                  {detailSale.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2">
                        <div className="font-medium text-text">{item.product_name}</div>
                        <div className="text-[11px] text-muted">
                          {item.sku} · Size {item.size} · {item.colour}
                        </div>
                      </td>
                      <td className="px-2 py-2 text-right">{item.quantity}</td>
                      <td className="px-2 py-2 text-right">{item.returned_qty}</td>
                      <td className="px-3 py-2 text-right font-semibold">{formatINR(item.line_total)}</td>
                      {canValuation && (
                        <td className="px-3 py-2 text-right text-muted">{formatINR(item.line_cogs)}</td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <dl className="grid grid-cols-2 gap-2 rounded-md border border-line bg-paper/70 p-3 text-xs">
              <div className="flex justify-between">
                <dt className="text-muted">Cash</dt>
                <dd className="font-semibold text-text">{formatINR(detailSale.cash_amount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">UPI</dt>
                <dd className="font-semibold text-text">{formatINR(detailSale.upi_amount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Discount</dt>
                <dd className="font-medium text-text">{formatINR(detailSale.discount_amount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="font-semibold text-text">Total</dt>
                <dd className="font-bold text-text">{formatINR(detailSale.total_amount)}</dd>
              </div>
            </dl>

            {showReverseForm && (
              <form onSubmit={handleSubmitReverse} className="space-y-3 rounded-md border border-brick/30 bg-brick-soft/40 p-3">
                <FormField id="reverse-reason" label="Mandatory reversal reason" required>
                  <input
                    id="reverse-reason"
                    type="text"
                    value={reverseReason}
                    onChange={(e) => setReverseReason(e.target.value)}
                    placeholder="e.g. Wrong size or payment entered"
                    className={INPUT_CLASS}
                    required
                  />
                </FormField>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setShowReverseForm(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="danger" size="sm" loading={submittingReverse}>
                    Confirm Reversal
                  </Button>
                </div>
              </form>
            )}

            <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-3">
              {canReturn &&
                detailSale.status !== "REVERSED" &&
                detailSale.items.some((i) => i.returnable_qty > 0) && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openReturnModal(detailSale)}
                  >
                    Process Return
                  </Button>
                )}
              {canReverse &&
                detailSale.status === "POSTED" &&
                detailSale.returns.length === 0 &&
                !showReverseForm && (
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => setShowReverseForm(true)}
                  >
                    Reverse Sale
                  </Button>
                )}
              <Button type="button" size="sm" variant="primary" onClick={() => setDetailSale(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Return Inspection Modal */}
      {returnTarget && (
        <Modal
          title={`Return Inspection · ${returnTarget.sale_number}`}
          maxWidth="max-w-2xl"
          onClose={() => setReturnTarget(null)}
        >
          <form onSubmit={handleSubmitReturn} className="space-y-4 text-sm">
            <p className="text-xs text-muted">
              Select quantities returned and inspect each pair. Only <strong>Restockable</strong> items
              re-enter sellable stock; <strong>Damaged</strong> items are tracked separately.
            </p>

            <div className="divide-y divide-line rounded-md border border-line">
              {returnDrafts.map((line, idx) => (
                <div key={line.sale_item} className="space-y-2 p-3">
                  <div className="font-medium text-text">{line.label}</div>
                  <div className="text-xs text-muted">
                    SKU: {line.sku} · Returnable: {line.returnable_qty}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <FormField id={`ret-qty-${line.sale_item}`} label="Return qty">
                      <input
                        id={`ret-qty-${line.sale_item}`}
                        type="number"
                        min={0}
                        max={line.returnable_qty}
                        value={line.quantity}
                        onChange={(e) => {
                          const qty = Math.max(0, Math.min(line.returnable_qty, Number(e.target.value) || 0));
                          setReturnDrafts((prev) =>
                            prev.map((d, i) => (i === idx ? { ...d, quantity: qty } : d)),
                          );
                        }}
                        className={INPUT_CLASS}
                      />
                    </FormField>
                    <FormField id={`ret-cond-${line.sale_item}`} label="Inspection condition">
                      <select
                        id={`ret-cond-${line.sale_item}`}
                        value={line.condition}
                        onChange={(e) => {
                          const cond = e.target.value as ReturnCondition;
                          setReturnDrafts((prev) =>
                            prev.map((d, i) => (i === idx ? { ...d, condition: cond } : d)),
                          );
                        }}
                        className={SELECT_CLASS}
                      >
                        <option value="RESTOCKABLE">Restockable (Good Condition)</option>
                        <option value="DAMAGED">Damaged / Unsellable</option>
                      </select>
                    </FormField>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="ret-cash" label="Cash refund (₹)">
                <input
                  id="ret-cash"
                  type="number"
                  step="0.01"
                  min="0"
                  value={returnCash}
                  onChange={(e) => setReturnCash(e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>
              <FormField id="ret-upi" label="UPI refund (₹)">
                <input
                  id="ret-upi"
                  type="number"
                  step="0.01"
                  min="0"
                  value={returnUpi}
                  onChange={(e) => setReturnUpi(e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>
            </div>

            <FormField id="ret-reason" label="Return reason" required>
              <input
                id="ret-reason"
                type="text"
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder="e.g. Size exchange or sole defect"
                className={INPUT_CLASS}
                required
              />
            </FormField>

            <div className="flex items-center justify-between border-t border-line pt-3">
              <span className="text-xs font-semibold text-text">
                Estimated Refund: {formatINR(estimatedRefund)}
              </span>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setReturnTarget(null)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" loading={submittingReturn}>
                  Post Return
                </Button>
              </div>
            </div>
          </form>
        </Modal>
      )}

      {barcodeScannerEnabled && associateBarcodeTarget && (
        <AssociateBarcodeModal
          barcode={associateBarcodeTarget}
          onClose={() => setAssociateBarcodeTarget(null)}
          onAssociated={(variant) => {
            const linked = variant.barcode || associateBarcodeTarget;
            setAssociateBarcodeTarget(null);
            setUnknownBarcode(null);
            stock.reload();
            void processScannedBarcode(linked).catch(() => {
              setBarcodeFeedback({
                kind: "success",
                text: `Associated barcode "${linked}" with ${variant.brand_name} ${variant.product_name} (${variant.sku}).`,
              });
            });
          }}
        />
      )}
    </div>
  );
}
