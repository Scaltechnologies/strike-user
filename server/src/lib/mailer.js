// Outgoing email via SMTP (nodemailer). Credentials live only in server
// environment variables. When SMTP is not configured, sending is skipped and
// reported as "not_configured" — callers record that status and never tell
// a visitor an email was sent when it wasn't.

import nodemailer from "nodemailer";

export function createMailer(mailConfig, log) {
  if (!mailConfig.enabled) {
    return {
      enabled: false,
      async send() {
        return "not_configured";
      },
    };
  }

  const transport = nodemailer.createTransport({
    host: mailConfig.host,
    port: mailConfig.port,
    secure: mailConfig.secure,
    auth: mailConfig.user ? { user: mailConfig.user, pass: mailConfig.pass } : undefined,
  });

  return {
    enabled: true,
    // Plain-text only: no user-supplied HTML ever reaches an email body.
    async send({ to, subject, text, replyTo }) {
      try {
        await transport.sendMail({ from: mailConfig.from, to, subject, text, replyTo });
        return "sent";
      } catch (err) {
        log.error("mail_send_failed", { code: err.code, message: err.message });
        return "failed";
      }
    },
  };
}

// Strip newlines from anything placed in a header such as Subject.
export const headerSafe = (s) => String(s).replace(/[\r\n]+/g, " ").slice(0, 200);
