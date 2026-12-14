// Contact form → POST /api/contact. The enquiry is stored by the API and
// forwarded to the STRIKE support inbox. A reference is only shown when the
// server has actually accepted the message.

import { apiRequest } from "./api";

/**
 * @param {{ name: string, email: string, phone: string, subject: string, message: string }} data
 * @param {{ idempotencyKey: string, formStartedAt: number, website: string }} meta
 * @returns {Promise<{ reference: string }>}
 */
export function submitContactEnquiry(data, meta) {
  return apiRequest("/api/contact", {
    method: "POST",
    headers: { "Idempotency-Key": meta.idempotencyKey },
    body: { ...data, formStartedAt: meta.formStartedAt, website: meta.website },
  });
}
