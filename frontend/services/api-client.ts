import type { ApiErrorBody, Envelope } from "@/types/api";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "/api";

/** Error with a message that is safe to show to the user. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
}

function buildUrl(path: string, query?: Query): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  }
  const qs = params.toString();
  return `${API_BASE}${path}${qs ? `?${qs}` : ""}`;
}

function friendlyMessage(status: number, body: ApiErrorBody | null): string {
  if (body?.message && status < 500) return body.message;
  if (status === 503) return "The service is temporarily unavailable. Please try again shortly.";
  return "Something went wrong on our side. Please try again.";
}

async function send(path: string, opts: RequestOptions): Promise<Response> {
  try {
    return await fetch(buildUrl(path, opts.query), {
      method: opts.method ?? "GET",
      credentials: "include",
      headers: opts.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new ApiError("Cannot reach the server. Check your internet connection.", 0, "NETWORK");
  }
}

/** Auth endpoints that must not trigger a refresh-and-retry. */
const NO_RETRY = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
  "/auth/forgot-password",
  "/auth/reset-password",
]);

let refreshing: Promise<boolean> | null = null;

/** One refresh at a time; concurrent 401s wait for the same attempt. */
function refreshSession(): Promise<boolean> {
  refreshing ??= send("/auth/refresh", { method: "POST" })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      setTimeout(() => (refreshing = null), 0);
    });
  return refreshing;
}

function redirectToLogin(): void {
  if (typeof window === "undefined") return;
  const next = window.location.pathname + window.location.search;
  // Full reload on purpose: the session is gone, so all client state should be reset.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`/login?next=${encodeURIComponent(next)}`);
}

async function toError(res: Response): Promise<ApiError> {
  const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
  return new ApiError(friendlyMessage(res.status, body), res.status, body?.code, body?.details);
}

/** Raw response (for downloads). Handles session refresh like `apiRequest`. */
export async function apiFetch(path: string, opts: RequestOptions = {}): Promise<Response> {
  let res = await send(path, opts);
  if (res.status === 401 && !NO_RETRY.has(path)) {
    if (await refreshSession()) {
      res = await send(path, opts);
    }
    if (res.status === 401) {
      redirectToLogin();
      throw await toError(res);
    }
  }
  if (!res.ok) throw await toError(res);
  return res;
}

/** Typed JSON request. Unwraps the backend's `{ data }` envelope. */
export async function apiRequest<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const res = await apiFetch(path, opts);
  const json = (await res.json()) as Envelope<T>;
  return json.data;
}
