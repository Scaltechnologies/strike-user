// Thin client for the STRIKE website API (server/).
//
// In development, Vite proxies /api and /uploads to the local API server
// (see vite.config.js). In production either serve the API on the same
// origin under /api (recommended, via a reverse proxy) or set
// VITE_API_BASE_URL to its origin at build time.

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(message, { status = 0, fields } = {}) {
    super(message);
    this.status = status;
    this.fields = fields || {};
  }
}

const NETWORK_MESSAGE =
  "We couldn't reach the STRIKE servers. Check your connection and try again.";

export async function apiRequest(path, { method = "GET", body, form, headers = {}, timeoutMs = 20000, signal } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (signal) signal.addEventListener("abort", () => controller.abort(), { once: true });

  const init = { method, headers: { Accept: "application/json", ...headers }, signal: controller.signal };
  if (form) init.body = form;
  else if (body !== undefined) {
    init.body = JSON.stringify(body);
    init.headers["Content-Type"] = "application/json";
  }

  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, init);
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ApiError(NETWORK_MESSAGE);
  } finally {
    clearTimeout(timer);
  }

  let data = null;
  if ((res.headers.get("content-type") || "").includes("application/json")) {
    data = await res.json().catch(() => null);
  }
  if (!res.ok) {
    const fallback =
      res.status === 429
        ? "Too many requests. Please wait a little and try again."
        : res.status >= 500 || !data
          ? "Something went wrong on our side. Please try again shortly."
          : "That request couldn't be completed.";
    throw new ApiError(data?.error || fallback, { status: res.status, fields: data?.fields });
  }
  return data;
}

// Absolute URL for files served by the API (e.g. article covers).
export const assetUrl = (p) => (p ? `${API_BASE_URL}${p}` : null);

// Random key so a retried/double-clicked submission is stored only once.
export function newIdempotencyKey() {
  if (crypto.randomUUID) return crypto.randomUUID().replace(/-/g, "");
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}
