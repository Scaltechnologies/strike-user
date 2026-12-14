import { useCallback, useEffect, useState } from "react";
import { Plus, Download, ExternalLink } from "lucide-react";
import { adminRequest, downloadResume, fmt } from "./adminApi";
import { Badge, Button, Empty, ErrorText, Labeled, Panel, inputClass } from "./ui";

const EMPTY_JOB = { title: "", description: "", skills: "", experience: "", employmentType: "Full-time", location: "", status: "draft" };
const JOB_STATUS = { draft: { label: "Draft", tone: "grey" }, open: { label: "Open", tone: "green" }, closed: { label: "Closed", tone: "neutral" } };
const APP_STATUS = { new: { label: "New", tone: "orange" }, reviewed: { label: "Reviewed", tone: "green" }, archived: { label: "Archived", tone: "grey" } };

function JobEditor({ job, onSaved, onCancel }) {
  const [form, setForm] = useState(job ? { ...job, skills: job.skills.join("\n") } : EMPTY_JOB);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [fields, setFields] = useState({});
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});
    const body = {
      title: form.title,
      description: form.description,
      skills: form.skills,
      experience: form.experience,
      employmentType: form.employmentType,
      location: form.location,
      status: form.status,
    };
    try {
      if (job) await adminRequest(`/jobs/${job.id}`, { method: "PATCH", body });
      else await adminRequest("/jobs", { method: "POST", body });
      onSaved();
    } catch (err) {
      setError(err.message);
      setFields(err.fields || {});
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title={job ? `Edit: ${job.title}` : "New job"}>
      <form onSubmit={save} className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
        <Labeled label="Job title" error={fields.title}>
          <input value={form.title} onChange={set("title")} maxLength={120} className={inputClass} />
        </Labeled>
        <Labeled label="Location" error={fields.location} hint="e.g. Hyderabad (on-site) or Remote">
          <input value={form.location} onChange={set("location")} maxLength={120} className={inputClass} />
        </Labeled>
        <Labeled label="Employment type" error={fields.employmentType}>
          <select value={form.employmentType} onChange={set("employmentType")} className={inputClass}>
            {["Full-time", "Part-time", "Contract", "Internship"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Labeled>
        <Labeled label="Experience" error={fields.experience} hint="e.g. 2+ years">
          <input value={form.experience} onChange={set("experience")} maxLength={120} className={inputClass} />
        </Labeled>
        <div className="sm:col-span-2">
          <Labeled label="Description" error={fields.description}>
            <textarea rows={7} value={form.description} onChange={set("description")} maxLength={8000} className={`${inputClass} resize-y`} />
          </Labeled>
        </div>
        <div className="sm:col-span-2">
          <Labeled label="Required skills" error={fields.skills} hint="One skill per line.">
            <textarea rows={4} value={form.skills} onChange={set("skills")} maxLength={2000} className={`${inputClass} resize-y`} />
          </Labeled>
        </div>
        <Labeled label="Status" error={fields.status} hint="Only open jobs appear on the website.">
          <select value={form.status} onChange={set("status")} className={inputClass}>
            <option value="draft">Draft (hidden)</option>
            <option value="open">Open (published)</option>
            <option value="closed">Closed (hidden)</option>
          </select>
        </Labeled>
        <div className="flex flex-col gap-2 sm:col-span-2">
          <ErrorText>{error}</ErrorText>
          <div className="flex gap-2">
            <Button type="submit" busy={busy}>Save job</Button>
            <Button variant="secondary" onClick={onCancel}>Cancel</Button>
          </div>
        </div>
      </form>
    </Panel>
  );
}

export default function CareersAdmin({ onChange }) {
  const [jobs, setJobs] = useState(null);
  const [apps, setApps] = useState(null);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(null); // null | "new" | job
  const [jobFilter, setJobFilter] = useState("");
  const [openApp, setOpenApp] = useState(null);

  const load = useCallback(() => {
    adminRequest("/jobs").then((d) => setJobs(d.jobs)).catch((e) => setError(e.message));
    adminRequest(`/applications${jobFilter ? `?jobId=${jobFilter}` : ""}`)
      .then((d) => setApps(d))
      .catch((e) => setError(e.message));
  }, [jobFilter]);

  useEffect(() => {
    load();
  }, [load]);

  async function act(fn) {
    setError(null);
    try {
      await fn();
      load();
      onChange();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <ErrorText>{error}</ErrorText>
      {editing ? (
        <JobEditor
          job={editing === "new" ? null : editing}
          onCancel={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      ) : (
        <Panel
          title="Jobs"
          actions={
            <Button onClick={() => setEditing("new")}>
              <Plus size={14} /> New job
            </Button>
          }
        >
          {!jobs ? (
            <Empty>Loading…</Empty>
          ) : jobs.length === 0 ? (
            <Empty>No jobs yet. The careers page shows "No open positions currently" until you open one.</Empty>
          ) : (
            <ul className="divide-y divide-[#EFE6DC]">
              {jobs.map((j) => (
                <li key={j.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#1A1006]">
                      {j.title} <Badge tone={JOB_STATUS[j.status].tone}>{JOB_STATUS[j.status].label}</Badge>
                    </p>
                    <p className="text-xs text-[#3A2A18]/60">
                      {j.employmentType} · {j.location} · {j.applications} application(s) · updated {fmt(j.updatedAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => setEditing(j)}>Edit</Button>
                    {j.status !== "open" && (
                      <Button variant="secondary" onClick={() => act(() => adminRequest(`/jobs/${j.id}`, { method: "PATCH", body: { status: "open" } }))}>
                        Open vacancy
                      </Button>
                    )}
                    {j.status === "open" && (
                      <Button variant="secondary" onClick={() => act(() => adminRequest(`/jobs/${j.id}`, { method: "PATCH", body: { status: "closed" } }))}>
                        Close vacancy
                      </Button>
                    )}
                    <Button
                      variant="danger"
                      onClick={() => {
                        if (window.confirm(`Delete "${j.title}"? Its applications are kept.`))
                          act(() => adminRequest(`/jobs/${j.id}`, { method: "DELETE" }));
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      <Panel
        title="Applications"
        actions={
          <select value={jobFilter} onChange={(e) => setJobFilter(e.target.value)} className={`${inputClass} w-auto py-1.5`} aria-label="Filter by job">
            <option value="">All applications</option>
            {(jobs || []).map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>
        }
      >
        {!apps ? (
          <Empty>Loading…</Empty>
        ) : apps.applications.length === 0 ? (
          <Empty>No applications yet.</Empty>
        ) : (
          <ul className="divide-y divide-[#EFE6DC]">
            {apps.applications.map((a) => (
              <li key={a.id} className="px-5 py-4">
                <button type="button" onClick={() => setOpenApp(openApp === a.id ? null : a.id)} className="flex w-full flex-col gap-1 text-left" aria-expanded={openApp === a.id}>
                  <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#1A1006]">
                    {a.name} <Badge tone={APP_STATUS[a.status].tone}>{APP_STATUS[a.status].label}</Badge>
                  </span>
                  <span className="text-xs text-[#3A2A18]/60">
                    {a.jobTitle || "General application"} · {a.email} {a.phone ? `· ${a.phone}` : ""} · {a.reference} · {fmt(a.createdAt)}
                  </span>
                </button>
                {openApp === a.id && (
                  <div className="mt-3 flex flex-col gap-3">
                    <p className="whitespace-pre-wrap break-words rounded-lg bg-[#FCFAF8] p-3 text-sm text-[#3A2A18]">{a.message}</p>
                    <div className="flex flex-wrap gap-2">
                      {a.hasResume && (
                        <Button variant="secondary" onClick={() => downloadResume(a).catch((e) => setError(e.message))}>
                          <Download size={14} /> {a.resumeName || "Resume"}
                        </Button>
                      )}
                      {a.profileUrl && (
                        <a href={a.profileUrl} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1.5 rounded-lg border border-[#EFE6DC] px-3.5 py-2 text-sm font-semibold text-[#3A2A18] hover:text-[#FF6B35]">
                          Profile <ExternalLink size={13} />
                        </a>
                      )}
                      <a href={`mailto:${a.email}`} className="inline-flex items-center rounded-lg bg-[#FF6B35] px-3.5 py-2 text-sm font-semibold text-white">
                        Email candidate
                      </a>
                      {Object.keys(APP_STATUS)
                        .filter((s) => s !== a.status)
                        .map((s) => (
                          <Button key={s} variant="secondary" onClick={() => act(() => adminRequest(`/applications/${a.id}`, { method: "PATCH", body: { status: s } }))}>
                            Mark {APP_STATUS[s].label.toLowerCase()}
                          </Button>
                        ))}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
