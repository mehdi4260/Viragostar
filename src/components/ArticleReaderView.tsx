import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  Download,
  Link2,
  Loader2,
  MessageSquare,
  Send,
} from "lucide-react";
import type { Article, ArticleComment } from "../types";
import { CATEGORY_LABELS, toPersianDigits } from "../utils/format";
import { MediaFallback } from "./MediaFallback";
import { ArticleCoverArt } from "./ArticleCoverArt";

interface ArticleReaderViewProps {
  article: Article;
  relatedArticles: Article[];
  isBookmarked: boolean;
  onToggleBookmark: (id: string) => void;
  onBack: () => void;
  onOpenArticle: (article: Article) => void;
}

function formatCommentDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat("fa-IR", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(d);
  } catch {
    return iso;
  }
}

export function ArticleReaderView({
  article,
  relatedArticles,
  isBookmarked,
  onToggleBookmark,
  onBack,
  onOpenArticle,
}: ArticleReaderViewProps) {
  const [progress, setProgress] = useState(0);
  const [aiSummary, setAiSummary] = useState<{ executiveSummary: string; keyPoints: string[] } | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState("");
  const [copied, setCopied] = useState(false);

  // Reader comments
  const [comments, setComments] = useState<ArticleComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentsError, setCommentsError] = useState("");
  const [commentName, setCommentName] = useState("");
  const [commentEmail, setCommentEmail] = useState("");
  const [commentBody, setCommentBody] = useState("");
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentFeedback, setCommentFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    setAiSummary(null);
    setSummaryError("");
    setCopied(false);
    setCommentFeedback(null);

    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setProgress(0);
        return;
      }
      setProgress(Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)));
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, [article.id]);

  useEffect(() => {
    let cancelled = false;
    const loadComments = async () => {
      setCommentsLoading(true);
      setCommentsError("");
      try {
        const res = await fetch(`/api/articles/${encodeURIComponent(article.id)}/comments`);
        const data = await res.json();
        if (!res.ok) {
          if (!cancelled) {
            setComments([]);
            setCommentsError(data?.error || "دریافت دیدگاه‌ها در حال حاضر ممکن نیست.");
          }
          return;
        }
        if (!cancelled) {
          setComments(Array.isArray(data.comments) ? data.comments : []);
        }
      } catch {
        if (!cancelled) {
          setComments([]);
          setCommentsError("ارتباط با سرور دیدگاه‌ها برقرار نشد.");
        }
      } finally {
        if (!cancelled) setCommentsLoading(false);
      }
    };
    loadComments();
    return () => {
      cancelled = true;
    };
  }, [article.id]);

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}/article/${encodeURIComponent(article.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleGenerateSummary = async () => {
    setSummaryLoading(true);
    setSummaryError("");
    try {
      const bodyText = article.content.map((b) => b.text).join("\n\n");
      const res = await fetch("/api/ai/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: article.title, body: bodyText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSummaryError(data?.error || "تولید خلاصه هوشمند با خطا مواجه شد.");
        return;
      }
      setAiSummary({
        executiveSummary: data.executiveSummary,
        keyPoints: Array.isArray(data.keyPoints) ? data.keyPoints : [],
      });
    } catch {
      setSummaryError("ارتباط با سرور خلاصه‌سازی برقرار نشد.");
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleSubmitComment = async (e: FormEvent) => {
    e.preventDefault();
    setCommentFeedback(null);
    const authorName = commentName.trim();
    const authorEmail = commentEmail.trim();
    const body = commentBody.trim();
    if (authorName.length < 2) {
      setCommentFeedback({ type: "error", text: "لطفاً نام خود را با حداقل ۲ حرف وارد کنید." });
      return;
    }
    if (body.length < 5) {
      setCommentFeedback({ type: "error", text: "متن دیدگاه باید حداقل ۵ کاراکتر باشد." });
      return;
    }
    setCommentSubmitting(true);
    try {
      const res = await fetch(`/api/articles/${encodeURIComponent(article.id)}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ authorName, authorEmail, body }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCommentFeedback({ type: "error", text: data?.error || "ثبت دیدگاه با خطا مواجه شد." });
        return;
      }
      setCommentName("");
      setCommentEmail("");
      setCommentBody("");
      setCommentFeedback({
        type: "success",
        text: data?.message || "دیدگاه شما ثبت شد و پس از تأیید تحریریه نمایش داده خواهد شد.",
      });
    } catch {
      setCommentFeedback({ type: "error", text: "ارتباط با سرور دیدگاه‌ها برقرار نشد." });
    } finally {
      setCommentSubmitting(false);
    }
  };

  return (
    <article className="relative">
      {/* Subtle reading progress bar */}
      <div className="sticky top-16 z-30 h-[2px] w-full bg-neutral-200/70 dark:bg-neutral-800/70" aria-hidden="true">
        <div
          className="h-full bg-gradient-to-l from-[#B1005D] to-[#2DBDB6] transition-transform duration-150 origin-right"
          style={{ transform: `scaleX(${progress / 100})` }}
        />
      </div>

      <div className="max-w-[1060px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-16">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 dark:text-neutral-300 hover:text-[#B1005D] dark:hover:text-[#3BD1C9] cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>بازگشت</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#14171D] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#14827C] dark:text-[#3BD1C9]" />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              <span>{copied ? "لینک کپی شد" : "کپی لینک"}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleBookmark(article.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#14171D] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              {isBookmarked ? <BookmarkCheck className="w-4 h-4 text-[#B1005D] dark:text-[#3BD1C9]" /> : <Bookmark className="w-4 h-4" />}
              <span>{isBookmarked ? "ذخیره‌شده" : "ذخیره مقاله"}</span>
            </button>
          </div>
        </div>

        {/* Header */}
        <header className="max-w-[72ch] mx-auto text-right">
          <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-4">
            <span className="font-semibold text-[#14827C] dark:text-[#3BD1C9]">
              {CATEGORY_LABELS[article.category]}
            </span>
            <span aria-hidden="true">·</span>
            <span>{article.date}</span>
            <span aria-hidden="true">·</span>
            <span>{article.readTime} مطالعه</span>
            <span aria-hidden="true">·</span>
            <span>نویسنده: {article.author}</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold leading-[1.4] text-[#111827] dark:text-white">
            {article.title}
          </h1>

          <p className="mt-5 text-base sm:text-lg leading-8 text-neutral-600 dark:text-neutral-300">
            {article.subtitle}
          </p>

          {article.pdfUrl && (
            <div className="mt-6">
              <a
                href={article.pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                download
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#B1005D] text-white dark:bg-[#2DBDB6] dark:text-[#090C0E] text-xs font-bold hover:opacity-90 transition-opacity"
              >
                <Download className="w-4 h-4" />
                <span>دانلود فایل PDF این شماره / مقاله</span>
              </a>
            </div>
          )}
        </header>

        {/* Featured media */}
        <figure className="mt-9 mb-10">
          <div className="aspect-[16/9] rounded-xl overflow-hidden bg-neutral-100 dark:bg-neutral-800">
            {article.image ? (
              <MediaFallback
                src={article.image}
                alt={article.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <ArticleCoverArt category={article.category} accentTone={article.accentTone} />
            )}
          </div>
          {article.imageCaption && (
            <figcaption className="mt-2.5 text-xs text-neutral-500 dark:text-neutral-400 text-center">
              {article.imageCaption}
            </figcaption>
          )}
        </figure>

        {/* Body & Margin Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-8 max-w-[68ch] space-y-6 text-[16px] leading-[1.95] text-neutral-800 dark:text-neutral-200">
            {article.content.map((block, idx) => {
              if (block.type === "heading") {
                return (
                  <h2
                    key={idx}
                    className="pt-4 text-xl sm:text-2xl font-bold text-[#111827] dark:text-white leading-snug"
                  >
                    {block.text}
                  </h2>
                );
              }
              if (block.type === "quote") {
                return (
                  <blockquote
                    key={idx}
                    className="my-8 py-6 border-y border-neutral-300 dark:border-neutral-700 text-lg sm:text-xl font-semibold leading-9 text-[#111827] dark:text-neutral-100 text-center px-4"
                  >
                    «{block.text}»
                  </blockquote>
                );
              }
              return <p key={idx}>{block.text}</p>;
            })}
          </div>

          {/* Margin rail */}
          <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
            {article.pdfUrl && (
              <div className="p-5 rounded-xl bg-white dark:bg-[#14171D] border border-[#B1005D]/30 dark:border-[#2DBDB6]/35">
                <h3 className="text-sm font-bold text-[#111827] dark:text-white mb-2">
                  نسخه چاپی و PDF
                </h3>
                <p className="text-xs leading-6 text-neutral-600 dark:text-neutral-400 mb-3">
                  فایل صفحه‌بندی‌شده این مطلب برای مطالعه آفلاین و چاپ آماده دریافت است.
                </p>
                <a
                  href={article.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="w-full py-2.5 px-4 rounded-lg bg-[#111827] text-white dark:bg-white dark:text-[#111827] text-xs font-bold hover:opacity-90 inline-flex items-center justify-center gap-2 transition-opacity"
                >
                  <Download className="w-4 h-4" />
                  <span>دانلود فایل PDF</span>
                </a>
              </div>
            )}

            <div className="p-5 rounded-xl bg-white dark:bg-[#14171D] border border-neutral-200 dark:border-neutral-800">
              <h3 className="text-sm font-bold text-[#111827] dark:text-white mb-3">
                نکات کلیدی مقاله
              </h3>
              <ul className="space-y-3 text-sm leading-6 text-neutral-600 dark:text-neutral-300">
                {article.keyTakeaways.map((point, idx) => (
                  <li key={idx} className="pb-3 last:pb-0 border-b last:border-b-0 border-neutral-100 dark:border-neutral-800">
                    {point}
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-5 rounded-xl bg-[#F2F9F8] dark:bg-[#0E1818] border border-[#2DBDB6]/30 dark:border-[#2DBDB6]/25">
              <h3 className="text-sm font-bold text-[#111827] dark:text-white mb-2">
                خلاصه هوشمند ویراگستر
              </h3>
              <p className="text-xs leading-6 text-neutral-600 dark:text-neutral-400 mb-4">
                با اتصال به هوش مصنوعی تحریریه، چکیده‌ای تازه و سه نکته اجرایی از متن این مقاله دریافت کنید.
              </p>

              {!aiSummary && (
                <button
                  type="button"
                  onClick={handleGenerateSummary}
                  disabled={summaryLoading}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#B1005D] text-white dark:bg-[#2DBDB6] dark:text-[#090C0E] text-xs font-semibold hover:opacity-90 disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {summaryLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{summaryLoading ? "در حال تحلیل مقاله..." : "تولید خلاصه هوشمند"}</span>
                </button>
              )}

              {summaryError && (
                <p className="mt-3 text-xs text-red-700 dark:text-red-400 leading-5">
                  {summaryError}
                </p>
              )}

              {aiSummary && (
                <div className="mt-3 space-y-3 text-xs leading-6 text-neutral-700 dark:text-neutral-200">
                  <p>{aiSummary.executiveSummary}</p>
                  {aiSummary.keyPoints.length > 0 && (
                    <ul className="space-y-1.5 pt-2 border-t border-neutral-200 dark:border-neutral-700">
                      {aiSummary.keyPoints.map((pt, i) => (
                        <li key={i}>— {pt}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>

        {/* Reader Comments */}
        <section className="mt-16 pt-10 border-t border-neutral-200 dark:border-neutral-800 max-w-[760px]">
          <div className="flex items-center gap-2.5 mb-6">
            <MessageSquare className="w-5 h-5 text-[#B1005D] dark:text-[#3BD1C9]" />
            <h2 className="text-xl font-bold text-[#111827] dark:text-white">
              دیدگاه‌های خوانندگان
            </h2>
            {comments.length > 0 && (
              <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 tabular-nums">
                ({toPersianDigits(comments.length)})
              </span>
            )}
          </div>

          <form
            onSubmit={handleSubmitComment}
            className="mb-8 p-5 rounded-xl bg-[#F8FAFB] dark:bg-[#11151B] border border-neutral-200 dark:border-neutral-800 space-y-4"
          >
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              نظر خود درباره این مطلب را با تحریریه و سایر خوانندگان به اشتراک بگذارید. دیدگاه‌ها پس از تأیید سردبیر منتشر می‌شوند.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs">
                <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                  نام نمایشی <span className="text-[#B1005D]">*</span>
                </span>
                <input
                  type="text"
                  required
                  value={commentName}
                  onChange={(e) => setCommentName(e.target.value)}
                  placeholder="مثلاً: سارا محمدی"
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0E11] text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2DBDB6]"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                  ایمیل (اختیاری — منتشر نمی‌شود)
                </span>
                <input
                  type="email"
                  dir="ltr"
                  value={commentEmail}
                  onChange={(e) => setCommentEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0E11] text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2DBDB6]"
                />
              </label>
            </div>
            <label className="block text-xs">
              <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                متن دیدگاه <span className="text-[#B1005D]">*</span>
              </span>
              <textarea
                required
                rows={4}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder="تحلیل، تجربه یا پرسش خود را بنویسید..."
                className="mt-1 w-full px-3 py-2 text-sm leading-6 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0E11] text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2DBDB6]"
              />
            </label>

            {commentFeedback && (
              <p
                className={`text-xs font-medium ${
                  commentFeedback.type === "success"
                    ? "text-[#14827C] dark:text-[#3BD1C9]"
                    : "text-red-700 dark:text-red-400"
                }`}
              >
                {commentFeedback.text}
              </p>
            )}

            <button
              type="submit"
              disabled={commentSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#B1005D] text-white dark:bg-[#2DBDB6] dark:text-[#090C0E] text-xs font-bold hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {commentSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{commentSubmitting ? "در حال ارسال..." : "ارسال دیدگاه"}</span>
            </button>
          </form>

          {commentsLoading ? (
            <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 py-4">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>در حال دریافت دیدگاه‌ها...</span>
            </div>
          ) : commentsError ? (
            <p className="text-xs text-neutral-500 dark:text-neutral-400 py-3">{commentsError}</p>
          ) : comments.length === 0 ? (
            <p className="text-sm text-neutral-500 dark:text-neutral-400 py-2">
              هنوز دیدگاهی برای این مطلب ثبت نشده است. اولین نفری باشید که دیدگاه خود را می‌نویسد.
            </p>
          ) : (
            <div className="space-y-4">
              {comments.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-xl bg-white dark:bg-[#14171D] border border-neutral-200 dark:border-neutral-800"
                >
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <span className="text-sm font-bold text-[#111827] dark:text-white">
                      {c.authorName}
                    </span>
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      {formatCommentDate(c.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300 whitespace-pre-line">
                    {c.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Related */}
        {relatedArticles.length > 0 && (
          <section className="mt-16 pt-10 border-t border-neutral-200 dark:border-neutral-800">
            <h2 className="text-xl font-bold text-[#111827] dark:text-white mb-6">
              مطالب مرتبط برای ادامه مطالعه
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {relatedArticles.slice(0, 3).map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onOpenArticle(rel)}
                  className="text-right group cursor-pointer"
                >
                  <div className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                    {CATEGORY_LABELS[rel.category]} · {rel.readTime}
                  </div>
                  <h3 className="text-sm font-bold leading-6 text-[#111827] dark:text-white group-hover:text-[#B1005D] dark:group-hover:text-[#3BD1C9] transition-colors">
                    {rel.title}
                  </h3>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}
