import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Newspaper, ArrowRight } from "lucide-react";
import PageHeader from "../components/PageHeader";
import Footer from "../components/Footer";
import { LoadState } from "../components/forms";
import { fetchArticles, formatDate } from "../services/contentService";
import { assetUrl } from "../services/api";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

// Articles are published by the STRIKE team from the admin panel (/admin).
// Until something is published, the empty state below is shown.

function ArticleCard({ article, index }) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.45, delay: Math.min(index, 5) * 0.05 }}
      className="group flex flex-col overflow-hidden rounded-2xl border border-[#EFE6DC] bg-white transition-shadow hover:shadow-[0_20px_40px_rgba(26,16,6,0.08)]"
    >
      <Link to={`/newsroom/${article.slug}`} className="flex h-full flex-col">
        <div className="aspect-[16/9] w-full overflow-hidden bg-[#FFF3E9]">
          {article.coverUrl ? (
            <img
              src={assetUrl(article.coverUrl)}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <Newspaper size={32} className="text-[#FF6B35]/50" />
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col p-6">
          <time dateTime={article.publishedAt} className="text-xs font-semibold uppercase tracking-wide text-[#FF6B35]">
            {formatDate(article.publishedAt)}
          </time>
          <h2 className="mt-2 text-lg font-bold leading-snug text-[#1A1006]">{article.title}</h2>
          <p className="mt-2 flex-1 text-sm leading-relaxed text-[#3A2A18]/65">{article.summary}</p>
          <span className="mt-4 flex items-center gap-1.5 text-sm font-semibold text-[#FF6B35]">
            Read more <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </Link>
    </motion.li>
  );
}

export default function Newsroom() {
  useDocumentTitle("Newsroom");
  const [articles, setArticles] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchArticles({ signal: controller.signal })
      .then(setArticles)
      .catch((err) => {
        if (!controller.signal.aborted) setError(`We couldn't load the newsroom. ${err.message}`);
      });
    return () => controller.abort();
  }, [attempt]);

  const load = () => {
    setError(null);
    setArticles(null);
    setAttempt((n) => n + 1);
  };

  return (
    <div className="w-full bg-[#FCFAF8]">
      <PageHeader />

      <section className="px-6 pt-10 pb-6 sm:pt-16">
        <div className="mx-auto max-w-3xl text-center">
          <span className="text-xs font-semibold uppercase tracking-[0.25em] text-[#FF6B35]">
            Newsroom
          </span>
          <h1 className="mt-4 text-4xl sm:text-5xl font-bold leading-[1.1] tracking-tight text-[#1A1006]">
            STRIKE Newsroom
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-[#3A2A18]/70">
            Stay updated with the latest from STRIKE.
          </p>
        </div>
      </section>

      <section className="px-6 py-14 sm:py-20">
        <LoadState loading={articles === null && !error} error={error} onRetry={load}>
        {articles && articles.length > 0 ? (
          <ul className="mx-auto grid max-w-5xl grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((article, i) => (
              <ArticleCard key={article.id} article={article} index={i} />
            ))}
          </ul>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5 }}
            className="mx-auto flex max-w-lg flex-col items-center rounded-[1.75rem] border border-[#EFE6DC] bg-white px-8 py-16 text-center"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FFF3E9]">
              <Newspaper size={24} className="text-[#FF6B35]" strokeWidth={1.8} />
            </div>
            <p className="mt-5 text-lg font-bold text-[#1A1006]">No announcements yet.</p>
            <p className="mt-2 text-sm text-[#3A2A18]/60">Check back soon.</p>
          </motion.div>
        )}
        </LoadState>
      </section>

      <Footer />
    </div>
  );
}
