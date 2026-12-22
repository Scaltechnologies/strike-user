import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { pageMeta } from "../config/seo";

function setMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function setCanonical(href) {
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

// Keeps <title>, description, canonical and share tags in step with the route
// during in-app navigation. The first load already has them: the build writes
// a pre-filled HTML file per page (scripts/seo-build.mjs).
//
// Render it after <Routes>: effects run in tree order, so this overrides the
// titles pages set with useDocumentTitle wherever src/config/seo.js has one.
export default function RouteMeta() {
  const { pathname } = useLocation();

  useEffect(() => {
    const meta = pageMeta(pathname);
    setMeta("name", "robots", meta.robots);
    if (meta.url) {
      setCanonical(meta.url);
      setMeta("property", "og:url", meta.url);
    }
    if (meta.title) {
      document.title = meta.title;
      setMeta("property", "og:title", meta.title);
      setMeta("name", "twitter:title", meta.title);
    }
    if (meta.description) {
      setMeta("name", "description", meta.description);
      setMeta("property", "og:description", meta.description);
      setMeta("name", "twitter:description", meta.description);
    }
  }, [pathname]);

  return null;
}
