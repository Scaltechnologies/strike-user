import { useCallback, useEffect, useState } from "react";
import { adminRequest, fmt } from "./adminApi";
import { Badge, Button, Empty, ErrorText, Panel } from "./ui";

const NOTIFY = {
  sent: { label: "Emailed", tone: "green" },
  failed: { label: "Email failed", tone: "orange" },
  not_configured: { label: "Not emailed (SMTP off)", tone: "grey" },
  pending: { label: "Email pending", tone: "grey" },
};

export default function Enquiries({ onChange }) {
  const [status, setStatus] = useState("new");
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(null);

  const load = useCallback(() => {
    adminRequest(`/enquiries${status ? `?status=${status}` : ""}`)
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  async function mark(e, next) {
    try {
      await adminRequest(`/enquiries/${e.id}`, { method: "PATCH", body: { status: next } });
      load();
      onChange();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Panel
      title="Contact enquiries"
      actions={
        <div className="flex gap-1.5">
          {[
            ["new", "New"],
            ["handled", "Handled"],
            ["", "All"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setStatus(id)}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${status === id ? "bg-[#FF6B35] text-white" : "bg-[#F3ECE3] text-[#3A2A18]/75"}`}
            >
              {label}
            </button>
          ))}
        </div>
      }
    >
      {error && <div className="p-4"><ErrorText>{error}</ErrorText></div>}
      {!data ? (
        <Empty>Loading…</Empty>
      ) : data.enquiries.length === 0 ? (
        <Empty>No enquiries here.</Empty>
      ) : (
        <ul className="divide-y divide-[#EFE6DC]">
          {data.enquiries.map((e) => (
            <li key={e.id} className="px-5 py-4">
              <button type="button" onClick={() => setOpen(open === e.id ? null : e.id)} className="flex w-full flex-col gap-1 text-left" aria-expanded={open === e.id}>
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-[#1A1006]">{e.subject}</span>
                  <Badge tone={e.status === "new" ? "orange" : "green"}>{e.status === "new" ? "New" : "Handled"}</Badge>
                  <Badge tone={NOTIFY[e.notificationStatus]?.tone}>{NOTIFY[e.notificationStatus]?.label}</Badge>
                </span>
                <span className="text-xs text-[#3A2A18]/60">
                  {e.name} · {e.email} {e.phone ? `· ${e.phone}` : ""} · {e.reference} · {fmt(e.createdAt)}
                </span>
              </button>
              {open === e.id && (
                <div className="mt-3 flex flex-col gap-3">
                  <p className="whitespace-pre-wrap break-words rounded-lg bg-[#FCFAF8] p-3 text-sm text-[#3A2A18]">{e.message}</p>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`mailto:${e.email}?subject=${encodeURIComponent(`Re: ${e.subject} [${e.reference}]`)}`}
                      className="inline-flex items-center rounded-lg bg-[#FF6B35] px-3.5 py-2 text-sm font-semibold text-white"
                    >
                      Reply by email
                    </a>
                    {e.status === "new" ? (
                      <Button variant="secondary" onClick={() => mark(e, "handled")}>Mark handled</Button>
                    ) : (
                      <Button variant="secondary" onClick={() => mark(e, "new")}>Mark as new</Button>
                    )}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {data && <p className="border-t border-[#EFE6DC] px-5 py-2 text-xs text-[#3A2A18]/50">{data.total} enquiry(ies)</p>}
    </Panel>
  );
}
