// Application form used by /careers, both for a specific opening and for
// general applications. Submits multipart data to POST /api/applications.

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { X, Upload, CheckCircle2, Send } from "lucide-react";
import { Field, Honeypot, SubmitButton, FormError, EMAIL_RE, PHONE_RE } from "./forms";
import { useFormMeta } from "../hooks/useFormMeta";
import { submitApplication } from "../services/contentService";

const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const RESUME_ACCEPT = ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const EMPTY = { name: "", email: "", phone: "", profileUrl: "", message: "" };

export default function JobApplicationModal({ job, onClose }) {
  const [form, setForm] = useState(EMPTY);
  const [resume, setResume] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [reference, setReference] = useState(null);
  const [honeypot, setHoneypot] = useState("");
  const formMeta = useFormMeta();
  const dialogRef = useRef(null);
  const busyRef = useRef(false);
  const closeRef = useRef(onClose);
  useEffect(() => {
    busyRef.current = busy;
    closeRef.current = onClose;
  });

  // Modal behaviour: Escape closes, focus moves into the dialog, page doesn't scroll behind it.
  useEffect(() => {
    const prev = document.activeElement;
    dialogRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && !busyRef.current && closeRef.current();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, []);

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  };

  function pickResume(e) {
    const file = e.target.files?.[0] || null;
    setErrors((er) => ({ ...er, resume: undefined }));
    if (!file) return setResume(null);
    if (!/\.(pdf|docx)$/i.test(file.name)) {
      e.target.value = "";
      setResume(null);
      return setErrors((er) => ({ ...er, resume: "Please upload a PDF or Word (.docx) file." }));
    }
    if (file.size > MAX_RESUME_BYTES) {
      e.target.value = "";
      setResume(null);
      return setErrors((er) => ({ ...er, resume: "That file is larger than 5 MB." }));
    }
    setResume(file);
  }

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const errs = {};
    if (!form.name.trim()) errs.name = "Please enter your name.";
    if (!EMAIL_RE.test(form.email.trim())) errs.email = "Please enter a valid email.";
    if (form.phone.trim() && !PHONE_RE.test(form.phone.trim())) errs.phone = "That phone number doesn't look right.";
    if (form.profileUrl.trim() && !/^https?:\/\/\S+$/i.test(form.profileUrl.trim()))
      errs.profileUrl = "Please paste a full link starting with https://";
    if (form.message.trim().length < 20) errs.message = "Tell us a little more (at least 20 characters).";
    setErrors(errs);
    setServerError(null);
    if (Object.keys(errs).length) return;

    const data = new FormData();
    Object.entries(form).forEach(([k, v]) => data.append(k, v.trim()));
    if (job) data.append("jobId", String(job.id));
    const meta = formMeta.meta();
    data.append("formStartedAt", String(meta.formStartedAt));
    data.append("website", honeypot);
    if (resume) data.append("resume", resume, resume.name);

    setBusy(true);
    try {
      const res = await submitApplication(data, { idempotencyKey: meta.idempotencyKey });
      setReference(res.reference);
      formMeta.reset();
    } catch (err) {
      setErrors(err.fields || {});
      setServerError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const title = job ? `Apply: ${job.title}` : "General application";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#1A1006]/50 p-0 sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="apply-title"
        tabIndex={-1}
        className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-[1.75rem] bg-white p-6 outline-none shadow-2xl sm:rounded-[1.75rem] sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-[#3A2A18]/50 hover:bg-[#F3ECE3] hover:text-[#1A1006]"
        >
          <X size={18} />
        </button>

        {reference ? (
          <div className="flex flex-col items-center py-6 text-center" role="status">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FFF3E9]">
              <CheckCircle2 size={26} className="text-[#FF6B35]" />
            </div>
            <h2 id="apply-title" className="mt-5 text-lg font-bold text-[#1A1006]">Application received</h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#3A2A18]/70">
              Thank you for your interest in STRIKE. Our team reviews every application and will contact you by email if there's a fit.
            </p>
            <p className="mt-4 rounded-xl border border-[#EFE6DC] bg-[#FCFAF8] px-4 py-2 text-sm text-[#3A2A18]/80">
              Reference: <span className="font-semibold text-[#1A1006] select-all">{reference}</span>
            </p>
            <button type="button" onClick={onClose} className="mt-6 rounded-xl bg-[#FF6B35] px-6 py-2.5 text-sm font-semibold text-white">
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="relative flex flex-col gap-4">
            <Honeypot value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
            <div className="pr-8">
              <h2 id="apply-title" className="text-xl font-bold text-[#1A1006]">{title}</h2>
              {job && (
                <p className="mt-1 text-sm text-[#3A2A18]/60">
                  {job.employmentType} · {job.location}
                </p>
              )}
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Full name" name="name" value={form.name} onChange={change} error={errors.name} maxLength={100} autoComplete="name" disabled={busy} />
              <Field label="Email" name="email" type="email" value={form.email} onChange={change} error={errors.email} maxLength={254} autoComplete="email" disabled={busy} />
              <Field label="Phone" name="phone" type="tel" value={form.phone} onChange={change} error={errors.phone} optional maxLength={20} autoComplete="tel" disabled={busy} />
              <Field label="LinkedIn / portfolio" name="profileUrl" type="url" value={form.profileUrl} onChange={change} error={errors.profileUrl} optional maxLength={300} disabled={busy} placeholder="https://" />
            </div>
            <Field
              label={job ? "Why are you a good fit?" : "What kind of role are you interested in?"}
              name="message"
              value={form.message}
              onChange={change}
              error={errors.message}
              textarea
              rows={5}
              maxLength={5000}
              disabled={busy}
            />

            <div>
              <p className="mb-1.5 block text-sm font-semibold text-[#1A1006]">
                Resume <span className="font-normal text-[#3A2A18]/40">(optional · PDF or .docx, max 5 MB)</span>
              </p>
              <label
                htmlFor="resume"
                className={`flex cursor-pointer items-center gap-3 rounded-xl border border-dashed px-4 py-3 text-sm transition-colors hover:border-[#FF6B35]/50 ${
                  errors.resume ? "border-[#E4562A]/60" : "border-[#EFE6DC]"
                }`}
              >
                <Upload size={16} className="shrink-0 text-[#FF6B35]" />
                <span className="min-w-0 truncate text-[#3A2A18]/75">{resume ? resume.name : "Choose a file"}</span>
              </label>
              <input id="resume" type="file" accept={RESUME_ACCEPT} onChange={pickResume} disabled={busy} className="sr-only" />
              {errors.resume && <p className="mt-1.5 text-xs text-[#AC2D00]">{errors.resume}</p>}
            </div>

            <FormError>{serverError}</FormError>
            <SubmitButton busy={busy} busyLabel="Submitting…">
              <Send size={15} /> Submit application
            </SubmitButton>
            <p className="text-center text-xs leading-relaxed text-[#3A2A18]/55">
              Your details are used only to assess your application, as described in our{" "}
              <Link to="/privacy" className="underline underline-offset-2 hover:text-[#FF6B35]">
                Privacy Policy
              </Link>
              .
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
