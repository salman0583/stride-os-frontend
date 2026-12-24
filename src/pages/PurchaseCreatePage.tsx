import { useCallback, useMemo, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { Button, ButtonLink } from "../components/Button";
import { ErrorState, LoadingState } from "../components/states";
import {
  Banner,
  Card,
  FormField,
  INPUT_CLASS,
  PageHeader,
  SELECT_CLASS,
  TEXTAREA_CLASS,
} from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { fetchProducts } from "../services/products";
import { createPurchase, fetchPurchase, updatePurchase } from "../services/purchases";
import { fetchSuppliers } from "../services/suppliers";
import type { Product, Purchase } from "../types/api";
import { extractErrorMessage } from "../utils/errors";
import { formatINR } from "../utils/format";

interface DraftLine {
  productId: string;
  variantId: string;
  orderedQty: string;
  unitCost: string;
  lineDiscount: string;
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function PurchaseForm({
  products,
  suppliers,
  existing,
}: {
  products: Product[];
  suppliers: Array<{ id: string; name: string }>;
  existing?: Purchase;
}) {
  const navigate = useNavigate();
  const [supplierId, setSupplierId] = useState(existing?.supplier ?? suppliers[0]?.id ?? "");
  const [purchaseDate, setPurchaseDate] = useState(existing?.purchase_date ?? todayISO());
  const [expectedDate, setExpectedDate] = useState(existing?.expected_arrival_date ?? "");
  const [invoiceNumber, setInvoiceNumber] = useState(existing?.supplier_invoice_number ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [discountAmount, setDiscountAmount] = useState(existing?.discount_amount ?? "0.00");
  const [freightCost, setFreightCost] = useState(existing?.freight_cost ?? "0.00");
  const [otherCost, setOtherCost] = useState(existing?.other_landed_cost ?? "0.00");

  const [lines, setLines] = useState<DraftLine[]>(() => {
    if (existing && existing.items.length > 0) {
      return existing.items.map((i) => ({
        productId: i.product,
        variantId: i.variant,
        orderedQty: String(i.ordered_qty),
        unitCost: i.unit_cost,
        lineDiscount: i.line_discount,
      }));
    }
    const firstProd = products.find((p) => p.variants.length > 0) ?? products[0];
    return [
      {
        productId: firstProd?.id ?? "",
        variantId: firstProd?.variants[0]?.id ?? "",
        orderedQty: "1",
        unitCost: "0.00",
        lineDiscount: "0.00",
      },
    ];
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const previewTotals = useMemo(() => {
    let subtotal = 0;
    for (const l of lines) {
      const qty = Number(l.orderedQty) || 0;
      const cost = Number(l.unitCost) || 0;
      const disc = Number(l.lineDiscount) || 0;
      subtotal += Math.max(0, qty * cost - disc);
    }
    const d = Number(discountAmount) || 0;
    const f = Number(freightCost) || 0;
    const o = Number(otherCost) || 0;
    return { subtotal, total: Math.max(0, subtotal - d + f + o) };
  }, [lines, discountAmount, freightCost, otherCost]);

  function addLine() {
    const firstProd = products.find((p) => p.variants.length > 0) ?? products[0];
    setLines((prev) => [
      ...prev,
      {
        productId: firstProd?.id ?? "",
        variantId: firstProd?.variants[0]?.id ?? "",
        orderedQty: "1",
        unitCost: "0.00",
        lineDiscount: "0.00",
      },
    ]);
  }

  function updateLine(idx: number, patch: Partial<DraftLine>) {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  }

  function removeLine(idx: number) {
    setLines((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        supplier: supplierId,
        supplier_invoice_number: invoiceNumber.trim(),
        purchase_date: purchaseDate,
        expected_arrival_date: expectedDate || null,
        notes: notes.trim(),
        discount_amount: discountAmount || "0.00",
        freight_cost: freightCost || "0.00",
        other_landed_cost: otherCost || "0.00",
        items: lines.map((l) => ({
          variant: l.variantId,
          ordered_qty: Number(l.orderedQty),
          unit_cost: l.unitCost || "0.00",
          line_discount: l.lineDiscount || "0.00",
        })),
      };
      if (existing) {
        await updatePurchase(existing.id, payload);
      } else {
        await createPurchase(payload);
      }
      navigate("/purchases");
    } catch (err) {
      setError(extractErrorMessage(err, "Couldn't save purchase."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {error && <Banner variant="error">{error}</Banner>}

      <Card className="p-5">
        <h2 className="font-display text-base font-bold text-text">1. Supplier &amp; Purchase Information</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <FormField id="po-supplier" label="Supplier" required>
            <select id="po-supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={SELECT_CLASS}>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </FormField>

          <FormField id="po-invoice" label="Supplier invoice number">
            <input id="po-invoice" type="text" value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} className={INPUT_CLASS} />
          </FormField>

          <FormField id="po-date" label="Purchase date" required>
            <input id="po-date" type="date" required value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} className={INPUT_CLASS} />
          </FormField>

          <FormField id="po-expected" label="Expected arrival date (optional)">
            <input id="po-expected" type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} className={INPUT_CLASS} />
          </FormField>

          <div className="sm:col-span-2">
            <FormField id="po-notes" label="Notes (optional)">
              <textarea id="po-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={TEXTAREA_CLASS} />
            </FormField>
          </div>
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-text">2. Variant Lines &amp; Unit Costs</h2>
            <p className="text-xs text-muted">Select each footwear size and colour variant independently.</p>
          </div>
          <Button type="button" variant="soft" size="sm" leftIcon="plus" onClick={addLine}>Add Line</Button>
        </div>

        <div className="space-y-3">
          {lines.map((line, idx) => {
            const prod = productMap.get(line.productId);
            const variants = prod?.variants ?? [];
            return (
              <div key={idx} className="grid gap-3 rounded-md border border-line bg-paper/70 p-3 sm:grid-cols-2 xl:grid-cols-[1.2fr_1.3fr_5.5rem_7.5rem_7.5rem_auto]">
                <div>
                  <label htmlFor={`line-prod-${idx}`} className="block text-xs font-medium text-muted">Product</label>
                  <select
                    id={`line-prod-${idx}`}
                    value={line.productId}
                    onChange={(e) => {
                      const nextProd = productMap.get(e.target.value);
                      updateLine(idx, {
                        productId: e.target.value,
                        variantId: nextProd?.variants[0]?.id ?? "",
                      });
                    }}
                    className={`mt-1 ${SELECT_CLASS}`}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.brand_name} {p.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor={`line-var-${idx}`} className="block text-xs font-medium text-muted">Variant (Size / Colour)</label>
                  <select
                    id={`line-var-${idx}`}
                    value={line.variantId}
                    onChange={(e) => updateLine(idx, { variantId: e.target.value })}
                    className={`mt-1 ${SELECT_CLASS}`}
                  >
                    {variants.map((v) => (
                      <option key={v.id} value={v.id}>
                        Size {v.size} · {v.colour} ({v.sku})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor={`line-qty-${idx}`} className="block text-xs font-medium text-muted">Qty</label>
                  <input
                    id={`line-qty-${idx}`}
                    type="number"
                    min={1}
                    value={line.orderedQty}
                    onChange={(e) => updateLine(idx, { orderedQty: e.target.value })}
                    className={`mt-1 ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor={`line-cost-${idx}`} className="block text-xs font-medium text-muted">Unit Cost (₹)</label>
                  <input
                    id={`line-cost-${idx}`}
                    type="text"
                    inputMode="decimal"
                    value={line.unitCost}
                    onChange={(e) => updateLine(idx, { unitCost: e.target.value })}
                    className={`mt-1 ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor={`line-disc-${idx}`} className="block text-xs font-medium text-muted">Line Disc (₹)</label>
                  <input
                    id={`line-disc-${idx}`}
                    type="text"
                    inputMode="decimal"
                    value={line.lineDiscount}
                    onChange={(e) => updateLine(idx, { lineDiscount: e.target.value })}
                    className={`mt-1 ${INPUT_CLASS}`}
                  />
                </div>

                <div className="flex items-end">
                  {lines.length > 1 && (
                    <Button type="button" variant="dangerOutline" size="sm" leftIcon="ban" onClick={() => removeLine(idx)}>
                      Remove
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="font-display text-base font-bold text-text">3. Discounts, Freight &amp; Landed Costs</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <FormField id="po-discount" label="Document discount (₹)">
            <input id="po-discount" type="text" inputMode="decimal" value={discountAmount} onChange={(e) => setDiscountAmount(e.target.value)} className={INPUT_CLASS} />
          </FormField>
          <FormField id="po-freight" label="Freight cost (₹)">
            <input id="po-freight" type="text" inputMode="decimal" value={freightCost} onChange={(e) => setFreightCost(e.target.value)} className={INPUT_CLASS} />
          </FormField>
          <FormField id="po-other" label="Other landed cost (₹)">
            <input id="po-other" type="text" inputMode="decimal" value={otherCost} onChange={(e) => setOtherCost(e.target.value)} className={INPUT_CLASS} />
          </FormField>
        </div>
      </Card>

      <Card className="flex flex-wrap items-center justify-between gap-4 border-l-4 border-l-ink p-5">
        <div className="space-y-1 text-sm">
          <div className="text-muted">Subtotal: <span className="font-medium text-text">{formatINR(previewTotals.subtotal)}</span></div>
          <div className="font-display text-lg font-bold text-text">Estimated Total: {formatINR(previewTotals.total)}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink to="/purchases" variant="secondary">
            Cancel
          </ButtonLink>
          <Button type="submit" loading={saving} leftIcon="check">
            {existing ? "Save draft changes" : "Save draft purchase"}
          </Button>
        </div>
      </Card>
    </form>
  );
}

async function collectAllPages<T>(
  fetchPage: (page: number) => Promise<{ results: T[]; next: string | null }>,
): Promise<T[]> {
  const all: T[] = [];
  let page = 1;
  while (page <= 20) {
    const res = await fetchPage(page);
    all.push(...res.results);
    if (!res.next) break;
    page += 1;
  }
  return all;
}

export function PurchaseCreatePage() {
  const { id } = useParams();
  const productsLoader = useCallback(
    (signal: AbortSignal) =>
      collectAllPages((page) => fetchProducts({ is_active: "true", page, page_size: 100 }, signal)),
    [],
  );
  const suppliersLoader = useCallback(
    (signal: AbortSignal) =>
      collectAllPages((page) => fetchSuppliers({ is_active: "true", page, page_size: 100 }, signal)),
    [],
  );
  const purchaseLoader = useCallback(
    (signal: AbortSignal) => (id ? fetchPurchase(id, signal) : Promise.resolve(null)),
    [id],
  );

  const products = useAsync(productsLoader);
  const suppliers = useAsync(suppliersLoader);
  const existing = useAsync(purchaseLoader);

  if (products.status === "loading" || suppliers.status === "loading" || existing.status === "loading") {
    return <LoadingState label="Loading purchase form" />;
  }
  if (products.status === "error") return <ErrorState message={products.error.message} onRetry={products.reload} />;
  if (suppliers.status === "error") return <ErrorState message={suppliers.error.message} onRetry={suppliers.reload} />;
  if (existing.status === "error") return <ErrorState message={existing.error.message} onRetry={existing.reload} />;

  return (
    <div className="space-y-4">
      <PageHeader
        title={id ? "Edit Draft Purchase" : "Create Purchase"}
        subtitle="Freight and discounts are proportionally allocated across lines into landed unit cost."
      />
      <PurchaseForm
        products={products.data}
        suppliers={suppliers.data}
        existing={existing.data ?? undefined}
      />
    </div>
  );
}
