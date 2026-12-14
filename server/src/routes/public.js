// Public, unauthenticated endpoints: contact enquiries, careers and newsroom.

import { Router } from "express";
import { now } from "../db.js";
import { validate, idempotencyKey, looksLikeSpam, positiveInt, HttpError } from "../lib/validate.js";
import { createRateLimiter } from "../lib/rateLimit.js";
import { reference } from "../lib/security.js";
import { headerSafe } from "../lib/mailer.js";
import {
  memoryUpload,
  detectType,
  saveFile,
  safeOriginalName,
  RESUME_TYPES,
  RESUME_MAX_BYTES,
} from "../lib/uploads.js";
import { serializeJob, serializeArticle } from "./serializers.js";

const HOUR = 60 * 60 * 1000;

export default function publicRoutes({ db, mailer, config, log, dirs }) {
  const router = Router();

  // ---------- Contact enquiries ----------
  const contactLimit = createRateLimiter({ name: "contact", windowMs: HOUR, max: 5 });

  router.post("/contact", contactLimit, async (req, res) => {
    if (looksLikeSpam(req.body)) {
      log.warn("spam_rejected", { form: "contact" });
      throw new HttpError(400, "We couldn't accept this submission. Please try again.");
    }
    const data = validate(req.body, {
      name: { label: "Name", required: true, max: 100 },
      email: { label: "Email", required: true, max: 254, type: "email" },
      phone: { label: "Phone", max: 20, type: "phone" },
      subject: { label: "Subject", required: true, max: 150 },
      message: { label: "Message", required: true, min: 10, max: 5000, type: "multiline" },
    });

    const key = idempotencyKey(req);
    if (key) {
      const existing = db.prepare("SELECT reference FROM contact_enquiries WHERE idempotency_key = ?").get(key);
      if (existing) return res.status(200).json({ reference: existing.reference, duplicate: true });
    }

    const ref = reference("ENQ");
    db.prepare(
      `INSERT INTO contact_enquiries (reference, idempotency_key, name, email, phone, subject, message, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(ref, key, data.name, data.email, data.phone || null, data.subject, data.message, now());

    // The enquiry is already stored; the notification is best-effort and its
    // outcome is recorded so staff can see anything that wasn't emailed.
    const status = await mailer.send({
      to: config.mail.notifyTo,
      replyTo: data.email,
      subject: headerSafe(`[Website enquiry ${ref}] ${data.subject}`),
      text: [
        `New contact enquiry ${ref}`,
        "",
        `Name: ${data.name}`,
        `Email: ${data.email}`,
        data.phone ? `Phone: ${data.phone}` : null,
        `Subject: ${data.subject}`,
        "",
        data.message,
      ]
        .filter((l) => l !== null)
        .join("\n"),
    });
    db.prepare("UPDATE contact_enquiries SET notification_status = ? WHERE reference = ?").run(status, ref);

    res.status(201).json({ reference: ref });
  });

  // ---------- Careers ----------
  router.get("/jobs", (req, res) => {
    const rows = db.prepare("SELECT * FROM jobs WHERE status = 'open' ORDER BY created_at DESC").all();
    res.json({ jobs: rows.map(serializeJob) });
  });

  router.get("/jobs/:id", (req, res) => {
    const id = positiveInt(req.params.id);
    const row = id && db.prepare("SELECT * FROM jobs WHERE id = ? AND status = 'open'").get(id);
    if (!row) throw new HttpError(404, "This position is no longer open.");
    res.json({ job: serializeJob(row) });
  });

  const applyLimit = createRateLimiter({ name: "apply", windowMs: HOUR, max: 5 });

  router.post("/applications", applyLimit, memoryUpload("resume", RESUME_MAX_BYTES), async (req, res) => {
    if (looksLikeSpam(req.body)) {
      log.warn("spam_rejected", { form: "application" });
      throw new HttpError(400, "We couldn't accept this submission. Please try again.");
    }
    const data = validate(req.body, {
      name: { label: "Name", required: true, max: 100 },
      email: { label: "Email", required: true, max: 254, type: "email" },
      phone: { label: "Phone", max: 20, type: "phone" },
      profileUrl: { label: "Profile link", max: 300, type: "url" },
      message: { label: "Message", required: true, min: 20, max: 5000, type: "multiline" },
    });

    let job = null;
    if (req.body.jobId) {
      const jobId = positiveInt(req.body.jobId);
      job = jobId && db.prepare("SELECT id, title FROM jobs WHERE id = ? AND status = 'open'").get(jobId);
      if (!job) throw new HttpError(400, "This position is no longer accepting applications.");
    }

    let resume = null;
    if (req.file) {
      const type = detectType(req.file.buffer, RESUME_TYPES);
      if (!type) throw new HttpError(400, "Resume must be a PDF or Word (.docx) file.", { resume: "Upload a PDF or .docx file." });
      resume = { type, original: safeOriginalName(req.file.originalname) };
    }

    const key = idempotencyKey(req);
    if (key) {
      const existing = db.prepare("SELECT reference FROM job_applications WHERE idempotency_key = ?").get(key);
      if (existing) return res.status(200).json({ reference: existing.reference, duplicate: true });
    }

    const stored = resume ? saveFile(dirs.resumes, req.file.buffer, resume.type.ext) : null;
    const ref = reference("APP");
    db.prepare(
      `INSERT INTO job_applications
        (reference, idempotency_key, job_id, job_title, name, email, phone, profile_url, message,
         resume_file, resume_original_name, resume_mime, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      ref,
      key,
      job?.id ?? null,
      job?.title ?? null,
      data.name,
      data.email,
      data.phone || null,
      data.profileUrl || null,
      data.message,
      stored,
      resume?.original ?? null,
      resume?.type.mime ?? null,
      now(),
    );

    await mailer.send({
      to: config.mail.notifyTo,
      replyTo: data.email,
      subject: headerSafe(`[Careers ${ref}] ${job ? job.title : "General application"} — ${data.name}`),
      text: `A new application (${ref}) was submitted for ${job ? job.title : "a general application"}.\nReview it in the website admin panel: ${config.siteUrl}/admin`,
    });

    res.status(201).json({ reference: ref });
  });

  // ---------- Newsroom ----------
  router.get("/articles", (req, res) => {
    const rows = db
      .prepare(
        "SELECT * FROM articles WHERE status = 'published' AND published_at <= ? ORDER BY published_at DESC LIMIT 100",
      )
      .all(now());
    res.json({ articles: rows.map((r) => serializeArticle(r, { withBody: false })) });
  });

  router.get("/articles/:slug", (req, res) => {
    const row = db
      .prepare("SELECT * FROM articles WHERE slug = ? AND status = 'published' AND published_at <= ?")
      .get(String(req.params.slug).slice(0, 120), now());
    if (!row) throw new HttpError(404, "Article not found.");
    res.json({ article: serializeArticle(row, { withBody: true }) });
  });

  return router;
}
