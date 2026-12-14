import { loadConfig, assertProductionConfig } from "./config.js";
import { createApp } from "./app.js";
import { createLogger } from "./lib/logger.js";

const log = createLogger();
const config = loadConfig();
assertProductionConfig(config);

const app = createApp(config, { logger: log });
const server = app.listen(config.port, () => {
  log.info("api_started", {
    port: config.port,
    env: config.isProduction ? "production" : "development",
    email: config.mail.enabled ? "configured" : "not_configured",
    admin: config.admin.enabled ? "configured" : "not_configured",
  });
  if (!config.mail.enabled) log.warn("email_disabled", { hint: "Set SMTP_HOST and MAIL_FROM to send notifications." });
  if (!config.admin.enabled) log.warn("admin_disabled", { hint: "Set ADMIN_EMAIL, ADMIN_PASSWORD_HASH and SESSION_SECRET." });
});

function shutdown(signal) {
  log.info("api_stopping", { signal });
  server.close(() => {
    app.locals.ctx.db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
