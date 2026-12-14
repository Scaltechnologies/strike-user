import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import PageHeader from "../components/PageHeader";
import Footer from "../components/Footer";
import { LoadState } from "../components/forms";
import { fetchArticle, formatDate } from "../services/contentService";
import { assetUrl } from "../services/api";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

// Article bodies are plain text: blank lines separate paragraphs. They are
// rendered as text nodes, so no HTML from the database ever reaches the page.
function Body({ text }) {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p, i) => (
      <p key={i} className="whitespace-pre-line text-[16px] leading-[1.8] text-[#3A2A18]/85">
        {p}
      </p>
    ));
}

export default function Article() {
  const { slug } = useParams();
  const [state, setState] = useState({ slug: null, article: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchArticle(slug, { signal: controller.signal })
      .then((article) => setState({ slug, article, error: null }))
      .catch((err) => {
        if (controller.signal.aborted) return;
        setState({
          slug,
          article: null,
          error: err.status === 404 ? "notfound" : `We couldn't load this article. ${err.message}`,
        });
      });
    return () => controller.abort();
  }, [slug, attempt]);

  const current = state.slug === slug ? state : { article: null, error: null };
  const { article, error } = current;
  useDocumentTitle(article ? article.title : "Newsroom");

  return (
    <div className="w-full bg-[#FCFAF8]">
      <PageHeader />
      <article className="px-6 pt-8 pb-20 sm:pt-12 sm:pb-28">
        <div className="mx-auto max-w-3xl">
          <Link to="/newsroom" className="flex w-fit items-center gap-1.5 text-sm font-medium text-[#3A2A18]/60 hover:text-[#FF6B35]">
            <ArrowLeft size={15} /> All news
          </Link>

          {error === "notfound" ? (
            <div className="py-16 text-center">
              <h1 className="text-2xl font-bold text-[#1A1006]">Article not found</h1>
              <p className="mt-2 text-sm text-[#3A2A18]/60">It may have been moved or unpublished.</p>
            </div>
          ) : (
            <LoadState
              loading={!article && !error}
              error={error}
              onRetry={() => {
                setState({ slug: null, article: null, error: null });
                setAttempt((n) => n + 1);
              }}
            >
              {article && (
                <>
                  <time dateTime={article.publishedAt} className="mt-8 block text-xs font-semibold uppercase tracking-wide text-[#FF6B35]">
                    {formatDate(article.publishedAt)}
                  </time>
                  <h1 className="mt-3 text-3xl sm:text-4xl font-bold leading-[1.15] tracking-tight text-[#1A1006]">
                    {article.title}
                  </h1>
                  <p className="mt-4 text-lg leading-relaxed text-[#3A2A18]/70">{article.summary}</p>
                  {article.coverUrl && (
                    <img
                      src={assetUrl(article.coverUrl)}
                      alt=""
                      className="mt-8 aspect-[16/9] w-full rounded-[1.5rem] object-cover"
                    />
                  )}
                  <div className="mt-8 flex flex-col gap-5">
                    <Body text={article.body} />
                  </div>
                </>
              )}
            </LoadState>
          )}
        </div>
      </article>
      <Footer />
    </div>
  );
}
