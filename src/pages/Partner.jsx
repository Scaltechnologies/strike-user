import { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ExternalLink,
  LayoutGrid,
  ScanLine,
  History,
  Wallet,
  Tag,
  Store,
  Download,
  UserPlus,
  ShieldCheck,
  Rocket,
  Mail,
  MessageCircle,
  Plus,
} from "lucide-react";
import PageHeader from "../components/PageHeader";
import Footer from "../components/Footer";
import { BUSINESS_APP_PLAY_STORE_URL, CONTACT_EMAIL, EXTERNAL_LINK_PROPS } from "../config/links";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

// Content reflects what the STRIKE business app (Google Play:
// com.strike.frontend) actually does. Update it when the app changes.

const BENEFITS = [
  {
    icon: LayoutGrid,
    title: "Create membership cards",
    desc: "Set up digital membership cards and prepaid plans for your customers from your phone.",
  },
  {
    icon: ScanLine,
    title: "Verify and redeem in seconds",
    desc: "Scan a member's QR code or enter their code, check the result, and confirm the redemption yourself.",
  },
  {
    icon: History,
    title: "Track usage and customers",
    desc: "See redemption history and customer activity so you always know what has been used.",
  },
  {
    icon: Tag,
    title: "Run offers",
    desc: "Create coupons for your store. New coupons are reviewed by STRIKE before they go live.",
  },
  {
    icon: Wallet,
    title: "Wallet and payouts",
    desc: "Follow your earnings and payout requests in the in-app wallet.",
  },
  {
    icon: Store,
    title: "Manage your store profile",
    desc: "Keep your store details, settings and subscriptions up to date in one place.",
  },
];

const STEPS = [
  {
    icon: Download,
    title: "Download the STRIKE business app",
    desc: "Get the app from Google Play on the phone you use at your counter.",
  },
  {
    icon: UserPlus,
    title: "Sign up with your mobile number",
    desc: "Create your business account and verify your number with a one-time code.",
  },
  {
    icon: ShieldCheck,
    title: "STRIKE reviews your account",
    desc: "Our team checks your details and activates your account. The app shows its status while it's under review.",
  },
  {
    icon: Rocket,
    title: "Set up and start serving members",
    desc: "Add your store details, create membership cards, and start verifying member redemptions.",
  },
];

const FAQS = [
  {
    q: "Is STRIKE for Business a website or an app?",
    a: "It's a mobile app. Businesses manage everything — membership cards, redemptions, offers and the wallet — from the STRIKE business app on Android.",
  },
  {
    q: "Is it available on iPhone?",
    a: "The business app is currently available on Google Play for Android devices.",
  },
  {
    q: "How long does account approval take?",
    a: "After you sign up, your account stays under review until the STRIKE team activates it. If it's taking longer than you expect, contact us and we'll check on it.",
  },
  {
    q: "How do members redeem their membership at my store?",
    a: "The member shows their STRIKE QR code (or code). You verify it in the business app, check the result, and confirm the redemption — it is never confirmed automatically.",
  },
  {
    q: "Who can I contact about partnering with STRIKE?",
    a: `Start a conversation in the Support Hub and choose "Business / partner", or email ${CONTACT_EMAIL}.`,
  },
];

function PlayButton({ variant = "primary" }) {
  const styles =
    variant === "primary"
      ? "bg-[#FF6B35] text-white shadow-[0_15px_35px_rgba(255,107,53,0.3)]"
      : "bg-white text-[#1A1006] shadow-[0_15px_35px_rgba(0,0,0,0.25)]";
  return (
    <a
      href={BUSINESS_APP_PLAY_STORE_URL}
      {...EXTERNAL_LINK_PROPS}
      className={`inline-flex items-center gap-2 rounded-xl px-7 py-3.5 text-base font-semibold transition-transform hover:scale-[1.03] ${styles}`}
    >
      Get the business app on Google Play
      <ExternalLink size={16} aria-hidden="true" />
    </a>
  );
}

function FaqItem({ item, open, onToggle, id }) {
  return (
    <div className="border-b border-[#EFE6DC] last:border-b-0">
      <h3>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          className="flex w-full items-center justify-between gap-6 py-5 text-left"
        >
          <span className={`text-[16px] font-semibold ${open ? "text-[#AC2D00]" : "text-[#1A1006]"}`}>{item.q}</span>
          <motion.span
            animate={{ rotate: open ? 45 : 0 }}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${open ? "bg-[#AC2D00]" : "bg-[#FDEDE6]"}`}
          >
            <Plus size={15} color={open ? "white" : "#AC2D00"} />
          </motion.span>
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={`${id}-panel`}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <p className="pb-5 pr-4 text-[15px] leading-relaxed text-[#3A2A18]/70 sm:pr-12">{item.a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Partner() {
  useDocumentTitle("Partner with STRIKE");
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div className="w-full bg-[#FCFAF8]">
      <PageHeader />

      {/* Introduction */}
      <section className="px-6 pt-10 pb-6 sm:pt-16">
        <div className="mx-auto max-w-3xl text-center">
          <span className="text-xs font-semibold uppercase tracking-[0.25em] text-[#FF6B35]">STRIKE for Business</span>
          <h1 className="mt-4 text-4xl sm:text-5xl font-bold leading-[1.1] tracking-tight text-[#1A1006]">
            Grow your business with STRIKE
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-[#3A2A18]/70">
            STRIKE helps local businesses — restaurants, mess and meal providers, gyms, salons, study halls
            and more — offer digital memberships and prepaid plans, and redeem them at the counter with a
            quick scan. Everything is managed from the STRIKE business app.
          </p>
          <div className="mt-8 flex justify-center">
            <PlayButton />
          </div>
          <p className="mt-3 text-xs text-[#3A2A18]/50">Available for Android on Google Play.</p>
        </div>
      </section>

      {/* Benefits */}
      <section className="px-6 py-14 sm:py-20" aria-labelledby="benefits-heading">
        <div className="mx-auto max-w-5xl">
          <h2 id="benefits-heading" className="text-center text-2xl sm:text-3xl font-bold tracking-tight text-[#1A1006]">
            Why businesses join STRIKE
          </h2>
          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {BENEFITS.map((h, i) => (
              <motion.div
                key={h.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.5, delay: i * 0.05 }}
                className="flex items-start gap-4 rounded-2xl border border-[#EFE6DC] bg-white p-6"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FFF3E9]">
                  <h.icon size={19} className="text-[#FF6B35]" strokeWidth={2} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#1A1006]">{h.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#3A2A18]/65">{h.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works / onboarding */}
      <section className="bg-white px-6 py-14 sm:py-20" aria-labelledby="steps-heading">
        <div className="mx-auto max-w-5xl">
          <h2 id="steps-heading" className="text-center text-2xl sm:text-3xl font-bold tracking-tight text-[#1A1006]">
            How to get started
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-[15px] text-[#3A2A18]/65">
            Joining STRIKE takes four steps.
          </p>
          <ol className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <motion.li
                key={s.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.5, delay: i * 0.06 }}
                className="relative rounded-2xl border border-[#EFE6DC] bg-[#FCFAF8] p-6"
              >
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#FF6B35]">Step {i + 1}</span>
                <div className="mt-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF3E9]">
                  <s.icon size={19} className="text-[#FF6B35]" strokeWidth={2} />
                </div>
                <h3 className="mt-4 text-base font-bold text-[#1A1006]">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#3A2A18]/65">{s.desc}</p>
              </motion.li>
            ))}
          </ol>
        </div>
      </section>

      {/* FAQs */}
      <section className="px-6 py-14 sm:py-20" aria-labelledby="partner-faq-heading">
        <div className="mx-auto max-w-3xl">
          <h2 id="partner-faq-heading" className="text-center text-2xl sm:text-3xl font-bold tracking-tight text-[#1A1006]">
            Questions from businesses
          </h2>
          <div className="mt-8 rounded-[1.75rem] border border-[#EFE6DC] bg-white px-6 sm:px-8">
            {FAQS.map((item, i) => (
              <FaqItem
                key={item.q}
                id={`partner-faq-${i}`}
                item={item}
                open={openFaq === i}
                onToggle={() => setOpenFaq(openFaq === i ? -1 : i)}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Partner support */}
      <section className="px-6 pb-14 sm:pb-20" aria-labelledby="partner-support-heading">
        <div className="mx-auto grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
          <h2 id="partner-support-heading" className="sr-only">Partner support</h2>
          <Link
            to="/support"
            className="flex items-start gap-3 rounded-2xl border border-[#EFE6DC] bg-white p-5 transition-colors hover:border-[#FF6B35]/40"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFF3E9]">
              <MessageCircle size={17} className="text-[#FF6B35]" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#1A1006]">Message our team</p>
              <p className="text-sm text-[#3A2A18]/65">Open a conversation in the Support Hub.</p>
            </div>
          </Link>
          <a
            href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Partnering with STRIKE")}`}
            className="flex items-start gap-3 rounded-2xl border border-[#EFE6DC] bg-white p-5 transition-colors hover:border-[#FF6B35]/40"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFF3E9]">
              <Mail size={17} className="text-[#FF6B35]" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#1A1006]">Email us</p>
              <p className="break-all text-sm text-[#3A2A18]/65">{CONTACT_EMAIL}</p>
            </div>
          </a>
        </div>
      </section>

      {/* Final CTA */}
      <section className="relative overflow-hidden px-6 py-20 sm:py-24">
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: "linear-gradient(135deg, #4A0D05 0%, #B3220D 55%, #FF5A2C 100%)" }}
        />
        <div className="relative mx-auto max-w-2xl text-center">
          <h2 className="text-3xl sm:text-4xl font-bold text-white">Ready to bring your business to STRIKE?</h2>
          <p className="mt-4 text-white/85">Download the STRIKE business app and create your business account.</p>
          <div className="mt-8 flex justify-center">
            <PlayButton variant="light" />
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
