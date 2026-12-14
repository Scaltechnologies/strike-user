// Customer side of the support ticket system.
//
// A customer starts a conversation (no account needed) and receives the
// ticket id plus an access token. Every later request must present that
// token in the X-Ticket-Token header; it is an HMAC of the ticket id, so the
// server can also email a working conversation link. Replies come only from
// STRIKE staff through the admin inbox — nothing here generates a response.

import { Router } from "express";
import { now, transaction } from "../db.js";
import { validate, idempotencyKey, looksLikeSpam, HttpError } from "../lib/validate.js";
import { createRateLimiter } from "../lib/rateLimit.js";
import { reference, ticketToken, verifyTicketToken } from "../lib/security.js";
import { headerSafe } from "../lib/mailer.js";
import { serializeTicket, serializeMessage } from "./serializers.js";

export const SUPPORT_CATEGORIES = ["membership", "payment", "account", "fraud", "business", "feedback", "other"];

const MINUTE = 60 * 1000;

export function conversationLink(config, id) {
  // Token goes in the URL fragment, which browsers never send to servers.
  return `${config.siteUrl}/support#ticket=${encodeURIComponent(id)}&token=${ticketToken(id, config.ticketSecret)}`;
}

export default function supportRoutes({ db, mailer, config, log }) {
  const router = Router();

  const createLimit = createRateLimiter({ name: "ticket-create", windowMs: 60 * MINUTE, max: 5 });
  const readLimit = createRateLimiter({ name: "ticket-read", windowMs: MINUTE, max: 120 });
  const replyLimit = createRateLimiter({
    name: "ticket-reply",
    windowMs: 10 * MINUTE,
    max: 20,
    key: (req) => `${req.ip}:${req.params.id}`,
  });

  function loadTicket(req) {
    const id = String(req.params.id || "");
    if (!/^STK-[A-Z0-9]{8}$/.test(id)) throw new HttpError(404, "Conversation not found.");
    if (!verifyTicketToken(id, req.get("X-Ticket-Token"), config.ticketSecret))
      throw new HttpError(404, "Conversation not found.");
    const ticket = db.prepare("SELECT * FROM support_tickets WHERE id = ?").get(id);
    if (!ticket) throw new HttpError(404, "Conversation not found.");
    return ticket;
  }

  function messagesOf(id) {
    return db.prepare("SELECT * FROM support_messages WHERE ticket_id = ? ORDER BY id").all(id).map(serializeMessage);
  }

  router.post("/tickets", createLimit, async (req, res) => {
    if (looksLikeSpam(req.body)) {
      log.warn("spam_rejected", { form: "support" });
      throw new HttpError(400, "We couldn't accept this submission. Please try again.");
    }
    const data = validate(req.body, {
      name: { label: "Name", required: true, max: 100 },
      email: { label: "Email", required: true, max: 254, type: "email" },
      category: { label: "Topic", required: true, type: "enum", values: SUPPORT_CATEGORIES },
      subject: { label: "Subject", required: true, max: 150 },
      message: { label: "Message", required: true, min: 10, max: 5000, type: "multiline" },
    });

    const key = idempotencyKey(req);
    if (key) {
      const existing = db.prepare("SELECT * FROM support_tickets WHERE idempotency_key = ?").get(key);
      if (existing) {
        return res.status(200).json({
          ticket: serializeTicket(existing),
          token: ticketToken(existing.id, config.ticketSecret),
          messages: messagesOf(existing.id),
          duplicate: true,
        });
      }
    }

    const id = reference("STK");
    const ts = now();
    transaction(db, () => {
      db.prepare(
        `INSERT INTO support_tickets (id, idempotency_key, name, email, category, subject, status, created_at, updated_at, last_message_at)
         VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?, ?)`,
      ).run(id, key, data.name, data.email, data.category, data.subject, ts, ts, ts);
      db.prepare("INSERT INTO support_messages (ticket_id, sender, body, created_at) VALUES (?, 'customer', ?, ?)").run(
        id,
        data.message,
        ts,
      );
    });

    const link = conversationLink(config, id);
    await Promise.all([
      mailer.send({
        to: config.mail.notifyTo,
        replyTo: data.email,
        subject: headerSafe(`[Support ${id}] ${data.subject}`),
        text: `New support conversation ${id} (${data.category}) from ${data.name} <${data.email}>.\n\n${data.message}\n\nReply from the admin inbox: ${config.siteUrl}/admin`,
      }),
      mailer.send({
        to: data.email,
        subject: headerSafe(`We've received your message (${id})`),
        text: `Hi ${data.name},\n\nThanks for contacting STRIKE support. Your reference is ${id}.\nYou can view the conversation and our replies here:\n${link}\n\nKeep this link private — anyone with it can read the conversation.\n\n— STRIKE Support`,
      }),
    ]);

    const ticket = db.prepare("SELECT * FROM support_tickets WHERE id = ?").get(id);
    res.status(201).json({
      ticket: serializeTicket(ticket),
      token: ticketToken(id, config.ticketSecret),
      messages: messagesOf(id),
    });
  });

  router.get("/tickets/:id", readLimit, (req, res) => {
    const ticket = loadTicket(req);
    res.json({ ticket: serializeTicket(ticket), messages: messagesOf(ticket.id) });
  });

  router.post("/tickets/:id/messages", replyLimit, async (req, res) => {
    const ticket = loadTicket(req);
    if (ticket.status === "closed")
      throw new HttpError(409, "This conversation is closed. Please start a new one.");
    const { message } = validate(req.body, {
      message: { label: "Message", required: true, max: 5000, type: "multiline" },
    });

    const ts = now();
    transaction(db, () => {
      db.prepare("INSERT INTO support_messages (ticket_id, sender, body, created_at) VALUES (?, 'customer', ?, ?)").run(
        ticket.id,
        message,
        ts,
      );
      // A customer reply re-opens a resolved or awaiting conversation.
      db.prepare("UPDATE support_tickets SET status = 'open', updated_at = ?, last_message_at = ? WHERE id = ?").run(
        ts,
        ts,
        ticket.id,
      );
    });

    await mailer.send({
      to: config.mail.notifyTo,
      replyTo: ticket.email,
      subject: headerSafe(`[Support ${ticket.id}] New customer reply`),
      text: `${ticket.name} replied on ${ticket.id}.\n\n${message}\n\nReply from the admin inbox: ${config.siteUrl}/admin`,
    });

    const updated = db.prepare("SELECT * FROM support_tickets WHERE id = ?").get(ticket.id);
    res.status(201).json({ ticket: serializeTicket(updated), messages: messagesOf(ticket.id) });
  });

  return router;
}
