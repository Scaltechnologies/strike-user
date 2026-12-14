// Shared form building blocks, styled to match the existing Contact form.

import { AlertCircle, Loader2 } from "lucide-react";

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_RE = /^[+]?[\d\s()-]{7,20}$/;

const inputClass = (error) =>
  `w-full rounded-xl border bg-[#FCFAF8] px-4 py-2.5 text-sm text-[#1A1006] outline-none transition-colors placeholder:text-[#3A2A18]/35 focus:ring-2 disabled:opacity-60 ${
    error
      ? "border-[#E4562A]/60 focus:border-[#E4562A] focus:ring-[#E4562A]/25"
      : "border-[#EFE6DC] focus:border-[#FF6B35]/50 focus:ring-[#FF6B35]/25"
  }`;

export function Field({
  label,
  name,
  value,
  onChange,
  error,
  type = "text",
  textarea,
  rows = 5,
  optional,
  hint,
  maxLength,
  disabled,
  autoComplete,
  children, // <option>s → renders a <select>
  placeholder,
}) {
  const describedBy = [error ? `${name}-error` : null, hint ? `${name}-hint` : null].filter(Boolean).join(" ") || undefined;
  const common = {
    id: name,
    name,
    value,
    onChange,
    disabled,
    maxLength,
    placeholder,
    autoComplete,
    "aria-invalid": error ? "true" : undefined,
    "aria-describedby": describedBy,
  };
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-sm font-semibold text-[#1A1006]">
        {label} {optional && <span className="font-normal text-[#3A2A18]/40">(optional)</span>}
      </label>
      {children ? (
        <select {...common} className={inputClass(error)}>
          {children}
        </select>
      ) : textarea ? (
        <textarea {...common} rows={rows} className={`${inputClass(error)} resize-y`} />
      ) : (
        <input {...common} type={type} className={inputClass(error)} />
      )}
      {hint && !error && (
        <p id={`${name}-hint`} className="mt-1.5 text-xs text-[#3A2A18]/50">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${name}-error`} className="mt-1.5 flex items-center gap-1 text-xs text-[#AC2D00]">
          <AlertCircle size={12} aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

// Hidden field that people never see or fill; bots often do.
export function Honeypot({ value, onChange }) {
  return (
    <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
      <label>
        Website
        <input type="text" name="website" tabIndex={-1} autoComplete="off" value={value} onChange={onChange} />
      </label>
    </div>
  );
}


export function SubmitButton({ busy, children, busyLabel = "Sending…", className = "", ...rest }) {
  return (
    <button
      type="submit"
      disabled={busy}
      aria-busy={busy || undefined}
      className={`flex items-center justify-center gap-2 rounded-xl bg-[#FF6B35] px-6 py-3 text-sm font-semibold text-white shadow-[0_15px_35px_rgba(255,107,53,0.3)] transition-transform hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100 ${className}`}
      {...rest}
    >
      {busy ? (
        <>
          <Loader2 size={15} className="animate-spin" aria-hidden="true" />
          {busyLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function FormError({ children }) {
  if (!children) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-xl bg-[#FDECEA] px-4 py-3 text-sm text-[#8A2E22]">
      <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

// Generic loading / error / empty block for fetched lists.
export function LoadState({ loading, error, onRetry, children }) {
  if (loading)
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#3A2A18]/60" role="status">
        <Loader2 size={18} className="animate-spin text-[#FF6B35]" aria-hidden="true" />
        Loading…
      </div>
    );
  if (error)
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-12 text-center" role="alert">
        <p className="text-sm text-[#8A2E22]">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-xl border border-[#EFE6DC] px-5 py-2 text-sm font-semibold text-[#3A2A18]/80 hover:border-[#FF6B35]/50 hover:text-[#FF6B35]"
          >
            Try again
          </button>
        )}
      </div>
    );
  return children;
}
