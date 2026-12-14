// Admin-only endpoints. Everything except /login requires a valid admin
// session (Authorization: Bearer <token>).

import { Router } from "express";
import { now, transaction } from "../db.js";
import { validate, positiveInt, HttpError } from "../lib/validate.js";
import { createRateLimiter } from "../lib/rateLimit.js";
import { signSession, verifyPassword } from "../lib/security.js";
import { headerSafe } from "../lib/mailer.js";
import {
  memoryUpload,
  detectType,
  saveFile,
  removeFile,
  resolveStored,
  IMAGE_TYPES,
  COVER_MAX_BYTES,
} from "../lib/uploads.js";
import { serializeJob, serializeArticle, serializeTicket, serializeMessage } from "./serializers.js";
import { conversationLink } from "./support.js";

const TICKET_STATUSES = ["open", "awaiting_customer", "resolved", "closed"];
const JOB_STATUSES = ["draft", "open", "closed"];
const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Contract", "Internship"];

// Escape LIKE wildcards so search text is matched literally.
const likePattern = (q) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

function paging(query) {
  const limit = Math.min(positiveInt(query.limit) || 50, 100);
  const offset = Math.max(Number.parseInt(query.offset, 10) || 0, 0);
  return { limit, offset };
}

function slugify(title) {
  return (
    String(title)
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/[\s_-]+/g, "-")
      .slice(0, 80)
      .replace(/^-+|-+$/g, "") || "article"
  );
}

export default function adminRoutes({ db, mailer, config, log, dirs }, requireAdmin) {
  const router = Router();

  // ---------- Auth ----------
  const loginLimit = createRateLimiter({ name: "admin-login", windowMs: 15 * 60 * 1000, max: 10 });

  router.post("/login", loginLimit, (req, res) => {
    if (!config.admin.enabled) throw new HttpError(503, "Admin access is not configured on this server.");
    const email = String(req.body?.email || "").trim().toLowerCase().slice(0, 254);
    const password = String(req.body?.password || "").slice(0, 200);
    // Always run the hash check so response time doesn't reveal the email.
    const passwordOk = verifyPassword(password, config.admin.passwordHash);
    if (!passwordOk || email !== config.admin.email) {
      log.warn("admin_login_failed", { ip: req.ip });
      throw new HttpError(401, "Incorrect email or password.");
    }
    log.info("admin_login", { ip: req.ip });
    const token = signSession({ role: "admin", sub: email }, config.admin.sessionSecret, config.admin.sessionTtlSeconds);
    res.json({ token, expiresIn: config.admin.sessionTtlSeconds });
  });

  router.use(requireAdmin);

  router.get("/me", (req, res) => res.json({ email: req.admin.sub, emailNotifications: mailer.enabled }));

  router.get("/summary", (req, res) => {
    const one = (sql) => db.prepare(sql).get().n;
    res.json({
      unreadTickets: one(
        "SELECT COUNT(DISTINCT ticket_id) n FROM support_messages WHERE sender = 'customer' AND read_by_staff_at IS NULL",
      ),
      openTickets: one("SELECT COUNT(*) n FROM support_tickets WHERE status = 'open'"),
      newEnquiries: one("SELECT COUNT(*) n FROM contact_enquiries WHERE status = 'new'"),
      newApplications: one("SELECT COUNT(*) n FROM job_applications WHERE status = 'new'"),
    });
  });

  // ---------- Support inbox ----------
  router.get("/support/tickets", (req, res) => {
    const { limit, offset } = paging(req.query);
    const where = [];
    const params = [];
    const status = String(req.query.status || "");
    if (status === "unread") {
      where.push(
        "EXISTS (SELECT 1 FROM support_messages m WHERE m.ticket_id = t.id AND m.sender = 'customer' AND m.read_by_staff_at IS NULL)",
      );
    } else if (TICKET_STATUSES.includes(status)) {
      where.push("t.status = ?");
      params.push(status);
    }
    const q = String(req.query.q || "").trim().slice(0, 100);
    if (q) {
      where.push("(t.id LIKE ? ESCAPE '\\' OR t.name LIKE ? ESCAPE '\\' OR t.email LIKE ? ESCAPE '\\' OR t.subject LIKE ? ESCAPE '\\')");
      params.push(likePattern(q), likePattern(q), likePattern(q), likePattern(q));
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const rows = db
      .prepare(
        `SELECT t.*,
          (SELECT COUNT(*) FROM support_messages m WHERE m.ticket_id = t.id AND m.sender = 'customer' AND m.read_by_staff_at IS NULL) AS unread,
          (SELECT COUNT(*) FROM support_messages m WHERE m.ticket_id = t.id) AS message_count
         FROM support_tickets t ${whereSql}
         ORDER BY t.last_message_at DESC LIMIT ? OFFSET ?`,
      )
      .all(...params, limit, offset);
    const total = db.prepare(`SELECT COUNT(*) n FROM support_tickets t ${whereSql}`).get(...params).n;
    res.json({ tickets: rows.map((r) => serializeTicket(r, { admin: true })), total });
  });

  function ticketOr404(id) {
    const ticket = db.prepare("SELECT * FROM support_tickets WHERE id = ?").get(String(id).slice(0, 20));
    if (!ticket) throw new HttpError(404, "Conversation not found.");
    return ticket;
  }

  const ticketMessages = (id) =>
    db.prepare("SELECT * FROM support_messages WHERE ticket_id = ? ORDER BY id").all(id).map(serializeMessage);

  router.get("/support/tickets/:id", (req, res) => {
    const ticket = ticketOr404(req.params.id);
    // Opening a conversation marks the customer's messages as read.
    db.prepare(
      "UPDATE support_messages SET read_by_staff_at = ? WHERE ticket_id = ? AND sender = 'customer' AND read_by_staff_at IS NULL",
    ).run(now(), ticket.id);
    res.json({ ticket: serializeTicket(ticket, { admin: true }), messages: ticketMessages(ticket.id) });
  });

  router.post("/support/tickets/:id/messages", async (req, res) => {
    const ticket = ticketOr404(req.params.id);
    const data = validate(req.body, {
      message: { label: "Reply", required: true, max: 5000, type: "multiline" },
      status: { label: "Status", type: "enum", values: TICKET_STATUSES },
    });
    const nextStatus = data.status || "awaiting_customer";
    const ts = now();
    transaction(db, () => {
      db.prepare("INSERT INTO support_messages (ticket_id, sender, body, created_at, read_by_staff_at) VALUES (?, 'staff', ?, ?, ?)").run(
        ticket.id,
        data.message,
        ts,
        ts,
      );
      db.prepare(
        "UPDATE support_messages SET read_by_staff_at = ? WHERE ticket_id = ? AND sender = 'customer' AND read_by_staff_at IS NULL",
      ).run(ts, ticket.id);
      db.prepare("UPDATE support_tickets SET status = ?, updated_at = ?, last_message_at = ? WHERE id = ?").run(
        nextStatus,
        ts,
        ts,
        ticket.id,
      );
    });

    const emailStatus = await mailer.send({
      to: ticket.email,
      subject: headerSafe(`STRIKE Support replied to your message (${ticket.id})`),
      text: `Hi ${ticket.name},\n\nOur support team has replied to "${ticket.subject}":\n\n${data.message}\n\nView the full conversation or reply here:\n${conversationLink(config, ticket.id)}\n\n— STRIKE Support`,
    });

    const updated = ticketOr404(ticket.id);
    res.status(201).json({
      ticket: serializeTicket(updated, { admin: true }),
      messages: ticketMessages(ticket.id),
      customerNotified: emailStatus,
    });
  });

  router.patch("/support/tickets/:id", (req, res) => {
    const ticket = ticketOr404(req.params.id);
    const { status } = validate(req.body, {
      status: { label: "Status", required: true, type: "enum", values: TICKET_STATUSES },
    });
    db.prepare("UPDATE support_tickets SET status = ?, updated_at = ? WHERE id = ?").run(status, now(), ticket.id);
    res.json({ ticket: serializeTicket(ticketOr404(ticket.id), { admin: true }) });
  });

  // ---------- Contact enquiries ----------
  router.get("/enquiries", (req, res) => {
    const { limit, offset } = paging(req.query);
    const status = ["new", "handled"].includes(req.query.status) ? req.query.status : null;
    const where = status ? "WHERE status = ?" : "";
    const params = status ? [status] : [];
    const rows = db
      .prepare(`SELECT * FROM contact_enquiries ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset);
    const total = db.prepare(`SELECT COUNT(*) n FROM contact_enquiries ${where}`).get(...params).n;
    res.json({
      total,
      enquiries: rows.map((r) => ({
        id: r.id,
        reference: r.reference,
        name: r.name,
        email: r.email,
        phone: r.phone,
        subject: r.subject,
        message: r.message,
        status: r.status,
        notificationStatus: r.notification_status,
        createdAt: r.created_at,
      })),
    });
  });

  router.patch("/enquiries/:id", (req, res) => {
    const id = positiveInt(req.params.id);
    const { status } = validate(req.body, {
      status: { label: "Status", required: true, type: "enum", values: ["new", "handled"] },
    });
    const result = db.prepare("UPDATE contact_enquiries SET status = ? WHERE id = ?").run(status, id);
    if (!result.changes) throw new HttpError(404, "Enquiry not found.");
    res.json({ ok: true });
  });

  // ---------- Jobs ----------
  const jobRules = (partial) => ({
    title: { label: "Job title", required: !partial, max: 120 },
    description: { label: "Description", required: !partial, max: 8000, type: "multiline" },
    skills: { label: "Required skills", max: 2000, type: "multiline" },
    experience: { label: "Experience", max: 120 },
    employmentType: { label: "Employment type", required: !partial, type: "enum", values: EMPLOYMENT_TYPES },
    location: { label: "Location", required: !partial, max: 120 },
    status: { label: "Status", type: "enum", values: JOB_STATUSES },
  });

  function jobOr404(id) {
    const row = db.prepare("SELECT * FROM jobs WHERE id = ?").get(positiveInt(id));
    if (!row) throw new HttpError(404, "Job not found.");
    return row;
  }

  router.get("/jobs", (req, res) => {
    const rows = db
      .prepare(
        `SELECT j.*, (SELECT COUNT(*) FROM job_applications a WHERE a.job_id = j.id) AS applications
         FROM jobs j ORDER BY j.created_at DESC`,
      )
      .all();
    res.json({ jobs: rows.map((r) => ({ ...serializeJob(r), applications: r.applications })) });
  });

  router.post("/jobs", (req, res) => {
    const d = validate(req.body, jobRules(false));
    const ts = now();
    const result = db
      .prepare(
        `INSERT INTO jobs (title, description, skills, experience, employment_type, location, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(d.title, d.description, d.skills, d.experience, d.employmentType, d.location, d.status || "draft", ts, ts);
    res.status(201).json({ job: serializeJob(jobOr404(result.lastInsertRowid)) });
  });

  router.patch("/jobs/:id", (req, res) => {
    const job = jobOr404(req.params.id);
    const provided = Object.keys(req.body || {});
    const d = validate(req.body, jobRules(true));
    const columns = {
      title: "title",
      description: "description",
      skills: "skills",
      experience: "experience",
      employmentType: "employment_type",
      location: "location",
      status: "status",
    };
    const sets = [];
    const params = [];
    for (const [field, column] of Object.entries(columns)) {
      if (!provided.includes(field)) continue;
      if (["title", "description", "employmentType", "location", "status"].includes(field) && !d[field])
        throw new HttpError(400, "Please check the highlighted fields.", { [field]: "This field can't be empty." });
      sets.push(`${column} = ?`);
      params.push(d[field]);
    }
    if (sets.length) {
      db.prepare(`UPDATE jobs SET ${sets.join(", ")}, updated_at = ? WHERE id = ?`).run(...params, now(), job.id);
    }
    res.json({ job: serializeJob(jobOr404(job.id)) });
  });

  router.delete("/jobs/:id", (req, res) => {
    const job = jobOr404(req.params.id);
    // Applications are kept (job_id becomes NULL, job_title is preserved).
    db.prepare("DELETE FROM jobs WHERE id = ?").run(job.id);
    res.json({ ok: true });
  });

  // ---------- Applications ----------
  router.get("/applications", (req, res) => {
    const { limit, offset } = paging(req.query);
    const where = [];
    const params = [];
    if (req.query.jobId) {
      where.push("job_id = ?");
      params.push(positiveInt(req.query.jobId));
    }
    if (["new", "reviewed", "archived"].includes(req.query.status)) {
      where.push("status = ?");
      params.push(req.query.status);
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const rows = db
      .prepare(`SELECT * FROM job_applications ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset);
    const total = db.prepare(`SELECT COUNT(*) n FROM job_applications ${whereSql}`).get(...params).n;
    res.json({
      total,
      applications: rows.map((r) => ({
        id: r.id,
        reference: r.reference,
        jobId: r.job_id,
        jobTitle: r.job_title,
        name: r.name,
        email: r.email,
        phone: r.phone,
        profileUrl: r.profile_url,
        message: r.message,
        hasResume: Boolean(r.resume_file),
        resumeName: r.resume_original_name,
        status: r.status,
        createdAt: r.created_at,
      })),
    });
  });

  router.patch("/applications/:id", (req, res) => {
    const { status } = validate(req.body, {
      status: { label: "Status", required: true, type: "enum", values: ["new", "reviewed", "archived"] },
    });
    const result = db.prepare("UPDATE job_applications SET status = ? WHERE id = ?").run(status, positiveInt(req.params.id));
    if (!result.changes) throw new HttpError(404, "Application not found.");
    res.json({ ok: true });
  });

  router.get("/applications/:id/resume", (req, res) => {
    const row = db.prepare("SELECT * FROM job_applications WHERE id = ?").get(positiveInt(req.params.id));
    const file = row && resolveStored(dirs.resumes, row.resume_file);
    if (!file) throw new HttpError(404, "No resume on file.");
    res.set("Content-Type", row.resume_mime || "application/octet-stream");
    res.set("Cache-Control", "no-store");
    // Always a download, never rendered inline.
    res.attachment(row.resume_original_name || `resume-${row.reference}`);
    res.sendFile(file);
  });

  // ---------- Articles ----------
  const coverUpload = memoryUpload("cover", COVER_MAX_BYTES);

  function articleOr404(id) {
    const row = db.prepare("SELECT * FROM articles WHERE id = ?").get(positiveInt(id));
    if (!row) throw new HttpError(404, "Article not found.");
    return row;
  }

  function uniqueSlug(base, exceptId = 0) {
    let slug = base;
    for (let i = 2; db.prepare("SELECT 1 FROM articles WHERE slug = ? AND id != ?").get(slug, exceptId); i++) {
      slug = `${base}-${i}`;
    }
    return slug;
  }

  function readCover(req) {
    if (!req.file) return null;
    const type = detectType(req.file.buffer, IMAGE_TYPES);
    if (!type) throw new HttpError(400, "Cover image must be a JPG, PNG or WebP file.", { cover: "Upload a JPG, PNG or WebP image." });
    return saveFile(dirs.covers, req.file.buffer, type.ext);
  }

  const articleRules = (partial) => ({
    title: { label: "Title", required: !partial, max: 160 },
    summary: { label: "Short description", required: !partial, max: 400, type: "multiline" },
    body: { label: "Article text", required: !partial, max: 50000, type: "multiline" },
    status: { label: "Status", type: "enum", values: ["draft", "published"] },
    publishedAt: { label: "Publication date", type: "date" },
  });

  router.get("/articles", (req, res) => {
    const rows = db.prepare("SELECT * FROM articles ORDER BY COALESCE(published_at, created_at) DESC").all();
    res.json({ articles: rows.map((r) => serializeArticle(r, { withBody: true, admin: true })) });
  });

  router.post("/articles", coverUpload, (req, res) => {
    const d = validate(req.body, articleRules(false));
    const status = d.status || "draft";
    const publishedAt = status === "published" ? d.publishedAt || now() : d.publishedAt || null;
    const cover = readCover(req);
    const ts = now();
    try {
      const result = db
        .prepare(
          `INSERT INTO articles (slug, title, summary, body, cover_file, status, published_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(uniqueSlug(slugify(d.title)), d.title, d.summary, d.body, cover, status, publishedAt, ts, ts);
      res.status(201).json({ article: serializeArticle(articleOr404(result.lastInsertRowid), { admin: true }) });
    } catch (err) {
      removeFile(dirs.covers, cover);
      throw err;
    }
  });

  router.patch("/articles/:id", coverUpload, (req, res) => {
    const article = articleOr404(req.params.id);
    const provided = Object.keys(req.body || {});
    const d = validate(req.body, articleRules(true));
    const sets = [];
    const params = [];
    for (const field of ["title", "summary", "body"]) {
      if (!provided.includes(field)) continue;
      if (!d[field]) throw new HttpError(400, "Please check the highlighted fields.", { [field]: "This field can't be empty." });
      sets.push(`${field} = ?`);
      params.push(d[field]);
    }
    const status = d.status || article.status;
    if (provided.includes("status")) {
      sets.push("status = ?");
      params.push(status);
    }
    if (provided.includes("publishedAt") || (status === "published" && !article.published_at)) {
      sets.push("published_at = ?");
      params.push(d.publishedAt || (status === "published" ? now() : null));
    }
    const cover = readCover(req);
    const removeCover = req.body?.removeCover === "true";
    if (cover || removeCover) {
      sets.push("cover_file = ?");
      params.push(cover);
    }
    try {
      if (sets.length) db.prepare(`UPDATE articles SET ${sets.join(", ")}, updated_at = ? WHERE id = ?`).run(...params, now(), article.id);
    } catch (err) {
      removeFile(dirs.covers, cover);
      throw err;
    }
    if ((cover || removeCover) && article.cover_file) removeFile(dirs.covers, article.cover_file);
    res.json({ article: serializeArticle(articleOr404(article.id), { admin: true }) });
  });

  router.delete("/articles/:id", (req, res) => {
    const article = articleOr404(req.params.id);
    db.prepare("DELETE FROM articles WHERE id = ?").run(article.id);
    removeFile(dirs.covers, article.cover_file);
    res.json({ ok: true });
  });

  return router;
}
