// Small shared UI pieces for the admin panel.

import { Loader2 } from "lucide-react";

export function Button({ variant = "primary", className = "", busy, children, ...rest }) {
  const styles = {
    primary: "bg-[#FF6B35] text-white hover:bg-[#F25A22]",
    secondary: "border border-[#EFE6DC] bg-white text-[#3A2A18] hover:border-[#FF6B35]/50 hover:text-[#FF6B35]",
    danger: "border border-[#F5C6BC] bg-white text-[#AC2D00] hover:bg-[#FDECEA]",
  }[variant];
  return (
    <button
      type="button"
      disabled={busy || rest.disabled}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
      {...rest}
    >
      {busy && <Loader2 size={14} className="animate-spin" />}
      {children}
    </button>
  );
}

export function Badge({ tone = "neutral", children }) {
  const tones = {
    neutral: "bg-[#F3ECE3] text-[#3A2A18]",
    orange: "bg-[#FFF3E9] text-[#AC2D00]",
    green: "bg-[#E8F5EC] text-[#1F6B3A]",
    grey: "bg-[#EEEEEE] text-[#555]",
  };
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${tones[tone]}`}>{children}</span>;
}

export function Panel({ title, actions, children, className = "" }) {
  return (
    <section className={`rounded-2xl border border-[#EFE6DC] bg-white ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE6DC] px-5 py-3.5">
          {title && <h2 className="text-base font-bold text-[#1A1006]">{title}</h2>}
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Empty({ children }) {
  return <p className="px-5 py-10 text-center text-sm text-[#3A2A18]/55">{children}</p>;
}

export function ErrorText({ children }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-lg bg-[#FDECEA] px-3 py-2 text-sm text-[#8A2E22]">
      {children}
    </p>
  );
}

export const inputClass =
  "w-full rounded-lg border border-[#EFE6DC] bg-[#FCFAF8] px-3 py-2 text-sm text-[#1A1006] outline-none focus:border-[#FF6B35]/50 focus:ring-2 focus:ring-[#FF6B35]/25";

export function Labeled({ label, children, hint, error }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-semibold text-[#1A1006]">{label}</span>
      {children}
      {hint && !error && <span className="text-xs text-[#3A2A18]/50">{hint}</span>}
      {error && <span className="text-xs text-[#AC2D00]">{error}</span>}
    </label>
  );
}
