import { useCallback, useEffect, useState } from "react";
import { Plus, ExternalLink } from "lucide-react";
import { adminRequest, fmt } from "./adminApi";
import { assetUrl } from "../../services/api";
import { Badge, Button, Empty, ErrorText, Labeled, Panel, inputClass } from "./ui";

const MAX_COVER = 3 * 1024 * 1024;

// <input type="datetime-local"> wants local time without a zone.
function toLocalInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function ArticleEditor({ article, onSaved, onCancel }) {
  const [form, setForm] = useState({
    title: article?.title || "",
    summary: article?.summary || "",
    body: article?.body || "",
    publishedAt: toLocalInput(article?.publishedAt),
  });
  const [cover, setCover] = useState(null);
  const [removeCover, setRemoveCover] = useState(false);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [fields, setFields] = useState({});
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  function pickCover(e) {
    const file = e.target.files?.[0];
    setFields((f) => ({ ...f, cover: undefined }));
    if (!file) return setCover(null);
    if (!/\.(jpe?g|png|webp)$/i.test(file.name) || file.size > MAX_COVER) {
      e.target.value = "";
      setCover(null);
      return setFields((f) => ({ ...f, cover: "Use a JPG, PNG or WebP image up to 3 MB." }));
    }
    setCover(file);
    setRemoveCover(false);
  }

  async function save(status) {
    setBusy(status);
    setError(null);
    setFields({});
    const data = new FormData();
    data.append("title", form.title);
    data.append("summary", form.summary);
    data.append("body", form.body);
    data.append("status", status);
    data.append("publishedAt", form.publishedAt ? new Date(form.publishedAt).toISOString() : "");
    if (cover) data.append("cover", cover, cover.name);
    if (removeCover) data.append("removeCover", "true");
    try {
      if (article) await adminRequest(`/articles/${article.id}`, { method: "PATCH", form: data });
      else await adminRequest("/articles", { method: "POST", form: data });
      onSaved();
    } catch (err) {
      setError(err.message);
      setFields(err.fields || {});
    } finally {
      setBusy(null);
    }
  }

  return (
    <Panel title={article ? `Edit: ${article.title}` : "New article"}>
      <form onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-4 p-5">
        <Labeled label="Title" error={fields.title}>
          <input value={form.title} onChange={set("title")} maxLength={160} className={inputClass} />
        </Labeled>
        <Labeled label="Short description" error={fields.summary} hint="Shown on the newsroom card (max 400 characters).">
          <textarea rows={2} value={form.summary} onChange={set("summary")} maxLength={400} className={`${inputClass} resize-y`} />
        </Labeled>
        <Labeled label="Article text" error={fields.body} hint="Plain text. Leave a blank line between paragraphs.">
          <textarea rows={12} value={form.body} onChange={set("body")} maxLength={50000} className={`${inputClass} resize-y`} />
        </Labeled>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Labeled label="Publication date" error={fields.publishedAt} hint="Leave empty to use the moment you publish. A future date schedules it.">
            <input type="datetime-local" value={form.publishedAt} onChange={set("publishedAt")} className={inputClass} />
          </Labeled>
          <div className="flex flex-col gap-1 text-sm">
            <span className="font-semibold text-[#1A1006]">Cover image</span>
            {article?.coverUrl && !removeCover && !cover && (
              <img src={assetUrl(article.coverUrl)} alt="" className="h-24 w-40 rounded-lg object-cover" />
            )}
            <input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={pickCover} className="text-xs" />
            {article?.coverUrl && !cover && (
              <label className="flex items-center gap-2 text-xs text-[#3A2A18]/65">
                <input type="checkbox" checked={removeCover} onChange={(e) => setRemoveCover(e.target.checked)} /> Remove current cover
              </label>
            )}
            <span className={`text-xs ${fields.cover ? "text-[#AC2D00]" : "text-[#3A2A18]/50"}`}>
              {fields.cover || "JPG, PNG or WebP, up to 3 MB. 16:9 works best."}
            </span>
          </div>
        </div>
        <ErrorText>{error}</ErrorText>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => save("published")} busy={busy === "published"} disabled={Boolean(busy)}>
            {article?.status === "published" ? "Save & keep published" : "Publish"}
          </Button>
          <Button variant="secondary" onClick={() => save("draft")} busy={busy === "draft"} disabled={Boolean(busy)}>
            {article?.status === "published" ? "Unpublish & save as draft" : "Save as draft"}
          </Button>
          <Button variant="secondary" onClick={onCancel} disabled={Boolean(busy)}>
            Cancel
          </Button>
        </div>
      </form>
    </Panel>
  );
}

export default function NewsroomAdmin() {
  const [articles, setArticles] = useState(null);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(null);

  const load = useCallback(() => {
    adminRequest("/articles")
      .then((d) => setArticles(d.articles))
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function act(fn) {
    setError(null);
    try {
      await fn();
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const statusOf = (a) =>
    a.status === "draft"
      ? { label: "Draft", tone: "grey" }
      : new Date(a.publishedAt) > new Date()
        ? { label: "Scheduled", tone: "orange" }
        : { label: "Published", tone: "green" };

  if (editing)
    return (
      <ArticleEditor
        article={editing === "new" ? null : editing}
        onCancel={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          load();
        }}
      />
    );

  return (
    <Panel
      title="Newsroom articles"
      actions={
        <Button onClick={() => setEditing("new")}>
          <Plus size={14} /> New article
        </Button>
      }
    >
      {error && <div className="p-4"><ErrorText>{error}</ErrorText></div>}
      {!articles ? (
        <Empty>Loading…</Empty>
      ) : articles.length === 0 ? (
        <Empty>No articles yet. The newsroom shows "No announcements yet" until you publish one.</Empty>
      ) : (
        <ul className="divide-y divide-[#EFE6DC]">
          {articles.map((a) => {
            const st = statusOf(a);
            return (
              <li key={a.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  {a.coverUrl ? (
                    <img src={assetUrl(a.coverUrl)} alt="" className="h-12 w-20 shrink-0 rounded-md object-cover" />
                  ) : (
                    <div className="h-12 w-20 shrink-0 rounded-md bg-[#FFF3E9]" />
                  )}
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#1A1006]">
                      <span className="truncate">{a.title}</span> <Badge tone={st.tone}>{st.label}</Badge>
                    </p>
                    <p className="text-xs text-[#3A2A18]/60">
                      {a.publishedAt ? `Publication date ${fmt(a.publishedAt)}` : "Not published"} · updated {fmt(a.updatedAt)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {st.label === "Published" && (
                    <a href={`/newsroom/${a.slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-[#EFE6DC] px-3.5 py-2 text-sm font-semibold text-[#3A2A18] hover:text-[#FF6B35]">
                      View <ExternalLink size={13} />
                    </a>
                  )}
                  <Button variant="secondary" onClick={() => setEditing(a)}>Edit</Button>
                  {a.status === "draft" ? (
                    <Button variant="secondary" onClick={() => act(() => adminRequest(`/articles/${a.id}`, { method: "PATCH", form: toForm({ status: "published" }) }))}>
                      Publish
                    </Button>
                  ) : (
                    <Button variant="secondary" onClick={() => act(() => adminRequest(`/articles/${a.id}`, { method: "PATCH", form: toForm({ status: "draft" }) }))}>
                      Unpublish
                    </Button>
                  )}
                  <Button
                    variant="danger"
                    onClick={() => {
                      if (window.confirm(`Delete "${a.title}" permanently? This can't be undone.`))
                        act(() => adminRequest(`/articles/${a.id}`, { method: "DELETE" }));
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function toForm(obj) {
  const f = new FormData();
  Object.entries(obj).forEach(([k, v]) => f.append(k, v));
  return f;
}
