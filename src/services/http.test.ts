import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, apiFetch, setUnauthorizedHandler } from "./http";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("apiFetch", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    setUnauthorizedHandler(null);
  });

  it("sends cookies and no CSRF header on GET", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }));
    await apiFetch("/health/");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/v1/health/");
    expect(init.credentials).toBe("same-origin");
    expect(init.headers["X-CSRFToken"]).toBeUndefined();
  });

  it("adds the CSRF token from the cookie on unsafe methods", async () => {
    document.cookie = "csrftoken=abc123; path=/";
    fetchMock.mockResolvedValue(jsonResponse({}));
    await apiFetch("/auth/login/", { method: "POST", body: { a: 1 } });
    const init = fetchMock.mock.calls[0][1];
    expect(init.headers["X-CSRFToken"]).toBe("abc123");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.body).toBe('{"a":1}');
  });

  it("fetches a CSRF cookie first when none exists", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}));
    await apiFetch("/auth/logout/", { method: "POST" });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/v1/auth/csrf/");
    expect(fetchMock.mock.calls[1][0]).toBe("/api/v1/auth/logout/");
  });

  it("returns undefined for 204", async () => {
    document.cookie = "csrftoken=t; path=/";
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(apiFetch("/auth/logout/", { method: "POST" })).resolves.toBeUndefined();
  });

  it("turns the API error envelope into an ApiError", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ error: { code: "invalid_credentials", message: "Invalid username or password.", details: null } }, 400),
    );
    const err = (await apiFetch("/x/").catch((e: unknown) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(400);
    expect(err.code).toBe("invalid_credentials");
    expect(err.message).toBe("Invalid username or password.");
  });

  it("gives a friendly error when the body is not the envelope (e.g. proxy HTML)", async () => {
    fetchMock.mockResolvedValue(new Response("<html>Bad gateway</html>", { status: 502 }));
    const err = (await apiFetch("/x/").catch((e: unknown) => e)) as ApiError;
    expect(err.code).toBe("unexpected_error");
    expect(err.message).not.toContain("<html>");
  });

  it("maps a network failure to network_error", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const err = (await apiFetch("/x/").catch((e: unknown) => e)) as ApiError;
    expect(err.code).toBe("network_error");
    expect(err.status).toBe(0);
  });

  it("calls the unauthorized handler on 401 unless told to ignore it", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    const body = { error: { code: "not_authenticated", message: "x", details: null } };
    fetchMock.mockResolvedValue(jsonResponse(body, 401));
    await apiFetch("/products/").catch(() => undefined);
    expect(handler).toHaveBeenCalledTimes(1);
    await apiFetch("/auth/me/", { ignoreUnauthorized: true }).catch(() => undefined);
    expect(handler).toHaveBeenCalledTimes(1);
  });
});
