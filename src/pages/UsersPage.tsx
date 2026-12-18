import { useCallback, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import { ActionMenu } from "../components/ActionMenu";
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
} from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { useAuth } from "../modules/auth/AuthContext";
import { createStaffUser, fetchUsers, resetStaffPassword, updateUser } from "../services/users";
import type { ManagedUser } from "../types/api";
import { extractErrorMessage, extractFieldErrors } from "../utils/errors";
import { formatDateTime } from "../utils/format";

type ModalState =
  | { kind: "none" }
  | { kind: "create" }
  | { kind: "edit"; user: ManagedUser }
  | { kind: "reset"; user: ManagedUser }
  | { kind: "confirmDeactivate"; user: ManagedUser };

export function UsersPage() {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const [modal, setModal] = useState<ModalState>({ kind: "none" });
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [username, setUsername] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const loader = useCallback(
    (signal: AbortSignal) =>
      fetchUsers({ search: search.trim(), role: roleFilter, is_active: statusFilter, page }, signal),
    [search, roleFilter, statusFilter, page],
  );
  const users = useAsync(loader);

  function closeModal() {
    setModal({ kind: "none" });
    setFormError(null);
    setFieldErrors({});
    setPassword("");
  }

  function openCreate() {
    setUsername("");
    setFirstName("");
    setLastName("");
    setEmail("");
    setPassword("");
    setFormError(null);
    setFieldErrors({});
    setModal({ kind: "create" });
  }

  function openEdit(target: ManagedUser) {
    setFirstName(target.first_name);
    setLastName(target.last_name);
    setEmail(target.email);
    setFormError(null);
    setFieldErrors({});
    setModal({ kind: "edit", user: target });
  }

  function openReset(target: ManagedUser) {
    setPassword("");
    setFormError(null);
    setFieldErrors({});
    setModal({ kind: "reset", user: target });
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError(null);
    setFieldErrors({});
    try {
      const created = await createStaffUser({
        username: username.trim(),
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim(),
        password,
      });
      closeModal();
      setNotice(`Staff account '${created.username}' created.`);
      users.reload();
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setFormError(extractErrorMessage(err, "Couldn't create staff account."));
    } finally {
      setBusy(false);
    }
  }

  async function handleEdit(e: FormEvent, target: ManagedUser) {
    e.preventDefault();
    setBusy(true);
    setFormError(null);
    setFieldErrors({});
    try {
      const updated = await updateUser(target.id, {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim(),
      });
      closeModal();
      setNotice(`Updated '${updated.username}'.`);
      users.reload();
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setFormError(extractErrorMessage(err, "Couldn't update user."));
    } finally {
      setBusy(false);
    }
  }

  async function handleResetPassword(e: FormEvent, target: ManagedUser) {
    e.preventDefault();
    setBusy(true);
    setFormError(null);
    setFieldErrors({});
    try {
      await resetStaffPassword(target.id, password);
      closeModal();
      setNotice(`Password reset for '${target.username}'.`);
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setFormError(extractErrorMessage(err, "Couldn't reset password."));
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(target: ManagedUser, nextActive: boolean) {
    setBusy(true);
    setFormError(null);
    try {
      await updateUser(target.id, { is_active: nextActive });
      closeModal();
      setNotice(`Account '${target.username}' ${nextActive ? "activated" : "deactivated"}.`);
      users.reload();
    } catch (err) {
      setFormError(extractErrorMessage(err, "Couldn't change account status."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Users"
        subtitle="Manage owner and staff login accounts, roles, and password resets."
        actions={<Button leftIcon="plus" onClick={openCreate}>Create Staff</Button>}
      />

      {notice && <Banner variant="success">{notice}</Banner>}

      <Card className="grid gap-2.5 px-3 py-2.5 sm:grid-cols-2 md:grid-cols-[1fr_10rem_10rem]">
        <div>
          <label htmlFor="user-search" className="sr-only">Search users</label>
          <input
            id="user-search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by username, name, or email…"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="user-role-filter" className="sr-only">Filter by role</label>
          <select
            id="user-role-filter"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className={SELECT_CLASS}
          >
            <option value="">All roles</option>
            <option value="OWNER">Owner</option>
            <option value="STAFF">Staff</option>
          </select>
        </div>
        <div>
          <label htmlFor="user-status-filter" className="sr-only">Filter by status</label>
          <select
            id="user-status-filter"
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

      {users.status === "loading" && <LoadingState label="Loading users" />}
      {users.status === "error" && (
        <ErrorState title="Couldn't load users" message={users.error.message} onRetry={users.reload} />
      )}
      {users.status === "success" && users.data.results.length === 0 && (
        <EmptyState title="No matching users" description="Adjust your search or filters, or create a new staff account." />
      )}
      {users.status === "success" && users.data.results.length > 0 && (
        <div className="space-y-3">
          <div className={TABLE_SHELL_CLASS}>
            <table className="w-full min-w-[700px] text-left">
              <thead className={TABLE_HEAD_CLASS}>
                <tr>
                  <th className="px-3 py-2">User</th>
                  <th className="px-3 py-2">Role &amp; Permissions</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Last Sign-In</th>
                  <th className="px-3 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className={TABLE_BODY_CLASS}>
                {users.data.results.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  const menuItems = [
                    ...(u.role === "STAFF"
                      ? [
                          {
                            label: "Reset Password",
                            icon: "shield" as const,
                            onSelect: () => openReset(u),
                          },
                        ]
                      : []),
                    {
                      label: "View Activity",
                      icon: "audit" as const,
                      onSelect: () => navigate(`/audit?actor=${encodeURIComponent(u.username)}`),
                    },
                  ];
                  return (
                    <tr key={u.id} className={TABLE_ROW_CLASS}>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2 font-semibold text-text">
                          <span>{u.full_name}</span>
                          {isSelf && <Badge variant="bronze">You</Badge>}
                        </div>
                        <div className="text-xs text-muted">
                          @{u.username}
                          {u.email ? ` · ${u.email}` : ""}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant={u.role === "OWNER" ? "forest" : "neutral"}>
                          {u.role === "OWNER" ? "Owner" : "Staff"}
                        </Badge>
                        <div className="mt-0.5 text-[11px] text-muted">{u.capabilities.length} capabilities</div>
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant={u.is_active ? "success" : "danger"}>
                          {u.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-muted">
                        {u.last_login ? formatDateTime(u.last_login) : "Never"}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button variant="secondary" size="sm" leftIcon="edit" onClick={() => openEdit(u)}>
                            Edit
                          </Button>
                          {u.role === "STAFF" &&
                            (u.is_active ? (
                              <Button
                                variant="dangerOutline"
                                size="sm"
                                leftIcon="ban"
                                onClick={() => {
                                  setFormError(null);
                                  setModal({ kind: "confirmDeactivate", user: u });
                                }}
                              >
                                Deactivate
                              </Button>
                            ) : (
                              <Button
                                variant="soft"
                                size="sm"
                                leftIcon="check"
                                onClick={() => handleToggleActive(u, true)}
                              >
                                Activate
                              </Button>
                            ))}
                          <ActionMenu label={`More options for ${u.username}`} items={menuItems} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <PaginationBar
            count={users.data.count}
            noun="users"
            hasPrev={Boolean(users.data.previous)}
            hasNext={Boolean(users.data.next)}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => p + 1)}
          />
        </div>
      )}

      {modal.kind === "create" && (
        <Modal title="Create Staff Account" subtitle="New accounts receive the Staff role (5 everyday capabilities)." onClose={closeModal}>
          <form onSubmit={handleCreate} noValidate className="space-y-4">
            {formError && <Banner variant="error">{formError}</Banner>}
            <FormField id="create-username" label="Username" required error={fieldErrors.username}>
              <input id="create-username" type="text" required value={username} onChange={(e) => setUsername(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="create-first-name" label="First name" required error={fieldErrors.first_name}>
                <input id="create-first-name" type="text" required value={firstName} onChange={(e) => setFirstName(e.target.value)} className={INPUT_CLASS} />
              </FormField>
              <FormField id="create-last-name" label="Last name">
                <input id="create-last-name" type="text" value={lastName} onChange={(e) => setLastName(e.target.value)} className={INPUT_CLASS} />
              </FormField>
            </div>
            <FormField id="create-email" label="Email (optional)" error={fieldErrors.email}>
              <input id="create-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <FormField id="create-password" label="Password" required hint="At least 10 characters; avoid common or all-numeric passwords." error={fieldErrors.password}>
              <input id="create-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={closeModal}>Cancel</Button>
              <Button type="submit" loading={busy}>Create account</Button>
            </div>
          </form>
        </Modal>
      )}

      {modal.kind === "edit" && (
        <Modal
          title={`Edit User: @${modal.user.username}`}
          subtitle={`Role: ${modal.user.role === "OWNER" ? "Owner" : "Staff"} (locked)`}
          onClose={closeModal}
        >
          <form onSubmit={(e) => handleEdit(e, modal.user)} noValidate className="space-y-4">
            {formError && <Banner variant="error">{formError}</Banner>}
            <FormField id="edit-first-name" label="First name" required error={fieldErrors.first_name}>
              <input id="edit-first-name" type="text" required value={firstName} onChange={(e) => setFirstName(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <FormField id="edit-last-name" label="Last name">
              <input id="edit-last-name" type="text" value={lastName} onChange={(e) => setLastName(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <FormField id="edit-email" label="Email" error={fieldErrors.email}>
              <input id="edit-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={closeModal}>Cancel</Button>
              <Button type="submit" loading={busy}>Save changes</Button>
            </div>
          </form>
        </Modal>
      )}

      {modal.kind === "reset" && (
        <Modal title={`Reset Password: @${modal.user.username}`} onClose={closeModal}>
          <form onSubmit={(e) => handleResetPassword(e, modal.user)} noValidate className="space-y-4">
            {formError && <Banner variant="error">{formError}</Banner>}
            <FormField id="reset-password" label="New password" required hint="Minimum 10 characters." error={fieldErrors.new_password}>
              <input id="reset-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={closeModal}>Cancel</Button>
              <Button type="submit" loading={busy}>Update password</Button>
            </div>
          </form>
        </Modal>
      )}

      {modal.kind === "confirmDeactivate" && (
        <Modal title={`Deactivate @${modal.user.username}?`} onClose={closeModal}>
          <div className="space-y-4">
            {formError && <Banner variant="error">{formError}</Banner>}
            <p className="text-sm text-muted">
              {modal.user.full_name} will immediately lose access and cannot sign in until reactivated. Historical audit records remain intact.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={closeModal}>Cancel</Button>
              <Button type="button" variant="danger" loading={busy} onClick={() => handleToggleActive(modal.user, false)}>
                Confirm deactivate
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
