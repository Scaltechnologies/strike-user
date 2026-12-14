import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Mail, MessageCircle, Send, CheckCircle2 } from "lucide-react";
import PageHeader from "../components/PageHeader";
import Footer from "../components/Footer";
import { Field, Honeypot, SubmitButton, FormError, EMAIL_RE, PHONE_RE } from "../components/forms";
import { useFormMeta } from "../hooks/useFormMeta";
import { CONTACT_EMAIL } from "../config/links";
import { submitContactEnquiry } from "../services/contactService";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

const EMPTY_FORM = { name: "", email: "", phone: "", subject: "", message: "" };

function validate(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = "Please enter your name.";
  if (!form.email.trim()) errors.email = "Please enter your email.";
  else if (!EMAIL_RE.test(form.email.trim())) errors.email = "That email doesn't look right.";
  if (form.phone.trim() && !PHONE_RE.test(form.phone.trim()))
    errors.phone = "That phone number doesn't look right.";
  if (!form.subject.trim()) errors.subject = "Please add a subject.";
  if (!form.message.trim()) errors.message = "Please add a message.";
  else if (form.message.trim().length < 10) errors.message = "Please add a bit more detail.";
  return errors;
}

export default function Contact() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("idle"); // idle | sending | sent
  const [serverError, setServerError] = useState(null);
  const [reference, setReference] = useState(null);
  const [honeypot, setHoneypot] = useState("");
  const formMeta = useFormMeta();
  useDocumentTitle("Contact");

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (status === "sending") return;
    const fieldErrors = validate(form);
    setErrors(fieldErrors);
    setServerError(null);
    if (Object.keys(fieldErrors).length > 0) return;

    setStatus("sending");
    try {
      const res = await submitContactEnquiry(form, { ...formMeta.meta(), website: honeypot });
      setReference(res.reference);
      setStatus("sent");
      setForm(EMPTY_FORM);
      formMeta.reset();
    } catch (err) {
      // Keep the form contents so the visitor can fix or retry.
      setErrors(err.fields || {});
      setServerError(err.message);
      setStatus("idle");
    }
  }

  return (
    <div className="w-full bg-[#FCFAF8]">
      <PageHeader />

      <section className="px-6 pt-10 pb-16 sm:pt-16 sm:pb-24">
        <div className="mx-auto grid max-w-5xl grid-cols-1 gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
          {/* Left: intro + info */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <span className="text-xs font-semibold uppercase tracking-[0.25em] text-[#FF6B35]">
              Get in touch
            </span>
            <h1 className="mt-4 text-4xl font-bold leading-[1.1] tracking-tight text-[#1A1006]">
              Contact STRIKE
            </h1>
            <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-[#3A2A18]/70">
              Questions about memberships, partnerships, or anything else?
              Send us a message and our team will get back to you.
            </p>

            <div className="mt-10 flex flex-col gap-4">
              <div className="flex items-start gap-3 rounded-2xl border border-[#EFE6DC] bg-white p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFF3E9]">
                  <Mail size={17} className="text-[#FF6B35]" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1A1006]">Email us</p>
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="break-all text-sm text-[#3A2A18]/70 transition-colors hover:text-[#FF6B35]"
                  >
                    {CONTACT_EMAIL}
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border border-[#EFE6DC] bg-white p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFF3E9]">
                  <MessageCircle size={17} className="text-[#FF6B35]" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#1A1006]">Need help with a membership or payment?</p>
                  <Link
                    to="/support"
                    className="text-sm text-[#3A2A18]/70 transition-colors hover:text-[#FF6B35]"
                  >
                    Start a support conversation
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right: form */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="rounded-[1.75rem] border border-[#EFE6DC] bg-white p-6 shadow-[0_20px_50px_rgba(26,16,6,0.06)] sm:p-8"
          >
            {status === "sent" ? (
              <div className="flex flex-col items-center py-6 text-center" role="status">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FFF3E9]">
                  <CheckCircle2 size={26} className="text-[#FF6B35]" />
                </div>
                <p className="mt-5 text-lg font-bold text-[#1A1006]">Message received</p>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#3A2A18]/70">
                  Thanks for getting in touch. Our team will reply to the email address you gave us.
                </p>
                {reference && (
                  <p className="mt-4 rounded-xl border border-[#EFE6DC] bg-[#FCFAF8] px-4 py-2 text-sm text-[#3A2A18]/80">
                    Your reference: <span className="font-semibold text-[#1A1006] select-all">{reference}</span>
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setStatus("idle");
                    setReference(null);
                  }}
                  className="mt-6 rounded-xl border border-[#EFE6DC] px-6 py-2.5 text-sm font-semibold text-[#3A2A18]/80 transition-colors hover:border-[#FF6B35]/50 hover:text-[#FF6B35]"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="relative flex flex-col gap-5" noValidate>
                <Honeypot value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <Field label="Name" name="name" value={form.name} onChange={handleChange} error={errors.name} maxLength={100} autoComplete="name" disabled={status === "sending"} />
                  <Field label="Email" name="email" type="email" value={form.email} onChange={handleChange} error={errors.email} maxLength={254} autoComplete="email" disabled={status === "sending"} />
                </div>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <Field label="Phone" name="phone" type="tel" value={form.phone} onChange={handleChange} error={errors.phone} optional maxLength={20} autoComplete="tel" disabled={status === "sending"} />
                  <Field label="Subject" name="subject" value={form.subject} onChange={handleChange} error={errors.subject} maxLength={150} disabled={status === "sending"} />
                </div>
                <Field label="Message" name="message" value={form.message} onChange={handleChange} error={errors.message} textarea maxLength={5000} disabled={status === "sending"} />

                {serverError && (
                  <FormError>
                    {serverError} You can also email us directly at{" "}
                    <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold underline">
                      {CONTACT_EMAIL}
                    </a>
                    .
                  </FormError>
                )}

                <SubmitButton busy={status === "sending"} className="mt-1">
                  <Send size={15} />
                  Send message
                </SubmitButton>
                <p className="-mt-1 text-center text-xs leading-relaxed text-[#3A2A18]/55">
                  Your message is sent securely to the STRIKE team. We use your details only to
                  respond to you, as described in our{" "}
                  <Link to="/privacy" className="underline underline-offset-2 hover:text-[#FF6B35]">
                    Privacy Policy
                  </Link>
                  .
                </p>
              </form>
            )}
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
