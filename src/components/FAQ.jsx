import { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Plus } from "lucide-react";
import { CONTACT_EMAIL } from "../config/links";

const BRAND = "#AC2D00";
const INK = "#2D2D2D";

const linkClass = "font-semibold text-[#AC2D00] underline underline-offset-2 hover:text-[#FF6B35]";

// Answers describe only features that exist today. App-specific answers
// (cards, history, renewal) should be re-checked whenever the app changes.
const FAQS = [
  {
    q: "What is STRIKE?",
    a: "STRIKE is a digital membership platform that connects you with participating local businesses — such as restaurants and meal providers, gyms, salons and study halls. You can discover, buy and use their digital memberships, prepaid plans and offers from one app.",
  },
  {
    q: "How does the STRIKE app work?",
    a: "Find a membership from a participating business, check its details (price, validity, benefits and any usage limits) and pay at checkout. Once payment is confirmed, the membership appears in your STRIKE account as a digital card. When you visit the business, they verify your card and confirm the redemption, and your remaining benefits update.",
  },
  {
    q: "How do I access my digital meal card?",
    a: "Open the STRIKE app and sign in. Memberships you've bought, including meal plans, are shown as digital cards in your account. At the business, show your card's QR code so they can verify and confirm your redemption.",
  },
  {
    q: "How can I view my transactions?",
    a: (
      <>
        Your purchases and redemptions are recorded against your STRIKE account and can be checked in the app. If
        money was debited but your membership wasn't issued, or a redemption looks wrong, open the{" "}
        <Link to="/support" className={linkClass}>Support Hub</Link> and choose “Payments &amp; refunds”.
      </>
    ),
  },
  {
    q: "How can I renew my membership?",
    a: "Renewal depends on the membership and the business offering it — the conditions are shown in the app before you buy. When a membership expires or its benefits are used up, you can buy it again in the app if the business still offers it.",
  },
  {
    q: "How can businesses join STRIKE?",
    a: (
      <>
        Businesses download the STRIKE business app from Google Play, sign up with their mobile number and are
        activated after a review by the STRIKE team. See <Link to="/partner" className={linkClass}>Partner with STRIKE</Link>{" "}
        for the steps.
      </>
    ),
  },
  {
    q: "How can I contact customer support?",
    a: (
      <>
        Start a conversation in the <Link to="/support" className={linkClass}>Support Hub</Link>. A member of the
        STRIKE team replies there, and you can continue the conversation at any time. You can also email{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} className={`${linkClass} break-all`}>{CONTACT_EMAIL}</a>.
      </>
    ),
  },
  {
    q: "How do I report an issue?",
    a: (
      <>
        Open the <Link to="/support" className={linkClass}>Support Hub</Link> and pick the topic that fits — for
        example a payment, a redemption, a business, or suspicious activity on your account. Include dates, the
        business name and amounts. Never share your password, OTP or card details with anyone, including us.
      </>
    ),
  },
];

function FAQItem({ item, isOpen, onClick }) {
  return (
    <div className="border-b border-[#EFE6DC] last:border-b-0">
      <button
        type="button"
        onClick={onClick}
        aria-expanded={isOpen}
        className="group flex w-full items-center justify-between gap-6 py-7 text-left transition-colors hover:bg-[#FFF8F3]/60 px-1 -mx-1 rounded-lg"
      >
        <span
          className="text-[17px] sm:text-[19px] font-semibold tracking-tight transition-colors"
          style={{ color: isOpen ? BRAND : INK }}
        >
          {item.q}
        </span>
        <motion.span
          animate={{ rotate: isOpen ? 45 : 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors"
          style={{ backgroundColor: isOpen ? BRAND : "#FDEDE6" }}
        >
          <Plus size={17} color={isOpen ? "white" : BRAND} />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <p className="pb-7 pr-4 text-[15.5px] leading-[1.75] text-[#6B6459] break-words sm:pr-12">
              {item.a}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section className="w-full bg-[#FCFAF8] py-24 px-6">
      <div className="mx-auto max-w-7xl">
        <div className="grid grid-cols-1 gap-x-16 gap-y-10 lg:grid-cols-[0.85fr_1.15fr]">
          {/* Left: heading + supporting copy, sticky on desktop */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="lg:sticky lg:top-28 lg:self-start"
          >
            <span
              className="text-xs font-semibold uppercase tracking-[0.25em]"
              style={{ color: BRAND }}
            >
              Support
            </span>
            <h2
              className="mt-4 text-4xl md:text-[2.75rem] font-bold leading-[1.1] tracking-tight"
              style={{ color: INK }}
            >
              Frequently asked{" "}
              <span style={{ color: BRAND }}>questions.</span>
            </h2>
            <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-[#6B6459]">
              Everything you need to know about discovering, joining, and
              managing your memberships with STRIKE.
            </p>
          </motion.div>

          {/* Right: accordion */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            viewport={{ once: true }}
            className="rounded-[24px] border border-[#EFE6DC] bg-white px-6 sm:px-9"
          >
            {FAQS.map((item, i) => (
              <FAQItem
                key={item.q}
                item={item}
                isOpen={openIndex === i}
                onClick={() => setOpenIndex(openIndex === i ? -1 : i)}
              />
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
