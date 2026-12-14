// Careers and newsroom content from the STRIKE website API.

import { apiRequest } from "./api";

export const fetchJobs = (opts) => apiRequest("/api/jobs", opts).then((d) => d.jobs);

export const fetchArticles = (opts) => apiRequest("/api/articles", opts).then((d) => d.articles);

export const fetchArticle = (slug, opts) =>
  apiRequest(`/api/articles/${encodeURIComponent(slug)}`, opts).then((d) => d.article);

/**
 * @param {FormData} form  name, email, phone, profileUrl, message, jobId?, resume?
 */
export function submitApplication(form, { idempotencyKey }) {
  return apiRequest("/api/applications", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    form,
    timeoutMs: 60000,
  });
}

export function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}
