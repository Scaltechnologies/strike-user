// Runs after `vite build` (see the "build" script in package.json).
//
// The site is a single-page app, so every URL is served the same index.html.
// This writes a copy per public page with that page's title, description,
// canonical URL and share tags filled in, so search engines and link previews
// get the right metadata without running JavaScript. It also adds the
// structured data and writes sitemap.xml. All values come from src/config/seo.js.
//
// nginx serves /explore from dist/explore/index.html via `try_files $uri $uri/`.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { PAGES, STRUCTURED_DATA, canonicalUrl } from "../src/config/seo.js";

const dist = new URL("../dist/", import.meta.url);
const template = readFileSync(new URL("index.html", dist), "utf8");

const escapeHtml = (s) =>
  s.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Replaces the value of one attribute that follows `prefix`, e.g.
// `<meta name="description" content="` … `"`. Fails if the tag isn't there
// exactly once, so a template change can't silently drop metadata.
function setAttr(html, prefix, value) {
  const re = new RegExp(`(${escapeRegExp(prefix)})[^"]*(")`, "g");
  const matches = html.match(re)?.length ?? 0;
  if (matches !== 1) throw new Error(`index.html: expected one ${prefix}…", found ${matches}`);
  return html.replace(re, (_, start, end) => `${start}${escapeHtml(value)}${end}`);
}

function setTitle(html, title) {
  if (!/<title>[\s\S]*?<\/title>/.test(html)) throw new Error("index.html: no <title>");
  return html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`);
}

const jsonLd = `<script type="application/ld+json">${JSON.stringify(STRUCTURED_DATA).replaceAll("<", "\\u003c")}</script>`;

function renderPage(path, page) {
  const url = canonicalUrl(path);
  let html = setTitle(template, page.title);
  html = setAttr(html, '<meta name="description" content="', page.description);
  html = setAttr(html, '<meta name="robots" content="', "index, follow");
  html = setAttr(html, '<link rel="canonical" href="', url);
  html = setAttr(html, '<meta property="og:title" content="', page.title);
  html = setAttr(html, '<meta property="og:description" content="', page.description);
  html = setAttr(html, '<meta property="og:url" content="', url);
  html = setAttr(html, '<meta name="twitter:title" content="', page.title);
  html = setAttr(html, '<meta name="twitter:description" content="', page.description);
  return html.replace("</head>", `    ${jsonLd}\n  </head>`);
}

for (const [path, page] of Object.entries(PAGES)) {
  const file = path === "/" ? "index.html" : `${path.slice(1)}/index.html`;
  const target = new URL(file, dist);
  mkdirSync(new URL(".", target), { recursive: true });
  writeFileSync(target, renderPage(path, page));
}

const lastmod = new Date().toISOString().slice(0, 10);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.keys(PAGES)
  .map((path) => `  <url><loc>${canonicalUrl(path)}</loc><lastmod>${lastmod}</lastmod></url>`)
  .join("\n")}
</urlset>
`;
writeFileSync(new URL("sitemap.xml", dist), sitemap);

console.log(`seo: wrote ${Object.keys(PAGES).length} pages and sitemap.xml`);
