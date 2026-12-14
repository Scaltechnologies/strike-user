// Admin API wrapper: attaches the session token (kept in sessionStorage so it
// disappears when the browser tab closes) and signals expiry on 401.

import { apiRequest, API_BASE_URL, ApiError } from "../../services/api";

const KEY = "strike.admin.session";

export const getToken = () => sessionStorage.getItem(KEY);
export const setToken = (t) => sessionStorage.setItem(KEY, t);
export const clearToken = () => sessionStorage.removeItem(KEY);

let onExpired = () => {};
export const setOnExpired = (fn) => {
  onExpired = fn;
};

export async function adminRequest(path, opts = {}) {
  try {
    return await apiRequest(`/api/admin${path}`, {
      ...opts,
      headers: { ...(opts.headers || {}), Authorization: `Bearer ${getToken() || ""}` },
    });
  } catch (err) {
    if (err.status === 401) {
      clearToken();
      onExpired();
    }
    throw err;
  }
}

export async function login(email, password) {
  const res = await apiRequest("/api/admin/login", { method: "POST", body: { email, password } });
  setToken(res.token);
  return res;
}

// Resumes need the auth header, so fetch as a blob and trigger a download.
export async function downloadResume(application) {
  const res = await fetch(`${API_BASE_URL}/api/admin/applications/${application.id}/resume`, {
    headers: { Authorization: `Bearer ${getToken() || ""}` },
  });
  if (res.status === 401) {
    clearToken();
    onExpired();
  }
  if (!res.ok) throw new ApiError("Couldn't download the resume.", { status: res.status });
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = application.resumeName || `resume-${application.reference}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const fmt = (iso) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "—";
