// Central configuration, read once from the environment.
// Every variable is documented in server/.env.example.

import path from "node:path";
import { fileURLToPath } from "node:url";

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function list(value) {
  return (value || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function loadConfig(env = process.env) {
  const isProduction = env.NODE_ENV === "production";
  const dataDir = path.resolve(serverRoot, env.DATA_DIR || "data");

  const config = {
    isProduction,
    port: Number(env.PORT) || 8787,
    // Number of reverse proxies in front of the API (e.g. 1 behind nginx).
    // Required for correct client IPs in rate limiting.
    trustProxy: env.TRUST_PROXY ? Number(env.TRUST_PROXY) || env.TRUST_PROXY : false,
    corsOrigins: list(env.CORS_ORIGINS),
    dataDir,
    dbFile: path.join(dataDir, env.DB_FILE || "strike.db"),
    uploadDir: path.join(dataDir, "uploads"),
    // Public site URL — used for links inside notification emails.
    siteUrl: (env.SITE_URL || "http://localhost:5174").replace(/\/+$/, ""),

    admin: {
      email: (env.ADMIN_EMAIL || "").trim().toLowerCase(),
      passwordHash: env.ADMIN_PASSWORD_HASH || "",
      sessionSecret: env.SESSION_SECRET || "",
      sessionTtlSeconds: Number(env.SESSION_TTL_SECONDS) || 8 * 60 * 60,
    },

    // Secret used to derive each support ticket's access token
    // (HMAC of the ticket id). Rotating it revokes all customer links.
    ticketSecret: env.TICKET_TOKEN_SECRET || (isProduction ? "" : "dev-only-ticket-secret-change-me-0000"),

    mail: {
      host: env.SMTP_HOST || "",
      port: Number(env.SMTP_PORT) || 587,
      secure: env.SMTP_SECURE === "true",
      user: env.SMTP_USER || "",
      pass: env.SMTP_PASS || "",
      from: env.MAIL_FROM || "",
      // Inbox that receives contact, support and careers notifications.
      notifyTo: env.NOTIFY_EMAIL || "support.striketechnologies@gmail.com",
    },
  };

  config.mail.enabled = Boolean(config.mail.host && config.mail.from);
  config.admin.enabled = Boolean(
    config.admin.email && config.admin.passwordHash && config.admin.sessionSecret.length >= 32,
  );

  return config;
}

// Refuse to boot in production with an unsafe configuration instead of
// running half-configured.
export function assertProductionConfig(config) {
  if (!config.isProduction) return;
  const problems = [];
  if (!config.admin.enabled)
    problems.push("ADMIN_EMAIL, ADMIN_PASSWORD_HASH and SESSION_SECRET (>= 32 chars) must be set");
  if (config.ticketSecret.length < 32) problems.push("TICKET_TOKEN_SECRET (>= 32 chars) must be set");
  if (config.corsOrigins.length === 0) problems.push("CORS_ORIGINS must list the website origin(s)");
  if (problems.length) {
    throw new Error(`Invalid production configuration:\n - ${problems.join("\n - ")}`);
  }
}
