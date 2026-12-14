import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Hammer, Cpu, GraduationCap, Puzzle, Users2, Briefcase, MapPin, Clock, ChevronDown, Send } from "lucide-react";
import PageHeader from "../components/PageHeader";
import Footer from "../components/Footer";
import JobApplicationModal from "../components/JobApplicationForm";
import { LoadState } from "../components/forms";
import { fetchJobs } from "../services/contentService";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

const REASONS = [
  {
    icon: Hammer,
    title: "Build real products",
    desc: "Ship features members actually use every day — not prototypes that sit on a shelf.",
  },
  {
    icon: Cpu,
    title: "Work with modern technology",
    desc: "A codebase and stack built with current tools, not legacy systems you have to fight.",
  },
  {
    icon: GraduationCap,
    title: "Learn and grow",
    desc: "Move fast, take ownership, and pick up new skills as the product grows.",
  },
  {
    icon: Puzzle,
    title: "Solve real-world problems",
    desc: "Memberships, payments, and everyday logistics — problems with real constraints and real users.",
  },
  {
    icon: Users2,
    title: "Collaborative environment",
    desc: "A small, direct team where your input shapes what gets built next.",
  },
];

function JobCard({ job, onApply }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="rounded-2xl border border-[#EFE6DC] bg-white p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-lg font-bold text-[#1A1006]">{job.title}</h3>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#3A2A18]/65">
            <span className="flex items-center gap-1.5"><Clock size={14} />{job.employmentType}</span>
            <span className="flex items-center gap-1.5"><MapPin size={14} />{job.location}</span>
            {job.experience && <span>Experience: {job.experience}</span>}
          </p>
        </div>
        <button
          type="button"
          onClick={onApply}
          className="shrink-0 rounded-xl bg-[#FF6B35] px-5 py-2.5 text-sm font-semibold text-white transition-transform hover:scale-[1.03]"
        >
          Apply now
        </button>
      </div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="mt-4 flex items-center gap-1 text-sm font-semibold text-[#FF6B35] hover:underline"
      >
        {open ? "Hide details" : "View details"}
        <ChevronDown size={15} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="mt-4 border-t border-[#EFE6DC] pt-4">
          <p className="whitespace-pre-line text-sm leading-relaxed text-[#3A2A18]/80">{job.description}</p>
          {job.skills.length > 0 && (
            <>
              <h4 className="mt-5 text-sm font-bold text-[#1A1006]">Required skills</h4>
              <ul className="mt-2 flex flex-wrap gap-2">
                {job.skills.map((skill) => (
                  <li key={skill} className="rounded-full bg-[#FFF3E9] px-3 py-1 text-xs font-medium text-[#AC2D00]">
                    {skill}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </li>
  );
}

export default function Careers() {
  useDocumentTitle("Careers");
  const [jobs, setJobs] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [applyingTo, setApplyingTo] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchJobs({ signal: controller.signal })
      .then(setJobs)
      .catch((err) => {
        if (!controller.signal.aborted) setError(`We couldn't load open positions. ${err.message}`);
      });
    return () => controller.abort();
  }, [attempt]);

  const load = () => {
    setError(null);
    setJobs(null);
    setAttempt((n) => n + 1);
  };

  return (
    <div className="w-full bg-[#FCFAF8]">
      <PageHeader />

      <section className="px-6 pt-10 pb-6 sm:pt-16">
        <div className="mx-auto max-w-3xl text-center">
          <span className="text-xs font-semibold uppercase tracking-[0.25em] text-[#FF6B35]">
            Careers
          </span>
          <h1 className="mt-4 text-4xl sm:text-5xl font-bold leading-[1.1] tracking-tight text-[#1A1006]">
            Build the future of memberships
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-[#3A2A18]/70">
            We're building the simplest way for people to discover, join, and
            manage the memberships they love. If that sounds like a problem
            worth working on, we'd love to hear from you.
          </p>
        </div>
      </section>

      <section className="px-6 py-14 sm:py-20">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-center text-2xl sm:text-3xl font-bold tracking-tight text-[#1A1006]">
            Why STRIKE?
          </h2>
          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {REASONS.map((r, i) => (
              <motion.div
                key={r.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.5, delay: i * 0.06 }}
                className="rounded-2xl border border-[#EFE6DC] bg-white p-6"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF3E9]">
                  <r.icon size={19} className="text-[#FF6B35]" strokeWidth={2} />
                </div>
                <h3 className="mt-4 text-base font-bold text-[#1A1006]">{r.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#3A2A18]/65">{r.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-6 pb-20 sm:pb-28">
        <div className="mx-auto max-w-4xl">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF3E9]">
              <Briefcase size={20} className="text-[#FF6B35]" />
            </div>
            <h2 className="mt-5 text-2xl sm:text-3xl font-bold tracking-tight text-[#1A1006]">Open Positions</h2>
          </div>

          <div className="mt-8">
            <LoadState loading={jobs === null && !error} error={error} onRetry={load}>
              {jobs && jobs.length > 0 ? (
                <ul className="flex flex-col gap-4">
                  {jobs.map((job) => (
                    <JobCard key={job.id} job={job} onApply={() => setApplyingTo({ job })} />
                  ))}
                </ul>
              ) : (
                <div className="mx-auto max-w-xl rounded-[1.75rem] border border-[#EFE6DC] bg-white p-8 text-center sm:p-10">
                  <p className="text-[15px] font-semibold text-[#3A2A18]">
                    No open positions currently. Stay connected with STRIKE for future opportunities.
                  </p>
                </div>
              )}
            </LoadState>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5 }}
            className="mx-auto mt-10 max-w-3xl rounded-[1.75rem] border border-[#EFE6DC] bg-white p-8 text-center sm:p-10"
          >
            <h3 className="text-xl font-bold tracking-tight text-[#1A1006]">Don't see the right role?</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#3A2A18]/65">
              Send us a general application and we'll keep your profile in mind for future opportunities.
            </p>
            <button
              type="button"
              onClick={() => setApplyingTo({ job: null })}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#FF6B35] px-6 py-3 text-sm font-semibold text-white shadow-[0_15px_35px_rgba(255,107,53,0.3)] transition-transform hover:scale-[1.03]"
            >
              <Send size={15} />
              Submit a general application
            </button>
          </motion.div>
        </div>
      </section>

      {applyingTo && <JobApplicationModal job={applyingTo.job} onClose={() => setApplyingTo(null)} />}

      <Footer />
    </div>
  );
}
