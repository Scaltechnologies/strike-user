// Central place for external links used across the site.
// Every component imports from here — update a URL once and it changes everywhere.

// STRIKE member app (customers).
export const USER_APP_PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.strike.userapp&hl=en_IN";

// STRIKE business app (partner businesses / vendors).
export const BUSINESS_APP_PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.strike.frontend&hl=en_IN";

// Apple App Store listing for the member app. Leave as null until a real
// listing exists — the site then shows an "App Store — coming soon" badge
// instead of a link. Paste the listing URL here to turn it into a button.
export const APP_STORE_URL = null;

export const LINKEDIN_URL = "https://www.linkedin.com/in/nagireddy-viswanadh-5a14a6110/";

export const CONTACT_EMAIL = "support.striketechnologies@gmail.com";
export const CONTACT_PHONE = "+918143604709"; // as published in Terms & Conditions §31
export const CONTACT_LINK = `tel:${CONTACT_PHONE}`;

// Attributes for every link that leaves the site.
export const EXTERNAL_LINK_PROPS = { target: "_blank", rel: "noopener noreferrer" };
