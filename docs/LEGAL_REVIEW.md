# Legal and business items awaiting approval

`npm run check:legal` passes, with 6 warnings. Every warning depends on a
business or legal decision that the development team cannot make. The
published Privacy Policy and Terms are owner-supplied text kept verbatim
(see the header comments in `src/content/legal/*.js`). **Their wording has
not been changed.** Each item below needs a decision. Once one is made, the
change to the text is small.

## A. Drafting notes still visible in the published text

| # | Document and location | Published text | Decision needed | Proposed resolution, once confirmed |
|---|---|---|---|---|
| A1 | Privacy Policy, §8 *Account Deletion* (last paragraph) | "The availability of an in-app deletion function and an external deletion-request page must be confirmed before the application is published." | Does the member app have an in-app "delete account" function? The external page exists: **/delete-account** on this website. | Replace the sentence with a factual one. If in-app deletion exists: "You can delete your account in the STRIKE app or by following the steps at /delete-account." If it doesn't: "You can request deletion of your account by following the steps at /delete-account." |
| A2 | Terms, *Welcome to STRIKE* (2nd paragraph) | "…operated by Strike Technologies Private Limited …, subject to confirmation of the exact registered legal name below." | Confirm the exact registered company name (as on the MCA certificate of incorporation). Also confirm the CIN and registered address if they should appear in §31. | Delete ", subject to confirmation of the exact registered legal name below" and correct the name if needed. |
| A3 | Terms, §20 *Third-Party Services* | "…The Privacy Policy should identify relevant providers and describe data sharing accurately." | List the third-party providers actually used, e.g. payment gateway, Firebase (Authentication / Cloud Messaging is used by the business app), hosting/cloud, maps/location and SMS/OTP. | Delete the sentence from the Terms. Name the confirmed providers in Privacy Policy §6.2–6.3. |
| A4 | Terms, §25 *Privacy* | "The Privacy Policy should be accessible from the Platform and kept consistent with actual app, backend, permission, payment and third-party SDK behaviour." | Confirm the Privacy Policy is linked inside both apps. It is linked from the website footer, /privacy. | Replace with: "The Privacy Policy is available on the STRIKE website at /privacy and within the STRIKE apps." |

## B. Structural gaps

| # | Item | Decision needed |
|---|---|---|
| B1 | **Terms have no Section 11.** Numbering jumps from 10 *Redemption* to 12 *Unauthorised Use and Fraud*. | Did the source document lose a section (for example on *Membership Transfer*, *Expiry* or *Vendor Confirmation*), or should sections 12–31 be renumbered? Content for a missing section must come from the business or legal team. It has not been invented. If you renumber instead, update `EXPECTED` in `scripts/check-legal.mjs` and every "Section N" cross-reference (the script verifies them). |
| B2 | **The Terms have no effective date.** `lastUpdated` is "22 October 2026"; `effectiveDate` is null. | Provide the approved effective date, i.e. the date the approved version is first published. Set it in `src/content/legal/termsAndConditions.js`. |

## C. New website data processing that the legal documents should cover

The website now collects data that it didn't collect before. The Privacy
Policy (scope §2) should be reviewed to confirm it covers the following, or be
extended:

1. **Contact-form enquiries**: name, email, optional phone, subject and message, stored in the website database and emailed to the support inbox.
2. **Support conversations**: name, email, topic and messages, stored in the website database. Notification emails go to the customer and the support inbox.
3. **Job applications**: name, email, optional phone and profile link, a message, and an optional resume (PDF/DOCX). The Privacy Policy should state a retention period for these. **Decision needed:** how long are applications and resumes kept? No automatic deletion is implemented yet.
4. **Browser storage**: the Support Hub stores each conversation's reference and access key in `localStorage`. The Cookie Policy (`src/pages/CookiePolicy.jsx`) has been updated to say so, because its previous wording ("does not store information in your browser's local or session storage") is no longer true. Please review the new paragraph.

## D. Product and marketing statements to confirm

| Item | Where | What to confirm |
|---|---|---|
| "App Store — Coming soon" badge | Home page, app download section | Is an iOS member app actually planned? If not, hide the badge by keeping `APP_STORE_URL = null` and removing the badge in `AppStoreLink.jsx`. |
| Statistics removed | Home page, stats section | 1000+ partners, 50+ cities and 100K+ memberships could not be verified and were replaced with non-numeric product facts. Restore numbers only with approved, sourced figures. |
| FAQ answers on cards, transactions and renewal | Home page FAQ | They describe the member app in general terms, based on the Terms. The member app's source was not available. Please have the product team confirm the wording. |
| Partner page feature list | /partner | Based on the business app's screens: cards, redeem/verify, coupons (with STRIKE approval), customer and redemption history, wallet, store settings, and pending-approval onboarding. Confirm it matches the current release. |
