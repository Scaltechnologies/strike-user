import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Send,
  LifeBuoy,
  CreditCard,
  UserCircle,
  ShieldAlert,
  Store,
  MessageSquareHeart,
  HelpCircle,
  ArrowLeft,
  Loader2,
  MessageCircle,
  ChevronRight,
  X,
} from "lucide-react";
import PageHeader from "../components/PageHeader";
import Footer from "../components/Footer";
import { Field, Honeypot, SubmitButton, FormError, EMAIL_RE } from "../components/forms";
import { useFormMeta } from "../hooks/useFormMeta";
import { CONTACT_EMAIL } from "../config/links";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import {
  SUPPORT_CATEGORIES,
  STATUS_LABELS,
  savedConversations,
  rememberConversation,
  forgetConversation,
  startConversation,
  fetchConversation,
  sendReply,
  fetchEmailAvailability,
} from "../services/supportService";

const CATEGORY_ICONS = {
  membership: LifeBuoy,
  payment: CreditCard,
  account: UserCircle,
  fraud: ShieldAlert,
  business: Store,
  feedback: MessageSquareHeart,
  other: HelpCircle,
};

const POLL_MS = 15000;

const formatTime = (iso) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function StatusBadge({ status }) {
  const tone =
    status === "awaiting_customer"
      ? "bg-[#FFF3E9] text-[#AC2D00]"
      : status === "open"
        ? "bg-[#F3ECE3] text-[#3A2A18]"
        : "bg-[#E8F5EC] text-[#1F6B3A]";
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${tone}`}>
      {STATUS_LABELS[status] || status}
    </span>
  );
}

function MessageBubble({ sender, body, createdAt }) {
  const isCustomer = sender === "customer";
  return (
    <div className={`flex flex-col ${isCustomer ? "items-end" : "items-start"}`}>
      <span className="mb-1 px-1 text-[11px] text-[#3A2A18]/45">
        {isCustomer ? "You" : "STRIKE Support"} · {formatTime(createdAt)}
      </span>
      {/* Rendered as plain text — never as HTML. */}
      <div
        className={`max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-[14.5px] leading-relaxed sm:max-w-[75%] ${
          isCustomer ? "rounded-br-md bg-[#FF6B35] text-white" : "rounded-bl-md bg-[#F3ECE3] text-[#1A1006]"
        }`}
      >
        {body}
      </div>
    </div>
  );
}

// ---------- Start a conversation ----------
function NewConversation({ initialCategory, onCreated, onCancel, emailOn }) {
  const [form, setForm] = useState({ name: "", email: "", category: initialCategory || "membership", subject: "", message: "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [honeypot, setHoneypot] = useState("");
  const formMeta = useFormMeta();

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  };

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const errs = {};
    if (!form.name.trim()) errs.name = "Please enter your name.";
    if (!EMAIL_RE.test(form.email.trim())) errs.email = "Please enter a valid email so we can reply.";
    if (!form.subject.trim()) errs.subject = "Please add a short subject.";
    if (form.message.trim().length < 10) errs.message = "Please describe the issue in a little more detail.";
    setErrors(errs);
    setServerError(null);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      const res = await startConversation(form, { ...formMeta.meta(), website: honeypot });
      rememberConversation({ id: res.ticket.id, token: res.token, subject: res.ticket.subject });
      formMeta.reset();
      onCreated({ id: res.ticket.id, token: res.token }, res);
    } catch (err) {
      setErrors(err.fields || {});
      setServerError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="relative flex flex-col gap-4 px-5 py-6 sm:px-7">
      <Honeypot value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
      <button
        type="button"
        onClick={onCancel}
        className="flex w-fit items-center gap-1.5 text-sm font-medium text-[#3A2A18]/60 hover:text-[#FF6B35]"
      >
        <ArrowLeft size={15} /> Back
      </button>
      <div>
        <h2 className="text-lg font-bold text-[#1A1006]">Start a conversation</h2>
        <p className="mt-1 text-sm text-[#3A2A18]/65">
          A member of the STRIKE support team will reply here{emailOn ? " and by email" : ""}.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Your name" name="name" value={form.name} onChange={change} error={errors.name} maxLength={100} autoComplete="name" disabled={busy} />
        <Field label="Email" name="email" type="email" value={form.email} onChange={change} error={errors.email} maxLength={254} autoComplete="email" disabled={busy} hint={emailOn ? "We'll send replies and a link to this conversation here." : "So our team can contact you about your request."} />
      </div>
      <Field label="Topic" name="category" value={form.category} onChange={change} error={errors.category} disabled={busy}>
        {SUPPORT_CATEGORIES.map((c) => (
          <option key={c.id} value={c.id}>
            {c.label}
          </option>
        ))}
      </Field>
      <Field label="Subject" name="subject" value={form.subject} onChange={change} error={errors.subject} maxLength={150} disabled={busy} />
      <Field
        label="How can we help?"
        name="message"
        value={form.message}
        onChange={change}
        error={errors.message}
        textarea
        maxLength={5000}
        disabled={busy}
        hint="Include dates, the business name and amounts where relevant. Never share passwords, OTPs or card numbers."
      />
      <FormError>{serverError}</FormError>
      <SubmitButton busy={busy}>
        <Send size={15} /> Send to STRIKE Support
      </SubmitButton>
      <p className="text-center text-xs leading-relaxed text-[#3A2A18]/55">
        We use your details only to handle your request, as described in our{" "}
        <Link to="/privacy" className="underline underline-offset-2 hover:text-[#FF6B35]">
          Privacy Policy
        </Link>
        . Your conversation is also saved in this browser so you can come back to it.
      </p>
    </form>
  );
}

// ---------- A conversation ----------
function Conversation({ access, initial, onBack, emailOn }) {
  const [data, setData] = useState(initial || null);
  const [loadError, setLoadError] = useState(null);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(null);
  const listRef = useRef(null);
  const messageCount = data?.messages.length || 0;

  const load = useCallback(
    async (signal) => {
      try {
        const res = await fetchConversation(access.id, access.token, { signal });
        setData(res);
        setLoadError(null);
      } catch (err) {
        if (signal?.aborted) return;
        if (err.status === 404) forgetConversation(access.id);
        setLoadError(err.status === 404 ? "This conversation couldn't be found. The link may be incomplete." : err.message);
      }
    },
    [access.id, access.token],
  );

  // Initial load + polling for staff replies while the tab is visible.
  useEffect(() => {
    const controller = new AbortController();
    const first = initial ? null : setTimeout(() => load(controller.signal), 0);
    const timer = setInterval(() => {
      if (!document.hidden) load(controller.signal);
    }, POLL_MS);
    return () => {
      controller.abort();
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load, initial]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messageCount]);

  async function submit(e) {
    e.preventDefault();
    const text = reply.trim();
    if (!text || sending) return;
    setSending(true);
    setSendError(null);
    try {
      const res = await sendReply(access.id, access.token, text);
      setData(res);
      setReply("");
    } catch (err) {
      setSendError(err.message);
    } finally {
      setSending(false);
    }
  }

  const closed = data?.ticket.status === "closed";

  return (
    <div className="flex flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-[#EFE6DC] bg-[#FFF8F3] px-5 py-4">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="mb-1 flex items-center gap-1 text-xs font-medium text-[#3A2A18]/60 hover:text-[#FF6B35]"
          >
            <ArrowLeft size={13} /> All conversations
          </button>
          <p className="truncate text-sm font-bold text-[#1A1006]">{data?.ticket.subject || "Conversation"}</p>
          <p className="text-[11px] text-[#3A2A18]/50">Reference {access.id}</p>
        </div>
        {data && <StatusBadge status={data.ticket.status} />}
      </div>

      <div ref={listRef} className="flex h-[440px] flex-col gap-4 overflow-y-auto px-5 py-6 sm:h-[480px]" aria-live="polite">
        {!data && !loadError && (
          <div className="flex flex-1 items-center justify-center gap-2 text-sm text-[#3A2A18]/60" role="status">
            <Loader2 size={16} className="animate-spin text-[#FF6B35]" /> Loading conversation…
          </div>
        )}
        {loadError && !data && <FormError>{loadError}</FormError>}
        {data?.messages.map((m) => <MessageBubble key={m.id} {...m} />)}
        {data && data.ticket.status === "open" && (
          <p className="mt-auto text-center text-xs text-[#3A2A18]/45">
            Your message is with the STRIKE support team. Replies appear here{emailOn ? " and are emailed to you" : ""}.
          </p>
        )}
        {data && data.ticket.status === "resolved" && (
          <p className="mt-auto text-center text-xs text-[#3A2A18]/45">
            This conversation is marked resolved. Reply below if you still need help.
          </p>
        )}
      </div>

      {loadError && data && (
        <p className="px-5 pb-2 text-xs text-[#8A2E22]" role="alert">
          Couldn't check for new replies: {loadError}
        </p>
      )}

      {closed ? (
        <div className="border-t border-[#EFE6DC] px-5 py-4 text-center text-sm text-[#3A2A18]/65">
          This conversation is closed.{" "}
          <button type="button" onClick={onBack} className="font-semibold text-[#FF6B35] hover:underline">
            Start a new one
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-2 border-t border-[#EFE6DC] bg-white px-4 py-3.5">
          {sendError && <FormError>{sendError}</FormError>}
          <div className="flex items-end gap-2.5">
            <label htmlFor="support-reply" className="sr-only">
              Your reply
            </label>
            <textarea
              id="support-reply"
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder="Write a reply…"
              rows={2}
              maxLength={5000}
              disabled={sending || !data}
              className="min-h-[44px] flex-1 resize-none rounded-2xl border border-[#EFE6DC] bg-[#FCFAF8] px-4 py-2.5 text-sm text-[#1A1006] outline-none transition-colors focus:border-[#FF6B35]/50 focus:ring-2 focus:ring-[#FF6B35]/25 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={sending || !reply.trim()}
              aria-label="Send reply"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FF6B35] text-white transition-transform hover:scale-105 disabled:opacity-40 disabled:hover:scale-100"
            >
              {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} strokeWidth={2.2} />}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

// ---------- Home: saved conversations + topics ----------
function SavedConversationRow({ convo, onOpen, onRemove }) {
  const [status, setStatus] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    fetchConversation(convo.id, convo.token, { signal: controller.signal })
      .then((res) => setStatus(res.ticket.status))
      .catch((err) => {
        if (!controller.signal.aborted) setStatus(err.status === 404 ? "missing" : null);
      });
    return () => controller.abort();
  }, [convo.id, convo.token]);

  if (status === "missing") return null;
  return (
    <li className="flex items-center gap-2">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-[#EFE6DC] bg-[#FCFAF8] px-4 py-3 text-left transition-colors hover:border-[#FF6B35]/40 hover:bg-[#FFF3E9]"
      >
        <MessageCircle size={16} className="shrink-0 text-[#FF6B35]" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-[#1A1006]">{convo.subject || convo.id}</span>
          <span className="block text-[11px] text-[#3A2A18]/50">{convo.id}</span>
        </span>
        {status && <StatusBadge status={status} />}
        <ChevronRight size={16} className="shrink-0 text-[#3A2A18]/40" />
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${convo.id} from this browser`}
        title="Remove from this browser"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#3A2A18]/40 hover:bg-[#F3ECE3] hover:text-[#3A2A18]"
      >
        <X size={15} />
      </button>
    </li>
  );
}

function readAccessFromHash() {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const id = params.get("ticket");
  const token = params.get("token");
  return id && token ? { id, token } : null;
}

export default function SupportHub() {
  useDocumentTitle("Support Hub");
  const [view, setView] = useState(() => {
    const fromLink = readAccessFromHash();
    return fromLink ? { name: "conversation", access: fromLink } : { name: "home" };
  });
  const [saved, setSaved] = useState(savedConversations);
  const [emailOn, setEmailOn] = useState(false);

  useEffect(() => {
    let active = true;
    fetchEmailAvailability().then((on) => active && setEmailOn(on));
    return () => {
      active = false;
    };
  }, []);

  // Conversation links from emails carry the access token in the URL
  // fragment; remember it, then remove it from the address bar.
  useEffect(() => {
    const fromLink = readAccessFromHash();
    if (fromLink) {
      rememberConversation({ ...fromLink, subject: "" });
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  const goHome = () => {
    setSaved(savedConversations());
    setView({ name: "home" });
  };

  return (
    <div className="w-full bg-[#FCFAF8]">
      <PageHeader />

      <section className="px-6 pt-8 pb-4 sm:pt-12">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-semibold uppercase tracking-[0.25em] text-[#FF6B35]">Support Hub</span>
          <h1 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-[#1A1006]">How can we help?</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[#3A2A18]/70">
            Message the STRIKE support team directly. You can also email us at{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="break-all font-semibold text-[#FF6B35] hover:underline">
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 sm:pb-24">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mx-auto flex w-full max-w-2xl flex-col overflow-hidden rounded-[1.75rem] border border-[#EFE6DC] bg-white shadow-[0_20px_50px_rgba(26,16,6,0.06)]"
        >
          {view.name === "conversation" && (
            <Conversation key={view.access.id} access={view.access} initial={view.initial} onBack={goHome} emailOn={emailOn} />
          )}

          {view.name === "new" && (
            <NewConversation
              initialCategory={view.category}
              emailOn={emailOn}
              onCancel={goHome}
              onCreated={(access, res) =>
                setView({ name: "conversation", access, initial: { ticket: res.ticket, messages: res.messages } })
              }
            />
          )}

          {view.name === "home" && (
            <div className="flex flex-col gap-7 px-5 py-6 sm:px-7">
              {saved.length > 0 && (
                <div>
                  <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-[#3A2A18]/70">Your conversations</h2>
                  <ul className="flex flex-col gap-2">
                    {saved.map((c) => (
                      <SavedConversationRow
                        key={c.id}
                        convo={c}
                        onOpen={() => setView({ name: "conversation", access: { id: c.id, token: c.token } })}
                        onRemove={() => {
                          forgetConversation(c.id);
                          setSaved(savedConversations());
                        }}
                      />
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <h2 className="text-lg font-bold text-[#1A1006]">Start a new conversation</h2>
                <p className="mt-1 text-sm text-[#3A2A18]/65">Choose a topic to get started.</p>
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {SUPPORT_CATEGORIES.map((cat) => {
                    const Icon = CATEGORY_ICONS[cat.id];
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setView({ name: "new", category: cat.id })}
                        className="flex flex-col items-start gap-1.5 rounded-2xl border border-[#EFE6DC] bg-[#FCFAF8] px-4 py-3.5 text-left transition-colors hover:border-[#FF6B35]/40 hover:bg-[#FFF3E9]"
                      >
                        <span className="flex items-center gap-2 text-sm font-semibold text-[#1A1006]">
                          <Icon size={15} className="text-[#FF6B35]" />
                          {cat.label}
                        </span>
                        <span className="text-xs leading-snug text-[#3A2A18]/60">{cat.description}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </motion.div>

        <p className="mx-auto mt-4 max-w-2xl text-center text-xs leading-relaxed text-[#3A2A18]/50">
          Every reply comes from a person on the STRIKE team. To delete your STRIKE account, see{" "}
          <Link to="/delete-account" className="underline underline-offset-2 hover:text-[#FF6B35]">
            Delete Account
          </Link>
          .
        </p>
      </section>

      <Footer />
    </div>
  );
}
