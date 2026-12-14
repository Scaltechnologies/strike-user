import { useCallback, useEffect, useRef, useState } from "react";
import { Search, RefreshCw, ArrowLeft, Send } from "lucide-react";
import { adminRequest, fmt } from "./adminApi";
import { Badge, Button, Empty, ErrorText, Panel, inputClass } from "./ui";

const STATUS = {
  open: { label: "Open", tone: "orange" },
  awaiting_customer: { label: "Awaiting customer", tone: "neutral" },
  resolved: { label: "Resolved", tone: "green" },
  closed: { label: "Closed", tone: "grey" },
};
const FILTERS = [
  { id: "", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "open", label: "Open" },
  { id: "awaiting_customer", label: "Awaiting customer" },
  { id: "resolved", label: "Resolved" },
  { id: "closed", label: "Closed" },
];

function Conversation({ id, onBack, onChanged }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [reply, setReply] = useState("");
  const [replyStatus, setReplyStatus] = useState("awaiting_customer");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const endRef = useRef(null);
  const markedRead = useRef(false);

  const load = useCallback(() => {
    adminRequest(`/support/tickets/${encodeURIComponent(id)}`)
      .then((d) => {
        setData(d);
        setError(null);
        // Opening marks messages read — refresh the list/badges once.
        if (!markedRead.current) {
          markedRead.current = true;
          onChanged();
        }
      })
      .catch((e) => setError(e.message));
  }, [id, onChanged]);

  useEffect(() => {
    load();
    const t = setInterval(() => !document.hidden && load(), 15000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [data?.messages.length]);

  async function send(e) {
    e.preventDefault();
    if (!reply.trim()) return;
    setBusy(true);
    setNote(null);
    try {
      const d = await adminRequest(`/support/tickets/${encodeURIComponent(id)}/messages`, {
        method: "POST",
        body: { message: reply, status: replyStatus },
      });
      setData(d);
      setReply("");
      setNote(
        d.customerNotified === "sent"
          ? "Reply sent and emailed to the customer."
          : d.customerNotified === "failed"
            ? "Reply saved, but the email to the customer failed. They will still see it in the Support Hub."
            : "Reply saved. Email isn't configured, so the customer will see it in the Support Hub only.",
      );
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(status) {
    try {
      const d = await adminRequest(`/support/tickets/${encodeURIComponent(id)}`, { method: "PATCH", body: { status } });
      setData((prev) => ({ ...prev, ticket: d.ticket }));
      onChanged();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!data) return <Panel>{error ? <div className="p-5"><ErrorText>{error}</ErrorText></div> : <Empty>Loading…</Empty>}</Panel>;
  const t = data.ticket;

  return (
    <Panel
      className="flex flex-col"
      title={
        <span className="flex items-center gap-2">
          <button type="button" onClick={onBack} className="lg:hidden" aria-label="Back to list">
            <ArrowLeft size={16} />
          </button>
          <span className="truncate">{t.subject}</span>
        </span>
      }
      actions={
        <select value={t.status} onChange={(e) => setStatus(e.target.value)} className={`${inputClass} w-auto py-1.5`} aria-label="Ticket status">
          {Object.entries(STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
      }
    >
      <div className="border-b border-[#EFE6DC] px-5 py-3 text-xs text-[#3A2A18]/65">
        <span className="font-semibold text-[#1A1006]">{t.name}</span> ·{" "}
        <a href={`mailto:${t.email}`} className="hover:text-[#FF6B35]">{t.email}</a> · {t.id} · {t.category} · opened {fmt(t.createdAt)}
      </div>
      <div className="flex max-h-[55vh] min-h-[240px] flex-col gap-3 overflow-y-auto px-5 py-4">
        {data.messages.map((m) => (
          <div key={m.id} className={`flex flex-col ${m.sender === "staff" ? "items-end" : "items-start"}`}>
            <span className="mb-1 text-[11px] text-[#3A2A18]/45">
              {m.sender === "staff" ? "STRIKE Support" : t.name} · {fmt(m.createdAt)}
            </span>
            <div
              className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm ${
                m.sender === "staff" ? "bg-[#FF6B35] text-white" : "bg-[#F3ECE3] text-[#1A1006]"
              }`}
            >
              {m.body}
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form onSubmit={send} className="flex flex-col gap-2 border-t border-[#EFE6DC] p-4">
        <ErrorText>{error}</ErrorText>
        {note && <p className="text-xs text-[#3A2A18]/60">{note}</p>}
        <label htmlFor="admin-reply" className="sr-only">Reply</label>
        <textarea
          id="admin-reply"
          rows={4}
          maxLength={5000}
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          placeholder={t.status === "closed" ? "This ticket is closed — replying will not reopen it unless you change the status." : "Write a reply to the customer…"}
          className={`${inputClass} resize-y`}
        />
        <div className="flex flex-wrap items-center justify-end gap-2">
          <label className="flex items-center gap-2 text-xs text-[#3A2A18]/65">
            After sending, mark as
            <select value={replyStatus} onChange={(e) => setReplyStatus(e.target.value)} className={`${inputClass} w-auto py-1.5`}>
              <option value="awaiting_customer">Awaiting customer</option>
              <option value="resolved">Resolved</option>
              <option value="open">Open</option>
            </select>
          </label>
          <Button type="submit" busy={busy} disabled={!reply.trim()}>
            <Send size={14} /> Send reply
          </Button>
        </div>
      </form>
    </Panel>
  );
}

export default function SupportInbox({ onChange }) {
  const [filter, setFilter] = useState("");
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (filter) params.set("status", filter);
    if (debounced) params.set("q", debounced);
    adminRequest(`/support/tickets?${params}`)
      .then((d) => {
        setList(d);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, [filter, debounced]);

  useEffect(() => {
    load();
    const t = setInterval(() => !document.hidden && load(), 20000);
    return () => clearInterval(t);
  }, [load]);

  const changed = useCallback(() => {
    load();
    onChange();
  }, [load, onChange]);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(320px,400px)_1fr]">
      <div className={selected ? "hidden lg:block" : ""}>
        <Panel
          title="Conversations"
          actions={
            <Button variant="secondary" onClick={load} aria-label="Refresh">
              <RefreshCw size={14} />
            </Button>
          }
        >
          <div className="flex flex-col gap-2 border-b border-[#EFE6DC] p-3">
            <div className="relative">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#3A2A18]/40" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, email, subject or reference"
                aria-label="Search conversations"
                className={`${inputClass} pl-8`}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    filter === f.id ? "bg-[#FF6B35] text-white" : "bg-[#F3ECE3] text-[#3A2A18]/75 hover:bg-[#EFE6DC]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          {error && <div className="p-3"><ErrorText>{error}</ErrorText></div>}
          {!list ? (
            <Empty>Loading…</Empty>
          ) : list.tickets.length === 0 ? (
            <Empty>No conversations match.</Empty>
          ) : (
            <ul className="max-h-[65vh] divide-y divide-[#EFE6DC] overflow-y-auto">
              {list.tickets.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(t.id)}
                    className={`flex w-full flex-col gap-1 px-4 py-3 text-left hover:bg-[#FFF8F3] ${selected === t.id ? "bg-[#FFF3E9]" : ""}`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className={`truncate text-sm ${t.unread ? "font-bold text-[#1A1006]" : "font-semibold text-[#3A2A18]"}`}>
                        {t.subject}
                      </span>
                      {t.unread > 0 && <span className="h-2 w-2 shrink-0 rounded-full bg-[#FF6B35]" aria-label="Unread" />}
                    </span>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#3A2A18]/55">
                      <span className="truncate">{t.name}</span>
                      <Badge tone={STATUS[t.status]?.tone}>{STATUS[t.status]?.label}</Badge>
                      <span>{fmt(t.lastMessageAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {list && <p className="border-t border-[#EFE6DC] px-4 py-2 text-xs text-[#3A2A18]/50">{list.total} conversation(s)</p>}
        </Panel>
      </div>
      <div className={selected ? "" : "hidden lg:block"}>
        {selected ? (
          <Conversation key={selected} id={selected} onBack={() => setSelected(null)} onChanged={changed} />
        ) : (
          <Panel>
            <Empty>Select a conversation to read and reply.</Empty>
          </Panel>
        )}
      </div>
    </div>
  );
}
