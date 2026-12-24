import { useCallback, useState, type FormEvent } from "react";

import { ActionMenu } from "../components/ActionMenu";
import { Button } from "../components/Button";
import { EmptyState, ErrorState, LoadingState } from "../components/states";
import { Tabs } from "../components/Tabs";
import {
  Badge,
  Banner,
  Card,
  ConfirmDialog,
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
import {
  createBrand,
  createCategory,
  createProduct,
  createVariant,
  fetchBrands,
  fetchCategories,
  fetchProducts,
  updateBrand,
  updateCategory,
  updateProduct,
  updateVariant,
} from "../services/products";
import type { Brand, Category, Product, ProductVariantSummary } from "../types/api";
import { extractErrorMessage, extractFieldErrors } from "../utils/errors";
import { formatINR } from "../utils/format";

type Tab = "products" | "categories" | "brands";

type ModalState =
  | { kind: "none" }
  | { kind: "product"; editing?: Product }
  | { kind: "variant"; product: Product; editing?: ProductVariantSummary }
  | { kind: "category"; editing?: Category }
  | { kind: "brand"; editing?: Brand }
  | { kind: "confirmProduct"; product: Product }
  | { kind: "confirmVariant"; product: Product; variant: ProductVariantSummary }
  | { kind: "confirmCategory"; category: Category }
  | { kind: "confirmBrand"; brand: Brand };

export function ProductsPage() {
  const { can } = useAuth();
  const canManage = can("products.manage");

  const [tab, setTab] = useState<Tab>("products");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [metaSearch, setMetaSearch] = useState("");
  const [page, setPage] = useState(1);

  const [modal, setModal] = useState<ModalState>({ kind: "none" });
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [styleCode, setStyleCode] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [brandId, setBrandId] = useState("");
  const [sku, setSku] = useState("");
  const [size, setSize] = useState("");
  const [colour, setColour] = useState("");
  const [defaultPrice, setDefaultPrice] = useState("");
  const [mrp, setMrp] = useState("");
  const [barcode, setBarcode] = useState("");

  const categoriesLoader = useCallback((signal: AbortSignal) => fetchCategories({}, signal), []);
  const brandsLoader = useCallback((signal: AbortSignal) => fetchBrands({}, signal), []);
  const productsLoader = useCallback(
    (signal: AbortSignal) =>
      fetchProducts(
        {
          search: search.trim(),
          category: categoryFilter,
          brand: brandFilter,
          is_active: activeFilter,
          page,
        },
        signal,
      ),
    [search, categoryFilter, brandFilter, activeFilter, page],
  );

  const categories = useAsync(categoriesLoader);
  const brands = useAsync(brandsLoader);
  const products = useAsync(productsLoader);

  function closeModal() {
    setModal({ kind: "none" });
    setFormError(null);
    setFieldErrors({});
  }

  function openProductModal(editing?: Product) {
    setName(editing?.name ?? "");
    setStyleCode(editing?.style_code ?? "");
    setDescription(editing?.description ?? "");
    setCategoryId(editing?.category ?? (categories.status === "success" ? categories.data.results[0]?.id ?? "" : ""));
    setBrandId(editing?.brand ?? (brands.status === "success" ? brands.data.results[0]?.id ?? "" : ""));
    setFormError(null);
    setFieldErrors({});
    setModal({ kind: "product", editing });
  }

  function openVariantModal(product: Product, editing?: ProductVariantSummary) {
    setSku(editing?.sku ?? "");
    setSize(editing?.size ?? "");
    setColour(editing?.colour ?? "");
    setDefaultPrice(editing?.default_price ?? "");
    setMrp(editing?.mrp ?? "");
    setBarcode(editing?.barcode ?? "");
    setFormError(null);
    setFieldErrors({});
    setModal({ kind: "variant", product, editing });
  }

  function openCategoryModal(editing?: Category) {
    setName(editing?.name ?? "");
    setDescription(editing?.description ?? "");
    setFormError(null);
    setFieldErrors({});
    setModal({ kind: "category", editing });
  }

  function openBrandModal(editing?: Brand) {
    setName(editing?.name ?? "");
    setFormError(null);
    setFieldErrors({});
    setModal({ kind: "brand", editing });
  }

  async function handleSaveProduct(e: FormEvent) {
    e.preventDefault();
    if (modal.kind !== "product") return;
    setBusy(true);
    setFormError(null);
    setFieldErrors({});
    try {
      const payload = {
        name: name.trim(),
        style_code: styleCode.trim(),
        category: categoryId,
        brand: brandId,
        description: description.trim(),
      };
      if (modal.editing) {
        const updated = await updateProduct(modal.editing.id, payload);
        setNotice(`Product '${updated.name}' updated.`);
      } else {
        const created = await createProduct(payload);
        setNotice(`Product '${created.name}' added.`);
      }
      closeModal();
      products.reload();
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setFormError(extractErrorMessage(err, "Couldn't save product."));
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveVariant(e: FormEvent) {
    e.preventDefault();
    if (modal.kind !== "variant") return;
    setBusy(true);
    setFormError(null);
    setFieldErrors({});
    try {
      const payload = {
        sku: sku.trim(),
        size: size.trim(),
        colour: colour.trim(),
        default_price: defaultPrice.trim(),
        mrp: mrp.trim() ? mrp.trim() : null,
        barcode: barcode.trim(),
      };
      if (modal.editing) {
        await updateVariant(modal.editing.id, payload);
        setNotice(`Variant '${payload.sku.toUpperCase()}' updated.`);
      } else {
        await createVariant({ product: modal.product.id, ...payload });
        setNotice(`Variant '${payload.sku.toUpperCase()}' added.`);
      }
      closeModal();
      products.reload();
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setFormError(extractErrorMessage(err, "Couldn't save variant."));
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveCategory(e: FormEvent) {
    e.preventDefault();
    if (modal.kind !== "category") return;
    setBusy(true);
    setFormError(null);
    setFieldErrors({});
    try {
      if (modal.editing) {
        await updateCategory(modal.editing.id, { name: name.trim(), description: description.trim() });
        setNotice(`Category '${name.trim()}' updated.`);
      } else {
        await createCategory({ name: name.trim(), description: description.trim() });
        setNotice(`Category '${name.trim()}' created.`);
      }
      closeModal();
      categories.reload();
      products.reload();
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setFormError(extractErrorMessage(err, "Couldn't save category."));
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveBrand(e: FormEvent) {
    e.preventDefault();
    if (modal.kind !== "brand") return;
    setBusy(true);
    setFormError(null);
    setFieldErrors({});
    try {
      if (modal.editing) {
        await updateBrand(modal.editing.id, { name: name.trim() });
        setNotice(`Brand '${name.trim()}' updated.`);
      } else {
        await createBrand({ name: name.trim() });
        setNotice(`Brand '${name.trim()}' created.`);
      }
      closeModal();
      brands.reload();
      products.reload();
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setFormError(extractErrorMessage(err, "Couldn't save brand."));
    } finally {
      setBusy(false);
    }
  }

  async function toggleProductActive(p: Product) {
    setBusy(true);
    setFormError(null);
    try {
      await updateProduct(p.id, { is_active: !p.is_active });
      closeModal();
      setNotice(`Product '${p.name}' ${p.is_active ? "deactivated" : "activated"}.`);
      products.reload();
    } catch (err) {
      setFormError(extractErrorMessage(err, "Couldn't update product status."));
    } finally {
      setBusy(false);
    }
  }

  async function toggleVariantActive(v: ProductVariantSummary) {
    setBusy(true);
    setFormError(null);
    try {
      await updateVariant(v.id, { is_active: !v.is_active });
      closeModal();
      setNotice(`Variant '${v.sku}' ${v.is_active ? "deactivated" : "activated"}.`);
      products.reload();
    } catch (err) {
      setFormError(extractErrorMessage(err, "Couldn't update variant status."));
    } finally {
      setBusy(false);
    }
  }

  async function toggleCategoryActive(c: Category) {
    setBusy(true);
    setFormError(null);
    try {
      await updateCategory(c.id, { is_active: !c.is_active });
      closeModal();
      setNotice(`Category '${c.name}' ${c.is_active ? "deactivated" : "activated"}.`);
      categories.reload();
    } catch (err) {
      setFormError(extractErrorMessage(err, "Couldn't update category status."));
    } finally {
      setBusy(false);
    }
  }

  async function toggleBrandActive(b: Brand) {
    setBusy(true);
    setFormError(null);
    try {
      await updateBrand(b.id, { is_active: !b.is_active });
      closeModal();
      setNotice(`Brand '${b.name}' ${b.is_active ? "deactivated" : "activated"}.`);
      brands.reload();
    } catch (err) {
      setFormError(extractErrorMessage(err, "Couldn't update brand status."));
    } finally {
      setBusy(false);
    }
  }

  const hasFilters = Boolean(search || categoryFilter || brandFilter || activeFilter);
  const prodCount = products.status === "success" ? products.data.count : undefined;
  const catCount = categories.status === "success" ? categories.data.count : undefined;
  const brandCount = brands.status === "success" ? brands.data.count : undefined;

  const filteredCategories =
    categories.status === "success"
      ? categories.data.results.filter((c) => c.name.toLowerCase().includes(metaSearch.trim().toLowerCase()))
      : [];
  const filteredBrands =
    brands.status === "success"
      ? brands.data.results.filter((b) => b.name.toLowerCase().includes(metaSearch.trim().toLowerCase()))
      : [];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Products"
        subtitle="Manage footwear models, sizes, colours, and SKUs."
        actions={
          canManage ? (
            <>
              {tab === "products" && (
                <Button leftIcon="plus" onClick={() => openProductModal()}>
                  Add Product
                </Button>
              )}
              {tab === "categories" && (
                <Button leftIcon="plus" onClick={() => openCategoryModal()}>
                  Add Category
                </Button>
              )}
              {tab === "brands" && (
                <Button leftIcon="plus" onClick={() => openBrandModal()}>
                  Add Brand
                </Button>
              )}
            </>
          ) : undefined
        }
      />

      {notice && <Banner variant="success">{notice}</Banner>}

      <Tabs
        ariaLabel="Catalog sections"
        active={tab}
        onChange={(next) => {
          setTab(next);
          setMetaSearch("");
        }}
        items={[
          { key: "products", label: "Products & Variants", icon: "products", count: prodCount },
          { key: "categories", label: "Categories", icon: "sliders", count: catCount },
          { key: "brands", label: "Brands", icon: "shield", count: brandCount },
        ]}
      />

      {tab === "products" && (
        <div className="space-y-3.5">
          <Card className="px-3 py-2.5">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[1fr_11rem_11rem_9.5rem_auto]">
              <div>
                <label htmlFor="prod-search" className="sr-only">Search products or SKU</label>
                <input
                  id="prod-search"
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search by model, style code, brand, or SKU…"
                  className={INPUT_CLASS}
                />
              </div>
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
                {categories.status === "success" &&
                  categories.data.results.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
              </select>
              <select
                aria-label="Filter by brand"
                value={brandFilter}
                onChange={(e) => {
                  setBrandFilter(e.target.value);
                  setPage(1);
                }}
                className={SELECT_CLASS}
              >
                <option value="">All brands</option>
                {brands.status === "success" &&
                  brands.data.results.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
              </select>
              <select
                aria-label="Filter by status"
                value={activeFilter}
                onChange={(e) => {
                  setActiveFilter(e.target.value);
                  setPage(1);
                }}
                className={SELECT_CLASS}
              >
                <option value="">All statuses</option>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
              {hasFilters && (
                <Button
                  variant="secondary"
                  leftIcon="refresh"
                  onClick={() => {
                    setSearch("");
                    setCategoryFilter("");
                    setBrandFilter("");
                    setActiveFilter("");
                    setPage(1);
                  }}
                >
                  Clear
                </Button>
              )}
            </div>
          </Card>

          {products.status === "loading" && <LoadingState label="Loading products" />}
          {products.status === "error" && (
            <ErrorState title="Couldn't load products" message={products.error.message} onRetry={products.reload} />
          )}
          {products.status === "success" && products.data.results.length === 0 && (
            <EmptyState
              title="No products in catalog yet"
              description="Add categories, brands, and footwear models with size and colour variants."
              action={canManage ? <Button leftIcon="plus" onClick={() => openProductModal()}>Add Product</Button> : undefined}
            />
          )}
          {products.status === "success" && products.data.results.length > 0 && (
            <div className="space-y-3.5">
              <div className="grid gap-4 xl:grid-cols-2">
                {products.data.results.map((p) => (
                  <Card key={p.id} className="flex flex-col p-4">
                    <div className="flex flex-col gap-2.5 border-b border-line pb-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-base font-bold text-text sm:text-lg">{p.name}</h2>
                          <Badge variant={p.is_active ? "success" : "danger"}>
                            {p.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                          <span className="font-semibold text-text/80">{p.brand_name}</span>
                          <span aria-hidden="true">·</span>
                          <Badge variant="neutral">{p.category_name}</Badge>
                          {p.style_code && (
                            <span className="rounded-md border border-line bg-paper px-1.5 py-0.5 font-mono text-[11px] font-medium text-text">
                              {p.style_code}
                            </span>
                          )}
                          <span>
                            {p.variants.length} {p.variants.length === 1 ? "variant" : "variants"}
                          </span>
                        </div>
                        {p.description && <p className="mt-1.5 text-xs leading-relaxed text-muted">{p.description}</p>}
                      </div>

                      {canManage && (
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Button variant="soft" size="sm" leftIcon="plus" onClick={() => openVariantModal(p)}>
                            Add Variant
                          </Button>
                          <Button variant="secondary" size="sm" leftIcon="edit" onClick={() => openProductModal(p)}>
                            Edit
                          </Button>
                          <ActionMenu
                            label={`Actions for ${p.name}`}
                            items={[
                              {
                                label: p.is_active ? "Deactivate Product" : "Activate Product",
                                icon: p.is_active ? "ban" : "check",
                                destructive: p.is_active,
                                onSelect: () => {
                                  if (p.is_active) {
                                    setFormError(null);
                                    setModal({ kind: "confirmProduct", product: p });
                                  } else {
                                    void toggleProductActive(p);
                                  }
                                },
                              },
                            ]}
                          />
                        </div>
                      )}
                    </div>

                    {p.variants.length > 0 ? (
                      <div className="mt-3 flex-1">
                        {/* Desktop / Tablet Table */}
                        <div className={`hidden sm:block ${TABLE_SHELL_CLASS}`}>
                          <table className="w-full min-w-[440px] text-left">
                            <thead className={TABLE_HEAD_CLASS}>
                              <tr>
                                <th className="px-2.5 py-1.5">SKU</th>
                                <th className="px-2.5 py-1.5">Size</th>
                                <th className="px-2.5 py-1.5">Colour</th>
                                <th className="px-2.5 py-1.5 text-right">Selling Price</th>
                                <th className="px-2.5 py-1.5">Status</th>
                                {canManage && <th className="px-2.5 py-1.5 text-right">Actions</th>}
                              </tr>
                            </thead>
                            <tbody className={TABLE_BODY_CLASS}>
                              {p.variants.map((v) => (
                                <tr key={v.id} className={TABLE_ROW_CLASS}>
                                  <td className="px-2.5 py-1.5 whitespace-nowrap font-mono text-xs font-semibold text-text">
                                    <div>{v.sku}</div>
                                    {v.barcode && (
                                      <div className="mt-0.5 text-[11px] font-normal text-muted">
                                        Barcode: {v.barcode}
                                      </div>
                                    )}
                                  </td>
                                  <td className="px-2.5 py-1.5">
                                    <Badge variant="forest">{v.size}</Badge>
                                  </td>
                                  <td className="px-2.5 py-1.5 text-text">{v.colour}</td>
                                  <td className="px-2.5 py-1.5 text-right whitespace-nowrap font-semibold tabular-nums text-text">
                                    {formatINR(v.default_price)}
                                  </td>
                                  <td className="px-2.5 py-1.5">
                                    <Badge variant={v.is_active ? "success" : "danger"}>
                                      {v.is_active ? "Active" : "Inactive"}
                                    </Badge>
                                  </td>
                                  {canManage && (
                                    <td className="px-2.5 py-1.5 text-right">
                                      <div className="inline-flex items-center justify-end gap-1.5">
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          leftIcon="edit"
                                          onClick={() => openVariantModal(p, v)}
                                        >
                                          Edit
                                        </Button>
                                        <ActionMenu
                                          label={`Actions for variant ${v.sku}`}
                                          items={[
                                            {
                                              label: v.is_active ? "Deactivate Variant" : "Activate Variant",
                                              icon: v.is_active ? "ban" : "check",
                                              destructive: v.is_active,
                                              onSelect: () => {
                                                if (v.is_active) {
                                                  setFormError(null);
                                                  setModal({ kind: "confirmVariant", product: p, variant: v });
                                                } else {
                                                  void toggleVariantActive(v);
                                                }
                                              },
                                            },
                                          ]}
                                        />
                                      </div>
                                    </td>
                                  )}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        {/* Mobile Variant Cards */}
                        <div className="space-y-2 sm:hidden">
                          {p.variants.map((v) => (
                            <div key={v.id} className="rounded-lg border border-line bg-paper/60 p-3">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="font-mono text-xs font-semibold text-text">
                                    <div>{v.sku}</div>
                                    {v.barcode && (
                                      <div className="mt-0.5 text-[11px] font-normal text-muted">
                                        Barcode: {v.barcode}
                                      </div>
                                    )}
                                  </div>
                                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                                    <Badge variant="forest">Size {v.size}</Badge>
                                    <span>{v.colour}</span>
                                  </div>
                                </div>
                                <div className="text-right">
                                  <div className="font-semibold tabular-nums text-text">{formatINR(v.default_price)}</div>
                                  <div className="mt-1">
                                    <Badge variant={v.is_active ? "success" : "danger"}>
                                      {v.is_active ? "Active" : "Inactive"}
                                    </Badge>
                                  </div>
                                </div>
                              </div>
                              {canManage && (
                                <div className="mt-2.5 flex justify-end gap-2 border-t border-line/70 pt-2">
                                  <Button variant="secondary" size="sm" leftIcon="edit" onClick={() => openVariantModal(p, v)}>
                                    Edit
                                  </Button>
                                  <Button
                                    variant={v.is_active ? "dangerOutline" : "outline"}
                                    size="sm"
                                    onClick={() => {
                                      if (v.is_active) {
                                        setFormError(null);
                                        setModal({ kind: "confirmVariant", product: p, variant: v });
                                      } else {
                                        void toggleVariantActive(v);
                                      }
                                    }}
                                  >
                                    {v.is_active ? "Deactivate" : "Activate"}
                                  </Button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 flex items-center justify-between rounded-lg border border-dashed border-line bg-paper/60 px-3.5 py-3 text-xs text-muted">
                        <span>No size or colour variants added yet.</span>
                        {canManage && (
                          <Button variant="soft" size="sm" leftIcon="plus" onClick={() => openVariantModal(p)}>
                            Add First Variant
                          </Button>
                        )}
                      </div>
                    )}
                  </Card>
                ))}
              </div>

              <PaginationBar
                count={products.data.count}
                noun="products"
                hasPrev={Boolean(products.data.previous)}
                hasNext={Boolean(products.data.next)}
                onPrev={() => setPage((p) => Math.max(1, p - 1))}
                onNext={() => setPage((p) => p + 1)}
              />
            </div>
          )}
        </div>
      )}

      {tab === "categories" && (
        <div className="space-y-3.5">
          <Card className="px-3 py-2.5">
            <label htmlFor="cat-search" className="sr-only">Search categories</label>
            <input
              id="cat-search"
              type="search"
              value={metaSearch}
              onChange={(e) => setMetaSearch(e.target.value)}
              placeholder="Search categories by name…"
              className={INPUT_CLASS}
            />
          </Card>

          {categories.status === "loading" && <LoadingState label="Loading categories" />}
          {categories.status === "error" && (
            <ErrorState title="Couldn't load categories" message={categories.error.message} onRetry={categories.reload} />
          )}
          {categories.status === "success" && filteredCategories.length === 0 && (
            <EmptyState
              title="No matching categories"
              description="Create footwear categories such as Running, Casual, Formal, or Sandals."
              action={canManage ? <Button leftIcon="plus" onClick={() => openCategoryModal()}>Add Category</Button> : undefined}
            />
          )}
          {categories.status === "success" && filteredCategories.length > 0 && (
            <div className={TABLE_SHELL_CLASS}>
              <table className="w-full min-w-[520px] text-left">
                <thead className={TABLE_HEAD_CLASS}>
                  <tr>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2">Description</th>
                    <th className="px-3 py-2">Status</th>
                    {canManage && <th className="px-3 py-2 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className={TABLE_BODY_CLASS}>
                  {filteredCategories.map((c) => (
                    <tr key={c.id} className={TABLE_ROW_CLASS}>
                      <td className="px-3 py-2 font-semibold text-text">{c.name}</td>
                      <td className="px-3 py-2 text-xs text-muted">{c.description || "—"}</td>
                      <td className="px-3 py-2">
                        <Badge variant={c.is_active ? "success" : "danger"}>{c.is_active ? "Active" : "Inactive"}</Badge>
                      </td>
                      {canManage && (
                        <td className="px-3 py-2 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button variant="secondary" size="sm" leftIcon="edit" onClick={() => openCategoryModal(c)}>
                              Edit
                            </Button>
                            <ActionMenu
                              label={`Actions for ${c.name}`}
                              items={[
                                {
                                  label: c.is_active ? "Deactivate" : "Activate",
                                  icon: c.is_active ? "ban" : "check",
                                  destructive: c.is_active,
                                  onSelect: () => {
                                    if (c.is_active) {
                                      setFormError(null);
                                      setModal({ kind: "confirmCategory", category: c });
                                    } else {
                                      void toggleCategoryActive(c);
                                    }
                                  },
                                },
                              ]}
                            />
                          </div>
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

      {tab === "brands" && (
        <div className="space-y-3.5">
          <Card className="px-3 py-2.5">
            <label htmlFor="brand-search" className="sr-only">Search brands</label>
            <input
              id="brand-search"
              type="search"
              value={metaSearch}
              onChange={(e) => setMetaSearch(e.target.value)}
              placeholder="Search brands by name…"
              className={INPUT_CLASS}
            />
          </Card>

          {brands.status === "loading" && <LoadingState label="Loading brands" />}
          {brands.status === "error" && (
            <ErrorState title="Couldn't load brands" message={brands.error.message} onRetry={brands.reload} />
          )}
          {brands.status === "success" && filteredBrands.length === 0 && (
            <EmptyState
              title="No matching brands"
              description="Add the footwear brands carried in your store."
              action={canManage ? <Button leftIcon="plus" onClick={() => openBrandModal()}>Add Brand</Button> : undefined}
            />
          )}
          {brands.status === "success" && filteredBrands.length > 0 && (
            <div className={TABLE_SHELL_CLASS}>
              <table className="w-full min-w-[440px] text-left">
                <thead className={TABLE_HEAD_CLASS}>
                  <tr>
                    <th className="px-3 py-2">Brand</th>
                    <th className="px-3 py-2">Status</th>
                    {canManage && <th className="px-3 py-2 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className={TABLE_BODY_CLASS}>
                  {filteredBrands.map((b) => (
                    <tr key={b.id} className={TABLE_ROW_CLASS}>
                      <td className="px-3 py-2 font-semibold text-text">{b.name}</td>
                      <td className="px-3 py-2">
                        <Badge variant={b.is_active ? "success" : "danger"}>{b.is_active ? "Active" : "Inactive"}</Badge>
                      </td>
                      {canManage && (
                        <td className="px-3 py-2 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button variant="secondary" size="sm" leftIcon="edit" onClick={() => openBrandModal(b)}>
                              Edit
                            </Button>
                            <ActionMenu
                              label={`Actions for ${b.name}`}
                              items={[
                                {
                                  label: b.is_active ? "Deactivate" : "Activate",
                                  icon: b.is_active ? "ban" : "check",
                                  destructive: b.is_active,
                                  onSelect: () => {
                                    if (b.is_active) {
                                      setFormError(null);
                                      setModal({ kind: "confirmBrand", brand: b });
                                    } else {
                                      void toggleBrandActive(b);
                                    }
                                  },
                                },
                              ]}
                            />
                          </div>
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

      {modal.kind === "product" && (
        <Modal title={modal.editing ? "Edit Product" : "Add Product"} onClose={closeModal}>
          <form onSubmit={handleSaveProduct} noValidate className="space-y-4">
            {formError && <Banner variant="error">{formError}</Banner>}
            <FormField id="prod-name" label="Product name" required error={fieldErrors.name}>
              <input id="prod-name" type="text" required value={name} onChange={(e) => setName(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <FormField id="prod-style" label="Style code">
              <input id="prod-style" type="text" value={styleCode} onChange={(e) => setStyleCode(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="prod-cat" label="Category" required>
                <select id="prod-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={SELECT_CLASS}>
                  {categories.status === "success" &&
                    categories.data.results.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                </select>
              </FormField>
              <FormField id="prod-brand" label="Brand" required>
                <select id="prod-brand" value={brandId} onChange={(e) => setBrandId(e.target.value)} className={SELECT_CLASS}>
                  {brands.status === "success" &&
                    brands.data.results.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                </select>
              </FormField>
            </div>
            <FormField id="prod-desc" label="Description">
              <textarea id="prod-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={TEXTAREA_CLASS} />
            </FormField>
            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button type="button" variant="secondary" onClick={closeModal}>Cancel</Button>
              <Button type="submit" loading={busy}>Save product</Button>
            </div>
          </form>
        </Modal>
      )}

      {modal.kind === "variant" && (
        <Modal title={modal.editing ? "Edit Variant" : `Add Variant: ${modal.product.name}`} onClose={closeModal}>
          <form onSubmit={handleSaveVariant} noValidate className="space-y-4">
            {formError && <Banner variant="error">{formError}</Banner>}
            <FormField id="var-sku" label="SKU" required error={fieldErrors.sku}>
              <input id="var-sku" type="text" required value={sku} onChange={(e) => setSku(e.target.value.toUpperCase())} className={`${INPUT_CLASS} font-mono uppercase`} />
            </FormField>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="var-size" label="Size" required error={fieldErrors.size}>
                <input id="var-size" type="text" required value={size} onChange={(e) => setSize(e.target.value)} placeholder="e.g. 8 or 8.5" className={INPUT_CLASS} />
              </FormField>
              <FormField id="var-colour" label="Colour" required error={fieldErrors.colour}>
                <input id="var-colour" type="text" required value={colour} onChange={(e) => setColour(e.target.value)} placeholder="e.g. Black" className={INPUT_CLASS} />
              </FormField>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="var-price" label="Selling price (₹)" required error={fieldErrors.default_price}>
                <input id="var-price" type="text" inputMode="decimal" required value={defaultPrice} onChange={(e) => setDefaultPrice(e.target.value)} className={INPUT_CLASS} />
              </FormField>
              <FormField id="var-mrp" label="MRP (₹, optional)" error={fieldErrors.mrp}>
                <input id="var-mrp" type="text" inputMode="decimal" value={mrp} onChange={(e) => setMrp(e.target.value)} className={INPUT_CLASS} />
              </FormField>
            </div>
            <FormField
              id="var-barcode"
              label="Manufacturer barcode (optional)"
              hint="Scan or enter EAN-13 / UPC-A box barcode"
              error={fieldErrors.barcode}
            >
              <input
                id="var-barcode"
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.preventDefault();
                }}
                placeholder="e.g. 8901234567890"
                className={`${INPUT_CLASS} font-mono`}
              />
            </FormField>
            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button type="button" variant="secondary" onClick={closeModal}>Cancel</Button>
              <Button type="submit" loading={busy}>Save variant</Button>
            </div>
          </form>
        </Modal>
      )}

      {modal.kind === "category" && (
        <Modal title={modal.editing ? "Edit Category" : "Add Category"} onClose={closeModal}>
          <form onSubmit={handleSaveCategory} noValidate className="space-y-4">
            {formError && <Banner variant="error">{formError}</Banner>}
            <FormField id="cat-name" label="Category name" required error={fieldErrors.name}>
              <input id="cat-name" type="text" required value={name} onChange={(e) => setName(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <FormField id="cat-desc" label="Description">
              <textarea id="cat-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={TEXTAREA_CLASS} />
            </FormField>
            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button type="button" variant="secondary" onClick={closeModal}>Cancel</Button>
              <Button type="submit" loading={busy}>Save category</Button>
            </div>
          </form>
        </Modal>
      )}

      {modal.kind === "brand" && (
        <Modal title={modal.editing ? "Edit Brand" : "Add Brand"} onClose={closeModal}>
          <form onSubmit={handleSaveBrand} noValidate className="space-y-4">
            {formError && <Banner variant="error">{formError}</Banner>}
            <FormField id="brand-name" label="Brand name" required error={fieldErrors.name}>
              <input id="brand-name" type="text" required value={name} onChange={(e) => setName(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button type="button" variant="secondary" onClick={closeModal}>Cancel</Button>
              <Button type="submit" loading={busy}>Save brand</Button>
            </div>
          </form>
        </Modal>
      )}

      {modal.kind === "confirmProduct" && (
        <ConfirmDialog
          title={`Deactivate ${modal.product.name}?`}
          message="Inactive products and their variants cannot be selected in new Quick Sales or Purchases, while existing stock and ledger history remain preserved."
          confirmLabel="Deactivate Product"
          destructive
          loading={busy}
          error={formError}
          onConfirm={() => void toggleProductActive(modal.product)}
          onCancel={closeModal}
        />
      )}

      {modal.kind === "confirmVariant" && (
        <ConfirmDialog
          title={`Deactivate variant ${modal.variant.sku}?`}
          message={`Size ${modal.variant.size} (${modal.variant.colour}) of ${modal.product.name} will be excluded from new Quick Sales until reactivated.`}
          confirmLabel="Deactivate Variant"
          destructive
          loading={busy}
          error={formError}
          onConfirm={() => void toggleVariantActive(modal.variant)}
          onCancel={closeModal}
        />
      )}

      {modal.kind === "confirmCategory" && (
        <ConfirmDialog
          title={`Deactivate category '${modal.category.name}'?`}
          message="Deactivating a category hides it from new product assignment while keeping existing products intact."
          confirmLabel="Deactivate Category"
          destructive
          loading={busy}
          error={formError}
          onConfirm={() => void toggleCategoryActive(modal.category)}
          onCancel={closeModal}
        />
      )}

      {modal.kind === "confirmBrand" && (
        <ConfirmDialog
          title={`Deactivate brand '${modal.brand.name}'?`}
          message="Deactivating a brand hides it from new product assignment while keeping existing products intact."
          confirmLabel="Deactivate Brand"
          destructive
          loading={busy}
          error={formError}
          onConfirm={() => void toggleBrandActive(modal.brand)}
          onCancel={closeModal}
        />
      )}
    </div>
  );
}
