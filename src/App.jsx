import { Routes, Route, useLocation } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
import Home from "./pages/Home";
import Explore from "./pages/Explore";
import SupportHub from "./pages/SupportHub";
import Contact from "./pages/Contact";
import Careers from "./pages/Careers";
import Newsroom from "./pages/Newsroom";
import Article from "./pages/Article";
import Partner from "./pages/Partner";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import TermsOfService from "./pages/TermsOfService";
import CookiePolicy from "./pages/CookiePolicy";
import Compliance from "./pages/Compliance";
import DeleteAccount from "./pages/DeleteAccount";
import NotFound from "./pages/NotFound";
import RouteMeta from "./components/RouteMeta";

// The admin panel is only for STRIKE staff — load it on demand so it adds
// nothing to the public site's bundle.
const AdminApp = lazy(() => import("./pages/admin/AdminApp"));

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    // Leave hash links (e.g. /privacy#account-deletion) to the page itself.
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/explore" element={<Explore />} />
        <Route path="/support" element={<SupportHub />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/careers" element={<Careers />} />
        <Route path="/newsroom" element={<Newsroom />} />
        <Route path="/newsroom/:slug" element={<Article />} />
        <Route path="/partner" element={<Partner />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/terms" element={<TermsOfService />} />
        <Route path="/cookies" element={<CookiePolicy />} />
        <Route path="/compliance" element={<Compliance />} />
        <Route path="/delete-account" element={<DeleteAccount />} />
        <Route
          path="/admin/*"
          element={
            <Suspense fallback={<div className="p-10 text-center text-sm text-[#3A2A18]/60">Loading…</div>}>
              <AdminApp />
            </Suspense>
          }
        />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <RouteMeta />
    </>
  );
}

export default App;
