// Small schema validator for request bodies. Every field is trimmed, typed,
// length-capped and checked; unknown fields are dropped. Control characters
// (other than newline/tab in multiline fields) are stripped.

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;
const PHONE_RE = /^\+?[\d\s()-]{7,20}$/;
// eslint-disable-next-line no-control-regex
const CONTROL_SINGLE = /[\u0000-\u001F\u007F]/g;
// eslint-disable-next-line no-control-regex
const CONTROL_MULTI = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function clean(value, multiline) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string" && typeof value !== "number") return null;
  let s = String(value).replace(/\r\n?/g, "\n");
  s = s.replace(multiline ? CONTROL_MULTI : CONTROL_SINGLE, multiline ? "" : " ");
  return s.trim();
}

/**
 * rules: { field: { label, required, max, min, type: 'text'|'multiline'|'email'|'phone'|'url'|'enum'|'date', values } }
 * Returns the cleaned object or throws HttpError(400) with per-field messages.
 */
export function validate(body, rules) {
  const input = body && typeof body === "object" ? body : {};
  const out = {};
  const errors = {};

  for (const [field, rule] of Object.entries(rules)) {
    const label = rule.label || field;
    const value = clean(input[field], rule.type === "multiline");
    if (value === null) {
      errors[field] = `${label} is invalid.`;
      continue;
    }
    if (!value) {
      if (rule.required) errors[field] = `${label} is required.`;
      else out[field] = rule.type === "date" ? null : "";
      continue;
    }
    if (rule.min && value.length < rule.min) {
      errors[field] = `${label} must be at least ${rule.min} characters.`;
      continue;
    }
    if (value.length > (rule.max || 200)) {
      errors[field] = `${label} must be at most ${rule.max || 200} characters.`;
      continue;
    }
    switch (rule.type) {
      case "email":
        if (!EMAIL_RE.test(value)) errors[field] = `${label} must be a valid email address.`;
        else out[field] = value.toLowerCase();
        break;
      case "phone":
        if (!PHONE_RE.test(value)) errors[field] = `${label} must be a valid phone number.`;
        else out[field] = value;
        break;
      case "url": {
        let ok;
        try {
          const u = new URL(value);
          ok = u.protocol === "https:" || u.protocol === "http:";
        } catch {
          ok = false;
        }
        if (!ok) errors[field] = `${label} must be a valid http(s) link.`;
        else out[field] = value;
        break;
      }
      case "enum":
        if (!rule.values.includes(value)) errors[field] = `${label} is not a valid option.`;
        else out[field] = value;
        break;
      case "date": {
        const d = new Date(value);
        if (Number.isNaN(d.getTime())) errors[field] = `${label} must be a valid date.`;
        else out[field] = d.toISOString();
        break;
      }
      default:
        out[field] = value;
    }
  }

  if (Object.keys(errors).length) throw new HttpError(400, "Please check the highlighted fields.", errors);
  return out;
}

// Optional client-generated idempotency key (UUID-ish) to make retries safe.
export function idempotencyKey(req) {
  const key = req.get("Idempotency-Key") || "";
  return /^[A-Za-z0-9_-]{16,64}$/.test(key) ? key : null;
}

// Spam checks: a hidden honeypot field that humans never fill, and a minimum
// time between the form being rendered and submitted.
export function looksLikeSpam(body, minMs = 2500) {
  if (body?.website) return true;
  const started = Number(body?.formStartedAt);
  if (!Number.isFinite(started)) return true;
  const elapsed = Date.now() - started;
  return elapsed < minMs || elapsed > 24 * 60 * 60 * 1000;
}

export function positiveInt(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}
