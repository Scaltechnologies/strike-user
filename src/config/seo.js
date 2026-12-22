// Search and social metadata for every public page.
// Used in the browser (components/RouteMeta.jsx) and at build time
// (scripts/seo-build.mjs, which writes one HTML file per page plus sitemap.xml),
// so keep this file plain data with no browser APIs.
//
// Titles: aim for 60 characters or fewer. Descriptions: 160 or fewer.

import { CONTACT_EMAIL, CONTACT_PHONE, USER_APP_PLAY_STORE_URL } from "./links.js";

export const SITE_URL = "https://www.strikeapp.in";
export const SITE_NAME = "STRIKE";
// Other names people search for. Google uses these to recognise the brand and
// to pick the site name it shows in results.
export const SITE_ALTERNATE_NAMES = ["Strike App", "StrikeApp", "STRIKE Memberships"];
export const SHARE_IMAGE = {
  url: `${SITE_URL}/assets/strike-logo.png`,
  width: 1254,
  height: 1254,
  alt: "STRIKE logo",
};

// Path → page metadata. Only these pages go into sitemap.xml.
export const PAGES = {
  "/": {
    title: "STRIKE: Meal Cards, Mess Plans & Memberships in Hyderabad",
    description:
      "Buy digital meal cards, monthly mess plans and memberships for restaurants, gyms, salons and study halls in Hyderabad. Scan to redeem with the STRIKE app.",
  },
  "/explore": {
    title: "Meal Plans, Gym, Salon & Study Hall Memberships | STRIKE",
    description:
      "Explore memberships on STRIKE: restaurant meal cards, mess plans, gym and salon memberships, study halls and more from local businesses, all in one app.",
  },
  "/partner": {
    title: "Digital Memberships for Restaurants, Mess & Gyms | STRIKE",
    description:
      "Offer prepaid meal cards, mess plans and memberships to customers in Hyderabad. Sell, track and redeem them with a quick scan in the STRIKE business app.",
  },
  "/support": {
    title: "Support Hub: Help with Your STRIKE Membership",
    description:
      "Get help with the STRIKE app, meal cards, memberships, payments and redemptions. Find answers or start a conversation with the STRIKE support team.",
  },
  "/contact": {
    title: "Contact STRIKE: Support, Partnerships & Enquiries",
    description:
      "Contact STRIKE about memberships, listing your business or anything else. Email support.striketechnologies@gmail.com or call +91 81436 04709.",
  },
  "/careers": {
    title: "Careers at STRIKE: Jobs at a Membership Startup",
    description:
      "Join STRIKE and help build the simplest way to discover, join and manage memberships at local businesses across India. See open roles and apply.",
  },
  "/newsroom": {
    title: "STRIKE Newsroom: News and Updates",
    description: "The latest news, launches and updates from STRIKE, the digital membership app for local businesses.",
  },
  "/privacy": {
    title: "Privacy Policy | STRIKE",
    description: "How STRIKE collects, uses and protects your personal data when you use the STRIKE apps and website.",
  },
  "/terms": {
    title: "Terms & Conditions | STRIKE",
    description: "The terms that apply when you use STRIKE to buy, manage and redeem memberships from participating businesses.",
  },
  "/cookies": {
    title: "Cookie Policy | STRIKE",
    description: "How the STRIKE website uses cookies and similar technologies, and the choices you have.",
  },
  "/compliance": {
    title: "Compliance | STRIKE",
    description: "STRIKE's approach to legal and regulatory compliance, payments and data protection.",
  },
  "/delete-account": {
    title: "Delete Your STRIKE Account",
    description: "How to delete your STRIKE account and what happens to your data when you do.",
  },
};

function normalisePath(pathname) {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

export function canonicalUrl(pathname) {
  const path = normalisePath(pathname);
  return path === "/" ? `${SITE_URL}/` : `${SITE_URL}${path}`;
}

// Metadata for a URL path. `title` and `description` are left out for pages
// that set their own (newsroom articles); `robots` keeps unknown URLs, the
// 404 page and the admin panel out of search results.
export function pageMeta(pathname) {
  const path = normalisePath(pathname);
  const page = PAGES[path];
  if (page) return { ...page, url: canonicalUrl(path), robots: "index, follow" };
  if (path.startsWith("/newsroom/")) return { url: canonicalUrl(path), robots: "index, follow" };
  return { robots: "noindex, follow" };
}

// Structured data describing STRIKE (schema.org JSON-LD), the same on every page.
// The address is the registered office from the Terms & Conditions (§31).
export const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      alternateName: SITE_ALTERNATE_NAMES,
      legalName: "Strike Technologies Private Limited",
      url: `${SITE_URL}/`,
      logo: SHARE_IMAGE.url,
      email: CONTACT_EMAIL,
      telephone: CONTACT_PHONE,
      address: {
        "@type": "PostalAddress",
        streetAddress: "Flat No. 305, Tirumala Enclave Apartment",
        addressLocality: "Chirala",
        addressRegion: "Andhra Pradesh",
        postalCode: "523155",
        addressCountry: "IN",
      },
      areaServed: [
        { "@type": "City", name: "Hyderabad" },
        { "@type": "Country", name: "India" },
      ],
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: CONTACT_EMAIL,
        telephone: CONTACT_PHONE,
        areaServed: "IN",
        availableLanguage: ["en"],
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: SITE_NAME,
      alternateName: SITE_ALTERNATE_NAMES,
      inLanguage: "en-IN",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "MobileApplication",
      "@id": `${SITE_URL}/#app`,
      name: SITE_NAME,
      description:
        "Discover, buy and redeem digital meal cards, mess plans and memberships from local restaurants, gyms, salons and study halls.",
      operatingSystem: "Android",
      applicationCategory: "LifestyleApplication",
      url: USER_APP_PLAY_STORE_URL,
      offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
  ],
};
