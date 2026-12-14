import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiRequest } from "./api-client";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("apiRequest", () => {
  const fetchMock = vi.fn<typeof fetch>();
  const assign = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    Object.defineProperty(window, "location", { value: { ...window.location, assign, pathname: "/dashboard", search: "" }, writable: true });
  });
  afterEach(() => {
    fetchMock.mockReset();
    assign.mockReset();
    vi.unstubAllGlobals();
  });

  it("unwraps the data envelope", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { data: { ok: true } }));
    await expect(apiRequest("/health")).resolves.toEqual({ ok: true });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/health");
  });

  it("exposes server error code, message and details", async () => {
    fetchMock.mockResolvedValueOnce(json(409, { statusCode: 409, error: "Conflict", message: "Overlaps", code: "OVERLAP", details: { overlaps: [] } }));
    const err = await apiRequest("/daily-activities", { method: "POST", body: {} }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 409, code: "OVERLAP", message: "Overlaps", details: { overlaps: [] } });
  });

  it("hides 5xx internals behind a friendly message", async () => {
    fetchMock.mockResolvedValueOnce(json(500, { message: "db exploded" }));
    await expect(apiRequest("/x")).rejects.toThrow("Something went wrong on our side. Please try again.");
  });

  it("refreshes once for concurrent 401s, then retries", async () => {
    let refreshCalls = 0;
    const authed = new Set<string>();
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === "/api/auth/refresh") {
        refreshCalls++;
        await new Promise((r) => setTimeout(r, 5));
        authed.add("yes");
        return json(200, { data: { ok: true } });
      }
      return authed.size ? json(200, { data: url }) : json(401, { message: "expired" });
    });
    const [a, b] = await Promise.all([apiRequest<string>("/a"), apiRequest<string>("/b")]);
    expect([a, b]).toEqual(["/api/a", "/api/b"]);
    expect(refreshCalls).toBe(1);
  });

  it("redirects to login when refresh fails", async () => {
    fetchMock.mockImplementation(async (input) =>
      String(input) === "/api/auth/refresh" ? json(401, { message: "no" }) : json(401, { message: "expired" }),
    );
    await expect(apiRequest("/a")).rejects.toMatchObject({ status: 401 });
    expect(assign).toHaveBeenCalledWith("/login?next=%2Fdashboard");
  });

  it("maps network failures to a readable error", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(apiRequest("/a")).rejects.toMatchObject({ code: "NETWORK", status: 0 });
  });
});
