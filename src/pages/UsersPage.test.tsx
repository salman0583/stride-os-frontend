import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../app/App";
import { ApiError } from "../services/http";
import { OWNER, renderApp } from "../test/renderWithAuth";

vi.mock("../services/auth");
vi.mock("../services/users");

import * as authService from "../services/auth";
import * as userService from "../services/users";

const auth = vi.mocked(authService);
const users = vi.mocked(userService);

const OWNER_ROW = {
  id: "1",
  username: "syed",
  first_name: "Syed",
  last_name: "Salman",
  full_name: "Syed Salman",
  email: "syed@example.com",
  role: "OWNER" as const,
  is_active: true,
  last_login: null,
  created_at: "2026-12-15T06:00:00Z",
  updated_at: "2026-12-15T06:00:00Z",
  capabilities: OWNER.capabilities,
};

const STAFF_ROW = {
  id: "2",
  username: "asha",
  first_name: "Asha",
  last_name: "Devi",
  full_name: "Asha Devi",
  email: "",
  role: "STAFF" as const,
  is_active: true,
  last_login: null,
  created_at: "2026-12-15T06:00:00Z",
  updated_at: "2026-12-15T06:00:00Z",
  capabilities: ["dashboard.view", "sales.create", "products.view", "inventory.view"],
};

beforeEach(() => {
  vi.resetAllMocks();
  auth.fetchCurrentUser.mockResolvedValue(OWNER);
});

describe("UsersPage", () => {
  it("renders user list and creates a staff account", async () => {
    users.fetchUsers.mockResolvedValue({ count: 2, next: null, previous: null, results: [OWNER_ROW, STAFF_ROW] });
    users.createStaffUser.mockResolvedValue({ ...STAFF_ROW, id: "3", username: "ravi", full_name: "Ravi Kumar" });

    renderApp(<App />, "/users");
    expect(await screen.findByText("Asha Devi")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Create Staff" }));
    await userEvent.type(screen.getByLabelText(/Username/), "ravi");
    await userEvent.type(screen.getByLabelText(/First name/), "Ravi");
    await userEvent.type(screen.getByLabelText(/Password/), "Strong-Pass-2026");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Staff account 'ravi' created.")).toBeInTheDocument();
    expect(users.createStaffUser).toHaveBeenCalledWith(
      expect.objectContaining({ username: "ravi", first_name: "Ravi", password: "Strong-Pass-2026" }),
    );
  });

  it("edits a staff user and confirms before deactivating", async () => {
    users.fetchUsers.mockResolvedValue({ count: 1, next: null, previous: null, results: [STAFF_ROW] });
    users.updateUser.mockResolvedValue({ ...STAFF_ROW, first_name: "Asha K", is_active: false });

    renderApp(<App />, "/users");
    await screen.findByText("Asha Devi");

    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    const firstName = screen.getByLabelText(/First name/);
    await userEvent.clear(firstName);
    await userEvent.type(firstName, "Asha K");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(users.updateUser).toHaveBeenCalledWith("2", expect.objectContaining({ first_name: "Asha K" }));

    await userEvent.click(screen.getByRole("button", { name: "Deactivate" }));
    expect(await screen.findByText("Deactivate @asha?")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Confirm deactivate" }));
    expect(users.updateUser).toHaveBeenCalledWith("2", { is_active: false });
  });

  it("shows empty and error states", async () => {
    users.fetchUsers.mockRejectedValueOnce(new ApiError(500, "server_error", "Database error"));
    renderApp(<App />, "/users");
    expect(await screen.findByText("Couldn't load users")).toBeInTheDocument();

    users.fetchUsers.mockResolvedValueOnce({ count: 0, next: null, previous: null, results: [] });
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No matching users")).toBeInTheDocument();
  });
});
