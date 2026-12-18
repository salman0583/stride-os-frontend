import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../app/App";
import { OWNER, renderApp, STAFF } from "../test/renderWithAuth";

vi.mock("../services/auth");
vi.mock("../services/audit");

import * as authService from "../services/auth";
import * as auditService from "../services/audit";

const auth = vi.mocked(authService);
const audit = vi.mocked(auditService);

beforeEach(() => {
  vi.resetAllMocks();
  auth.fetchCurrentUser.mockResolvedValue(OWNER);
});

describe("AuditLogPage", () => {
  it("renders read-only audit history entries", async () => {
    audit.fetchAuditLogs.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: "a-1",
          created_at: "2026-12-15T07:00:00Z",
          event: "accounts.user_created",
          actor_id: "1",
          actor_username: "syed",
          entity_type: "user",
          entity_id: "22222222-2222-2222-2222-222222222222",
          outcome: "SUCCESS",
          ip_address: "127.0.0.1",
          metadata: { username: "asha" },
        },
      ],
    });

    renderApp(<App />, "/audit");
    expect(await screen.findByText("Staff account created")).toBeInTheDocument();
    expect(screen.getByText("SUCCESS")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /delete|edit/i })).not.toBeInTheDocument();
  });

  it("blocks staff from viewing audit history", async () => {
    auth.fetchCurrentUser.mockResolvedValue(STAFF);
    renderApp(<App />, "/audit");
    expect(await screen.findByText("You don't have access to this page")).toBeInTheDocument();
  });
});
