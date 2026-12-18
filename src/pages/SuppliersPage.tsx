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
  TABLE_BODY_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_CLASS,
  TABLE_SHELL_CLASS,
  TEXTAREA_CLASS,
} from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { createSupplier, fetchSuppliers, updateSupplier, type SupplierInput } from "../services/suppliers";
import type { Supplier } from "../types/api";
import { extractErrorMessage, extractFieldErrors } from "../utils/errors";

type ModalState =
  | { kind: "none" }
  | { kind: "create" }
  | { kind: "edit"; supplier: Supplier }
  | { kind: "confirmDeactivate"; supplier: Supplier };

const EMPTY_SUPPLIER: SupplierInput = {
  name: "",
  contact_person: "",
  phone: "",
  email: "",
  address: "",
  gstin: "",
  notes: "",
};

export function SuppliersPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<ModalState>({ kind: "none" });
  const [form, setForm] = useState<SupplierInput>(EMPTY_SUPPLIER);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const loader = useCallback(
    (signal: AbortSignal) => fetchSuppliers({ search: search.trim(), is_active: statusFilter, page }, signal),
    [search, statusFilter, page],
  );
  const suppliers = useAsync(loader);

  function closeModal() {
    setModal({ kind: "none" });
    setFormError(null);
    setFieldErrors({});
  }

  function openCreate() {
    setForm(EMPTY_SUPPLIER);
    setFormError(null);
    setFieldErrors({});
    setModal({ kind: "create" });
  }

  function openEdit(s: Supplier) {
    setForm({
      name: s.name,
      contact_person: s.contact_person,
      phone: s.phone,
      email: s.email,
      address: s.address,
      gstin: s.gstin,
      notes: s.notes,
    });
    setFormError(null);
    setFieldErrors({});
    setModal({ kind: "edit", supplier: s });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError(null);
    setFieldErrors({});
    try {
      if (modal.kind === "create") {
        const created = await createSupplier(form);
        closeModal();
        setNotice(`Supplier '${created.name}' added.`);
      } else if (modal.kind === "edit") {
        const updated = await updateSupplier(modal.supplier.id, form);
        closeModal();
        setNotice(`Supplier '${updated.name}' updated.`);
      }
      suppliers.reload();
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setFormError(extractErrorMessage(err, "Couldn't save supplier."));
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(target: Supplier, nextActive: boolean) {
    setBusy(true);
    setFormError(null);
    try {
      await updateSupplier(target.id, { is_active: nextActive });
      closeModal();
      setNotice(`Supplier '${target.name}' ${nextActive ? "activated" : "deactivated"}.`);
      suppliers.reload();
    } catch (err) {
      setFormError(extractErrorMessage(err, "Couldn't change supplier status."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Suppliers"
        subtitle="Manage footwear wholesalers, contacts, phone numbers, and GSTIN details."
        actions={<Button leftIcon="plus" onClick={openCreate}>Add Supplier</Button>}
      />

      {notice && <Banner variant="success">{notice}</Banner>}

      <Card className="grid gap-2.5 px-3 py-2.5 sm:grid-cols-[1fr_11rem]">
        <div>
          <label htmlFor="supplier-search" className="sr-only">Search suppliers</label>
          <input
            id="supplier-search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by supplier name, contact, phone, or GSTIN…"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="supplier-status" className="sr-only">Filter by status</label>
          <select
            id="supplier-status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className={SELECT_CLASS}
          >
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </div>
      </Card>

      {suppliers.status === "loading" && <LoadingState label="Loading suppliers" />}
      {suppliers.status === "error" && (
        <ErrorState title="Couldn't load suppliers" message={suppliers.error.message} onRetry={suppliers.reload} />
      )}
      {suppliers.status === "success" && suppliers.data.results.length === 0 && (
        <EmptyState
          title="No suppliers yet"
          description="Add your footwear wholesalers and distributors so they are ready when recording purchases."
          action={<Button onClick={openCreate}>Add Supplier</Button>}
        />
      )}
      {suppliers.status === "success" && suppliers.data.results.length > 0 && (
        <div className="space-y-3">
          <div className={TABLE_SHELL_CLASS}>
            <table className="w-full min-w-[640px] text-left">
              <thead className={TABLE_HEAD_CLASS}>
                <tr>
                  <th className="px-3 py-2">Supplier</th>
                  <th className="px-3 py-2">Contact</th>
                  <th className="px-3 py-2">GSTIN</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className={TABLE_BODY_CLASS}>
                {suppliers.data.results.map((s) => (
                  <tr key={s.id} className={TABLE_ROW_CLASS}>
                    <td className="px-3 py-2">
                      <div className="font-semibold text-text">{s.name}</div>
                      {s.address && <div className="text-xs text-muted">{s.address}</div>}
                    </td>
                    <td className="px-3 py-2">
                      <div className="text-text">{s.contact_person || "—"}</div>
                      <div className="text-xs text-muted">
                        {[s.phone, s.email].filter(Boolean).join(" · ") || "No phone/email"}
                      </div>
                    </td>
                    <td className="px-3 py-2 font-mono text-xs text-text">{s.gstin || "—"}</td>
                    <td className="px-3 py-2">
                      <Badge variant={s.is_active ? "success" : "danger"}>
                        {s.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1.5">
                        <Button variant="secondary" size="sm" leftIcon="edit" onClick={() => openEdit(s)}>
                          Edit
                        </Button>
                        {s.is_active ? (
                          <Button
                            variant="dangerOutline"
                            size="sm"
                            leftIcon="ban"
                            onClick={() => setModal({ kind: "confirmDeactivate", supplier: s })}
                          >
                            Deactivate
                          </Button>
                        ) : (
                          <Button variant="soft" size="sm" leftIcon="check" onClick={() => handleToggleActive(s, true)}>
                            Activate
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <PaginationBar
            count={suppliers.data.count}
            noun="suppliers"
            hasPrev={Boolean(suppliers.data.previous)}
            hasNext={Boolean(suppliers.data.next)}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => p + 1)}
          />
        </div>
      )}

      {(modal.kind === "create" || modal.kind === "edit") && (
        <Modal
          title={modal.kind === "create" ? "Add Supplier" : `Edit Supplier: ${modal.supplier.name}`}
          maxWidth="max-w-lg"
          onClose={closeModal}
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {formError && <Banner variant="error">{formError}</Banner>}
            <FormField id="sup-name" label="Supplier name" required error={fieldErrors.name}>
              <input id="sup-name" type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={INPUT_CLASS} />
            </FormField>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="sup-contact" label="Contact person">
                <input id="sup-contact" type="text" value={form.contact_person ?? ""} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} className={INPUT_CLASS} />
              </FormField>
              <FormField id="sup-phone" label="Phone" error={fieldErrors.phone}>
                <input id="sup-phone" type="tel" value={form.phone ?? ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={INPUT_CLASS} />
              </FormField>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="sup-email" label="Email" error={fieldErrors.email}>
                <input id="sup-email" type="email" value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value })} className={INPUT_CLASS} />
              </FormField>
              <FormField id="sup-gstin" label="GSTIN (optional)" error={fieldErrors.gstin}>
                <input id="sup-gstin" type="text" maxLength={15} value={form.gstin ?? ""} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} className={`${INPUT_CLASS} font-mono uppercase`} />
              </FormField>
            </div>
            <FormField id="sup-address" label="Address">
              <textarea id="sup-address" rows={2} value={form.address ?? ""} onChange={(e) => setForm({ ...form, address: e.target.value })} className={TEXTAREA_CLASS} />
            </FormField>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={closeModal}>Cancel</Button>
              <Button type="submit" loading={busy}>
                {modal.kind === "create" ? "Save supplier" : "Save changes"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {modal.kind === "confirmDeactivate" && (
        <Modal title={`Deactivate ${modal.supplier.name}?`} onClose={closeModal}>
          <div className="space-y-4">
            <p className="text-sm text-muted">
              This hides the supplier from active selection while keeping all historical purchase records intact.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={closeModal}>Cancel</Button>
              <Button type="button" variant="danger" loading={busy} onClick={() => handleToggleActive(modal.supplier, false)}>
                Confirm deactivate
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
