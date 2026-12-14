// STRIKE website admin panel: support inbox, contact enquiries, careers and
// newsroom management. Lazy-loaded at /admin; every action is authorised by
// the API, so this UI holds no privileges of its own.

import { useCallback, useEffect, useState } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { Inbox, Mail, Briefcase, Newspaper, LogOut } from "lucide-react";
import StrikeLogo from "../../components/StrikeLogo";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { adminRequest, clearToken, getToken, login, setOnExpired } from "./adminApi";
import { Button, ErrorText, inputClass, Labeled } from "./ui";
import SupportInbox from "./SupportInbox";
import Enquiries from "./Enquiries";
import CareersAdmin from "./CareersAdmin";
import NewsroomAdmin from "./NewsroomAdmin";

function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);
}

function Login({ onLoggedIn, notice }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
      setPassword("");
      onLoggedIn();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FCFAF8] px-4">
      <form onSubmit={submit} className="flex w-full max-w-sm flex-col gap-4 rounded-2xl border border-[#EFE6DC] bg-white p-7 shadow-[0_20px_50px_rgba(26,16,6,0.06)]">
        <div className="flex items-center gap-2 text-lg font-bold text-[#1A1006]">
          <StrikeLogo className="h-5" /> STRIKE Admin
        </div>
        {notice && <p className="rounded-lg bg-[#FFF3E9] px-3 py-2 text-sm text-[#AC2D00]">{notice}</p>}
        <Labeled label="Email">
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} required />
        </Labeled>
        <Labeled label="Password">
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} required />
        </Labeled>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" busy={busy} className="py-2.5">
          Sign in
        </Button>
      </form>
    </div>
  );
}

const NAV = [
  { to: "/admin/support", label: "Support inbox", icon: Inbox, count: "unreadTickets" },
  { to: "/admin/enquiries", label: "Enquiries", icon: Mail, count: "newEnquiries" },
  { to: "/admin/careers", label: "Careers", icon: Briefcase, count: "newApplications" },
  { to: "/admin/newsroom", label: "Newsroom", icon: Newspaper },
];

export default function AdminApp() {
  useDocumentTitle("Admin");
  useNoIndex();
  const [signedIn, setSignedIn] = useState(() => Boolean(getToken()));
  const [notice, setNotice] = useState(null);
  const [me, setMe] = useState(null);
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    setOnExpired(() => {
      setSignedIn(false);
      setNotice("Your session has ended. Please sign in again.");
    });
    return () => setOnExpired(() => {});
  }, []);

  const refreshSummary = useCallback(() => {
    adminRequest("/summary").then(setSummary).catch(() => {});
  }, []);

  useEffect(() => {
    if (!signedIn) return undefined;
    adminRequest("/me").then(setMe).catch(() => {});
    refreshSummary();
    const t = setInterval(() => !document.hidden && refreshSummary(), 30000);
    return () => clearInterval(t);
  }, [signedIn, refreshSummary]);

  if (!signedIn)
    return (
      <Login
        notice={notice}
        onLoggedIn={() => {
          setNotice(null);
          setSignedIn(true);
        }}
      />
    );

  return (
    <div className="min-h-screen bg-[#FCFAF8]">
      <header className="sticky top-0 z-30 border-b border-[#EFE6DC] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2 font-bold text-[#1A1006]">
            <StrikeLogo className="h-5" /> STRIKE Admin
          </div>
          <div className="flex items-center gap-3 text-sm text-[#3A2A18]/60">
            {me && <span className="hidden sm:inline">{me.email}</span>}
            <Button
              variant="secondary"
              onClick={() => {
                clearToken();
                setMe(null);
                setSignedIn(false);
              }}
            >
              <LogOut size={14} /> Sign out
            </Button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6" aria-label="Admin sections">
          {NAV.map(({ to, label, icon: Icon, count }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors ${
                  isActive ? "border-[#FF6B35] text-[#FF6B35]" : "border-transparent text-[#3A2A18]/60 hover:text-[#1A1006]"
                }`
              }
            >
              <Icon size={15} /> {label}
              {count && summary?.[count] > 0 && (
                <span className="rounded-full bg-[#FF6B35] px-1.5 text-[11px] font-bold text-white">{summary[count]}</span>
              )}
            </NavLink>
          ))}
        </nav>
      </header>

      {me && !me.emailNotifications && (
        <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6">
          <p className="rounded-lg bg-[#FFF3E9] px-4 py-2.5 text-sm text-[#AC2D00]">
            Email is not configured on the server (SMTP). Submissions are saved here, but no notification or reply emails are being sent — customers will only see replies in the Support Hub.
          </p>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <Routes>
          <Route index element={<Navigate to="support" replace />} />
          <Route path="support" element={<SupportInbox onChange={refreshSummary} />} />
          <Route path="enquiries" element={<Enquiries onChange={refreshSummary} />} />
          <Route path="careers" element={<CareersAdmin onChange={refreshSummary} />} />
          <Route path="newsroom" element={<NewsroomAdmin />} />
          <Route path="*" element={<Navigate to="support" replace />} />
        </Routes>
      </main>
    </div>
  );
}
