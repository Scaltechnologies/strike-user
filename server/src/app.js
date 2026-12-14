import path from "node:path";
import express from "express";
import { openDatabase, migrate } from "./db.js";
import { createMailer } from "./lib/mailer.js";
import { HttpError } from "./lib/validate.js";
import { verifySession } from "./lib/security.js";
import { createLogger } from "./lib/logger.js";
import publicRoutes from "./routes/public.js";
import supportRoutes from "./routes/support.js";
import adminRoutes from "./routes/admin.js";

export function createApp(config, { logger } = {}) {
  const log = logger || createLogger();
  const db = openDatabase(config.dbFile);
  migrate(db, (msg) => log.info("migration", { msg }));
  const mailer = createMailer(config.mail, log);
  const dirs = {
    resumes: path.join(config.uploadDir, "resumes"),
    covers: path.join(config.uploadDir, "covers"),
  };
  const ctx = { config, db, mailer, log, dirs };

  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);

  // Security headers — the API only returns JSON and files.
  app.use((req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
      "Cross-Origin-Resource-Policy": "cross-origin",
    });
    if (config.isProduction) res.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    next();
  });

  // CORS allow-list. Admin auth uses a bearer token (no cookies), so
  // credentials are never allowed cross-origin and CSRF does not apply.
  app.use((req, res, next) => {
    const origin = req.get("Origin");
    if (origin && config.corsOrigins.includes(origin)) {
      res.set({
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type,Authorization,Idempotency-Key,X-Ticket-Token",
        "Access-Control-Max-Age": "600",
        Vary: "Origin",
      });
    }
    if (req.method === "OPTIONS") return res.sendStatus(origin && config.corsOrigins.includes(origin) ? 204 : 403);
    next();
  });

  app.use(express.json({ limit: "32kb" }));

  // Request log: method, path, status, duration — never bodies or tokens.
  app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
      if (req.path === "/api/health") return;
      log.info("request", {
        method: req.method,
        path: req.path.replace(/\/STK-[A-Z0-9]+/g, "/STK-*"),
        status: res.statusCode,
        ms: Date.now() - start,
      });
    });
    next();
  });

  app.get("/api/health", (req, res) => {
    let database = "ok";
    try {
      db.prepare("SELECT 1").get();
    } catch {
      database = "error";
    }
    res.status(database === "ok" ? 200 : 503).json({
      status: database === "ok" ? "ok" : "degraded",
      database,
      email: mailer.enabled ? "configured" : "not_configured",
      admin: config.admin.enabled ? "configured" : "not_configured",
      time: new Date().toISOString(),
    });
  });

  // Public article cover images.
  app.use(
    "/uploads/covers",
    express.static(dirs.covers, {
      index: false,
      dotfiles: "deny",
      maxAge: "7d",
      setHeaders: (res) => res.set("Content-Security-Policy", "default-src 'none'"),
    }),
  );

  const requireAdmin = (req, res, next) => {
    if (!config.admin.enabled) return next(new HttpError(503, "Admin access is not configured on this server."));
    const header = req.get("Authorization") || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    const session = verifySession(token, config.admin.sessionSecret);
    if (!session || session.role !== "admin") return next(new HttpError(401, "Please sign in again."));
    req.admin = session;
    next();
  };

  app.use("/api", publicRoutes(ctx));
  app.use("/api/support", supportRoutes(ctx));
  app.use("/api/admin", adminRoutes(ctx, requireAdmin));

  app.use("/api", (req, res, next) => next(new HttpError(404, "Not found.")));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err?.type === "entity.parse.failed") err = new HttpError(400, "Malformed JSON body.");
    if (err?.type === "entity.too.large") err = new HttpError(413, "Request body is too large.");
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message, fields: err.details });
    }
    log.error("unhandled_error", { path: req.path, message: err?.message, stack: config.isProduction ? undefined : err?.stack });
    res.status(500).json({ error: "Something went wrong on our side. Please try again." });
  });

  app.locals.ctx = ctx;
  return app;
}
