// Support conversations with the STRIKE team (server/src/routes/support.js).
// Replies come from real support staff via the admin inbox; nothing here is
// automated. Access to each conversation is by its id + access token, which
// are remembered in this browser's localStorage so visitors can come back.

import { apiRequest } from "./api";

export const SUPPORT_CATEGORIES = [
  { id: "membership", label: "Membership help", description: "Access, renewal, usage and validity questions." },
  { id: "payment", label: "Payments & refunds", description: "Failed, pending or duplicate payments and refunds." },
  { id: "account", label: "Account help", description: "Signing in, profile details and account deletion." },
  { id: "fraud", label: "Report suspicious activity", description: "Unauthorised redemptions or transactions." },
  { id: "business", label: "Business / partner", description: "Questions from partner businesses." },
  { id: "feedback", label: "Feedback", description: "Ideas and suggestions about STRIKE." },
  { id: "other", label: "Something else", description: "Anything not listed above." },
];

export const STATUS_LABELS = {
  open: "Waiting for STRIKE",
  awaiting_customer: "STRIKE replied",
  resolved: "Resolved",
  closed: "Closed",
};

const STORAGE_KEY = "strike.support.conversations";

export function savedConversations() {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(list) ? list.filter((c) => c && c.id && c.token) : [];
  } catch {
    return [];
  }
}

export function rememberConversation({ id, token, subject }) {
  const others = savedConversations().filter((c) => c.id !== id);
  const list = [{ id, token, subject, savedAt: new Date().toISOString() }, ...others].slice(0, 20);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Storage unavailable (private mode) — the emailed link still works.
  }
}

export function forgetConversation(id) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedConversations().filter((c) => c.id !== id)));
  } catch {
    // ignore
  }
}

// Whether the server can send email (SMTP configured), so the UI only
// promises email replies when they will actually be sent.
export function fetchEmailAvailability() {
  return apiRequest("/api/health")
    .then((h) => h.email === "configured")
    .catch(() => false);
}

export function startConversation(data, meta) {
  return apiRequest("/api/support/tickets", {
    method: "POST",
    headers: { "Idempotency-Key": meta.idempotencyKey },
    body: { ...data, formStartedAt: meta.formStartedAt, website: meta.website },
  });
}

export function fetchConversation(id, token, { signal } = {}) {
  return apiRequest(`/api/support/tickets/${encodeURIComponent(id)}`, {
    headers: { "X-Ticket-Token": token },
    signal,
  });
}

export function sendReply(id, token, message) {
  return apiRequest(`/api/support/tickets/${encodeURIComponent(id)}/messages`, {
    method: "POST",
    headers: { "X-Ticket-Token": token },
    body: { message },
  });
}
