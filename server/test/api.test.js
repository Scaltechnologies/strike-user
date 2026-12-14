// Integration tests: each suite boots the real app on a random port with a
// fresh temporary database and exercises it over HTTP.

import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadConfig } from "../src/config.js";
import { createApp } from "../src/app.js";
import { createLogger } from "../src/lib/logger.js";
import { hashPassword } from "../src/lib/security.js";

const ADMIN_EMAIL = "admin@example.test";
const ADMIN_PASSWORD = "correct horse battery staple";
const PASSWORD_HASH = hashPassword(ADMIN_PASSWORD);

async function startServer(extraEnv = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "strike-api-"));
  const config = loadConfig({
    NODE_ENV: "test",
    DATA_DIR: dir,
    CORS_ORIGINS: "http://allowed.test",
    ADMIN_EMAIL,
    ADMIN_PASSWORD_HASH: PASSWORD_HASH,
    SESSION_SECRET: "s".repeat(48),
    TICKET_TOKEN_SECRET: "t".repeat(48),
    ...extraEnv,
  });
  const app = createApp(config, { logger: createLogger({ silent: true }) });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function call(method, url, { body, headers = {}, form } = {}) {
    const init = { method, headers: { ...headers } };
    if (form) init.body = form;
    else if (body !== undefined) {
      init.body = typeof body === "string" ? body : JSON.stringify(body);
      init.headers["Content-Type"] = "application/json";
    }
    const res = await fetch(base + url, init);
    const type = res.headers.get("content-type") || "";
    const data = type.includes("json") ? await res.json() : await res.arrayBuffer();
    return { status: res.status, data, headers: res.headers };
  }

  async function login() {
    const r = await call("POST", "/api/admin/login", { body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
    assert.equal(r.status, 200);
    return { Authorization: `Bearer ${r.data.token}` };
  }

  return {
    call,
    login,
    dir,
    async stop() {
      await new Promise((r) => server.close(r));
      app.locals.ctx.db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

const human = () => ({ formStartedAt: Date.now() - 10_000 });
const contact = (over = {}) => ({
  name: "Asha",
  email: "asha@example.test",
  phone: "+91 98765 43210",
  subject: "Membership question",
  message: "How do I renew my membership card?",
  ...human(),
  ...over,
});

describe("health & platform", () => {
  let s;
  before(async () => (s = await startServer()));
  after(() => s.stop());

  test("health reports database status", async () => {
    const r = await s.call("GET", "/api/health");
    assert.equal(r.status, 200);
    assert.equal(r.data.status, "ok");
    assert.equal(r.data.database, "ok");
    assert.equal(r.data.email, "not_configured");
  });

  test("security headers are set and x-powered-by is hidden", async () => {
    const r = await s.call("GET", "/api/health");
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    assert.equal(r.headers.get("x-frame-options"), "DENY");
    assert.equal(r.headers.get("x-powered-by"), null);
  });

  test("CORS only allows listed origins", async () => {
    const ok = await s.call("OPTIONS", "/api/contact", { headers: { Origin: "http://allowed.test" } });
    assert.equal(ok.status, 204);
    assert.equal(ok.headers.get("access-control-allow-origin"), "http://allowed.test");
    const bad = await s.call("OPTIONS", "/api/contact", { headers: { Origin: "http://evil.test" } });
    assert.equal(bad.status, 403);
    assert.equal(bad.headers.get("access-control-allow-origin"), null);
  });

  test("unknown API routes return JSON 404", async () => {
    const r = await s.call("GET", "/api/nope");
    assert.equal(r.status, 404);
    assert.ok(r.data.error);
  });

  test("malformed JSON is a 400, not a 500", async () => {
    const r = await s.call("POST", "/api/contact", { body: "{bad json" });
    assert.equal(r.status, 400);
  });

  test("production config refuses to boot without secrets", async () => {
    const { assertProductionConfig } = await import("../src/config.js");
    assert.throws(() => assertProductionConfig(loadConfig({ NODE_ENV: "production" })), /Invalid production configuration/);
  });
});

describe("contact enquiries", () => {
  let s;
  before(async () => (s = await startServer()));
  after(() => s.stop());

  test("valid enquiry is stored and returns a reference", async () => {
    const r = await s.call("POST", "/api/contact", { body: contact() });
    assert.equal(r.status, 201);
    assert.match(r.data.reference, /^ENQ-[A-Z0-9]{8}$/);
    const headers = await s.login();
    const list = await s.call("GET", "/api/admin/enquiries", { headers });
    assert.equal(list.data.total, 1);
    assert.equal(list.data.enquiries[0].reference, r.data.reference);
    // SMTP isn't configured in tests, and that is recorded honestly.
    assert.equal(list.data.enquiries[0].notificationStatus, "not_configured");
  });

  test("invalid fields are rejected with per-field errors", async () => {
    const r = await s.call("POST", "/api/contact", { body: contact({ email: "nope", message: "short", name: "" }) });
    assert.equal(r.status, 400);
    assert.ok(r.data.fields.email);
    assert.ok(r.data.fields.message);
    assert.ok(r.data.fields.name);
  });

  test("same idempotency key does not create a duplicate", async () => {
    const headers = { "Idempotency-Key": "abcdefghijklmnop1234" };
    const a = await s.call("POST", "/api/contact", { body: contact(), headers });
    const b = await s.call("POST", "/api/contact", { body: contact(), headers });
    assert.equal(a.status, 201);
    assert.equal(b.status, 200);
    assert.equal(b.data.reference, a.data.reference);
    assert.equal(b.data.duplicate, true);
  });

});

describe("contact spam protection", () => {
  let s;
  before(async () => (s = await startServer()));
  after(() => s.stop());

  test("honeypot and too-fast submissions are rejected", async () => {
    const bot = await s.call("POST", "/api/contact", { body: contact({ website: "http://spam.test" }) });
    assert.equal(bot.status, 400);
    const fast = await s.call("POST", "/api/contact", { body: contact({ formStartedAt: Date.now() }) });
    assert.equal(fast.status, 400);
  });

});

describe("contact rate limiting", () => {
  let s;
  before(async () => (s = await startServer()));
  after(() => s.stop());

  test("the 6th enquiry within an hour from one IP is refused", async () => {
    for (let i = 0; i < 5; i++) {
      const ok = await s.call("POST", "/api/contact", { body: contact() });
      assert.equal(ok.status, 201);
    }
    const r = await s.call("POST", "/api/contact", { body: contact() });
    assert.equal(r.status, 429);
    assert.ok(r.headers.get("retry-after"));
  });
});

describe("support tickets", () => {
  let s;
  before(async () => (s = await startServer()));
  after(() => s.stop());

  const ticketBody = (over = {}) => ({
    name: "Ravi",
    email: "ravi@example.test",
    category: "payment",
    subject: "Charged twice",
    message: "I was charged twice for my meal plan <script>alert(1)</script>",
    ...human(),
    ...over,
  });

  test("full customer ↔ staff conversation", async () => {
    const created = await s.call("POST", "/api/support/tickets", { body: ticketBody() });
    assert.equal(created.status, 201);
    const { ticket, token } = created.data;
    assert.match(ticket.id, /^STK-[A-Z0-9]{8}$/);
    assert.equal(ticket.status, "open");
    assert.equal(created.data.messages.length, 1);
    // Stored verbatim as text; the UI renders it as text, never HTML.
    assert.ok(created.data.messages[0].body.includes("<script>"));
    // Customer view never exposes the email address.
    assert.equal(ticket.email, undefined);

    const tok = { "X-Ticket-Token": token };

    // Staff sees it as unread in the inbox.
    const admin = await s.login();
    const inbox = await s.call("GET", "/api/admin/support/tickets?status=unread", { headers: admin });
    assert.equal(inbox.data.total, 1);
    assert.equal(inbox.data.tickets[0].unread, 1);

    // Opening marks it read.
    await s.call("GET", `/api/admin/support/tickets/${ticket.id}`, { headers: admin });
    const after = await s.call("GET", "/api/admin/support/tickets?status=unread", { headers: admin });
    assert.equal(after.data.total, 0);

    // Staff reply → awaiting customer.
    const reply = await s.call("POST", `/api/admin/support/tickets/${ticket.id}/messages`, {
      headers: admin,
      body: { message: "Sorry about that — we've started a refund." },
    });
    assert.equal(reply.status, 201);
    assert.equal(reply.data.ticket.status, "awaiting_customer");
    assert.equal(reply.data.customerNotified, "not_configured");

    // Customer sees the genuine staff reply.
    const view = await s.call("GET", `/api/support/tickets/${ticket.id}`, { headers: tok });
    assert.equal(view.status, 200);
    assert.deepEqual(view.data.messages.map((m) => m.sender), ["customer", "staff"]);

    // Customer replies → re-opened and unread again.
    const cr = await s.call("POST", `/api/support/tickets/${ticket.id}/messages`, { headers: tok, body: { message: "Thanks!" } });
    assert.equal(cr.status, 201);
    assert.equal(cr.data.ticket.status, "open");

    // Staff resolves, then closes; closed tickets reject new customer messages.
    const resolved = await s.call("PATCH", `/api/admin/support/tickets/${ticket.id}`, { headers: admin, body: { status: "resolved" } });
    assert.equal(resolved.data.ticket.status, "resolved");
    await s.call("PATCH", `/api/admin/support/tickets/${ticket.id}`, { headers: admin, body: { status: "closed" } });
    const blocked = await s.call("POST", `/api/support/tickets/${ticket.id}/messages`, { headers: tok, body: { message: "Hello?" } });
    assert.equal(blocked.status, 409);
  });

  test("a ticket cannot be read without its token", async () => {
    const created = await s.call("POST", "/api/support/tickets", { body: ticketBody({ subject: "Second" }) });
    const id = created.data.ticket.id;
    const none = await s.call("GET", `/api/support/tickets/${id}`);
    assert.equal(none.status, 404);
    const wrong = await s.call("GET", `/api/support/tickets/${id}`, { headers: { "X-Ticket-Token": "x".repeat(43) } });
    assert.equal(wrong.status, 404);
  });

  test("admin search and status filter", async () => {
    const admin = await s.login();
    const found = await s.call("GET", "/api/admin/support/tickets?q=Second", { headers: admin });
    assert.equal(found.data.total, 1);
    const wildcard = await s.call("GET", "/api/admin/support/tickets?q=%25", { headers: admin });
    assert.equal(wildcard.data.total, 0, "LIKE wildcards are matched literally");
    const closed = await s.call("GET", "/api/admin/support/tickets?status=closed", { headers: admin });
    assert.equal(closed.data.total, 1);
  });

  test("invalid category is rejected", async () => {
    const r = await s.call("POST", "/api/support/tickets", { body: ticketBody({ category: "hack" }) });
    assert.equal(r.status, 400);
  });
});

describe("admin authorization", () => {
  let s;
  before(async () => (s = await startServer()));
  after(() => s.stop());

  test("admin endpoints require a valid session", async () => {
    for (const url of ["/api/admin/me", "/api/admin/support/tickets", "/api/admin/enquiries", "/api/admin/jobs", "/api/admin/articles"]) {
      const r = await s.call("GET", url);
      assert.equal(r.status, 401, url);
    }
    const forged = await s.call("GET", "/api/admin/me", { headers: { Authorization: "Bearer eyJyb2xlIjoiYWRtaW4ifQ.forged" } });
    assert.equal(forged.status, 401);
  });

  test("wrong password is rejected", async () => {
    const r = await s.call("POST", "/api/admin/login", { body: { email: ADMIN_EMAIL, password: "wrong" } });
    assert.equal(r.status, 401);
  });

  test("valid login works", async () => {
    const headers = await s.login();
    const me = await s.call("GET", "/api/admin/me", { headers });
    assert.equal(me.status, 200);
    assert.equal(me.data.email, ADMIN_EMAIL);
  });

  test("admin is disabled when not configured", async () => {
    const bare = await startServer({ ADMIN_EMAIL: "", ADMIN_PASSWORD_HASH: "" });
    const r = await bare.call("POST", "/api/admin/login", { body: { email: "a", password: "b" } });
    assert.equal(r.status, 503);
    await bare.stop();
  });
});

describe("careers", () => {
  let s;
  let admin;
  before(async () => {
    s = await startServer();
    admin = await s.login();
  });
  after(() => s.stop());

  const pdf = () => new Blob([Buffer.from("%PDF-1.4\n%test resume\n")], { type: "application/pdf" });

  function application(fields, file) {
    const form = new FormData();
    for (const [k, v] of Object.entries({ ...human(), ...fields })) form.append(k, String(v));
    if (file) form.append("resume", file.blob, file.name);
    return form;
  }

  test("no jobs are public until opened", async () => {
    const created = await s.call("POST", "/api/admin/jobs", {
      headers: admin,
      body: {
        title: "Backend Engineer",
        description: "Build APIs.",
        skills: "Java\nSpring",
        experience: "2+ years",
        employmentType: "Full-time",
        location: "Hyderabad",
      },
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.job.status, "draft");
    assert.equal((await s.call("GET", "/api/jobs")).data.jobs.length, 0);

    const opened = await s.call("PATCH", `/api/admin/jobs/${created.data.job.id}`, { headers: admin, body: { status: "open" } });
    assert.equal(opened.data.job.status, "open");
    const pub = await s.call("GET", "/api/jobs");
    assert.equal(pub.data.jobs.length, 1);
    assert.deepEqual(pub.data.jobs[0].skills, ["Java", "Spring"]);
  });

  test("apply with a valid PDF resume; admin can download it", async () => {
    const jobId = (await s.call("GET", "/api/jobs")).data.jobs[0].id;
    const r = await s.call("POST", "/api/applications", {
      form: application(
        { jobId, name: "Meera", email: "meera@example.test", message: "I have built Spring services for three years." },
        { blob: pdf(), name: "meera.pdf" },
      ),
    });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    const list = await s.call("GET", "/api/admin/applications", { headers: admin });
    assert.equal(list.data.total, 1);
    assert.equal(list.data.applications[0].hasResume, true);
    assert.equal(list.data.applications[0].jobTitle, "Backend Engineer");
    const file = await s.call("GET", `/api/admin/applications/${list.data.applications[0].id}/resume`, { headers: admin });
    assert.equal(file.status, 200);
    assert.match(file.headers.get("content-disposition"), /attachment/);
    // Resumes are not publicly reachable.
    const anon = await s.call("GET", `/api/admin/applications/${list.data.applications[0].id}/resume`);
    assert.equal(anon.status, 401);
  });

  test("a fake PDF (wrong bytes) is rejected", async () => {
    const fake = new Blob([Buffer.from("MZ this is an exe")], { type: "application/pdf" });
    const r = await s.call("POST", "/api/applications", {
      form: application(
        { name: "X", email: "x@example.test", message: "General application with a fake resume file." },
        { blob: fake, name: "resume.pdf" },
      ),
    });
    assert.equal(r.status, 400);
    assert.ok(r.data.fields.resume);
  });

  test("oversized resume is rejected", async () => {
    const big = new Blob([Buffer.concat([Buffer.from("%PDF-"), Buffer.alloc(5 * 1024 * 1024 + 10)])]);
    const r = await s.call("POST", "/api/applications", {
      form: application({ name: "Y", email: "y@example.test", message: "General application with a big resume file." }, { blob: big, name: "big.pdf" }),
    });
    assert.equal(r.status, 413);
  });

  test("general application without a job is accepted", async () => {
    const r = await s.call("POST", "/api/applications", {
      form: application({ name: "Zoya", email: "zoya@example.test", message: "Interested in future product design roles." }),
    });
    assert.equal(r.status, 201);
  });

  test("closing a job hides it and blocks new applications", async () => {
    const jobs = (await s.call("GET", "/api/admin/jobs", { headers: admin })).data.jobs;
    await s.call("PATCH", `/api/admin/jobs/${jobs[0].id}`, { headers: admin, body: { status: "closed" } });
    assert.equal((await s.call("GET", "/api/jobs")).data.jobs.length, 0);
    const r = await s.call("POST", "/api/applications", {
      form: application({ jobId: jobs[0].id, name: "Late", email: "late@example.test", message: "Applying after the job was closed." }),
    });
    assert.equal(r.status, 400);
  });

  test("deleting a job keeps its applications", async () => {
    const jobs = (await s.call("GET", "/api/admin/jobs", { headers: admin })).data.jobs;
    const del = await s.call("DELETE", `/api/admin/jobs/${jobs[0].id}`, { headers: admin });
    assert.equal(del.status, 200);
    const apps = await s.call("GET", "/api/admin/applications", { headers: admin });
    assert.equal(apps.data.applications.find((a) => a.name === "Meera").jobTitle, "Backend Engineer");
  });
});

describe("newsroom", () => {
  let s;
  let admin;
  before(async () => {
    s = await startServer();
    admin = await s.login();
  });
  after(() => s.stop());

  const png = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c6300010000050001", "hex");

  function articleForm(fields, cover) {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, String(v));
    if (cover) form.append("cover", new Blob([cover]), "cover.png");
    return form;
  }

  test("empty newsroom returns no articles", async () => {
    const r = await s.call("GET", "/api/articles");
    assert.deepEqual(r.data.articles, []);
  });

  test("drafts are private; publishing makes them public", async () => {
    const created = await s.call("POST", "/api/admin/articles", {
      headers: admin,
      form: articleForm({ title: "Hello Newsroom", summary: "Short summary.", body: "Para one.\n\nPara two." }, png),
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    const a = created.data.article;
    assert.equal(a.status, "draft");
    assert.equal(a.slug, "hello-newsroom");
    assert.ok(a.coverUrl.startsWith("/uploads/covers/"));

    assert.equal((await s.call("GET", "/api/articles")).data.articles.length, 0);
    assert.equal((await s.call("GET", "/api/articles/hello-newsroom")).status, 404);

    const pub = await s.call("PATCH", `/api/admin/articles/${a.id}`, { headers: admin, form: articleForm({ status: "published" }) });
    assert.equal(pub.data.article.status, "published");
    assert.ok(pub.data.article.publishedAt);

    const list = await s.call("GET", "/api/articles");
    assert.equal(list.data.articles.length, 1);
    assert.equal(list.data.articles[0].body, undefined, "list omits body");
    const one = await s.call("GET", "/api/articles/hello-newsroom");
    assert.equal(one.data.article.body, "Para one.\n\nPara two.");

    const cover = await s.call("GET", a.coverUrl);
    assert.equal(cover.status, 200);
  });

  test("future publication dates stay hidden until then", async () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    await s.call("POST", "/api/admin/articles", {
      headers: admin,
      form: articleForm({ title: "Scheduled", summary: "Later.", body: "Body", status: "published", publishedAt: future }),
    });
    const titles = (await s.call("GET", "/api/articles")).data.articles.map((x) => x.title);
    assert.ok(!titles.includes("Scheduled"));
  });

  test("duplicate titles get unique slugs", async () => {
    const r = await s.call("POST", "/api/admin/articles", {
      headers: admin,
      form: articleForm({ title: "Hello Newsroom", summary: "Again.", body: "Body" }),
    });
    assert.equal(r.data.article.slug, "hello-newsroom-2");
  });

  test("non-image cover is rejected", async () => {
    const r = await s.call("POST", "/api/admin/articles", {
      headers: admin,
      form: articleForm({ title: "Bad cover", summary: "x", body: "y" }, Buffer.from("<svg onload=alert(1)>")),
    });
    assert.equal(r.status, 400);
  });

  test("unpublish and delete", async () => {
    const list = (await s.call("GET", "/api/admin/articles", { headers: admin })).data.articles;
    const a = list.find((x) => x.slug === "hello-newsroom");
    await s.call("PATCH", `/api/admin/articles/${a.id}`, { headers: admin, form: articleForm({ status: "draft" }) });
    assert.equal((await s.call("GET", "/api/articles/hello-newsroom")).status, 404);
    const del = await s.call("DELETE", `/api/admin/articles/${a.id}`, { headers: admin });
    assert.equal(del.status, 200);
    assert.equal((await s.call("GET", a.coverUrl)).status, 404, "cover file removed");
  });
});
