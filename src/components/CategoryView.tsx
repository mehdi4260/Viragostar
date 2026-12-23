import { useState } from "react";
import { Search } from "lucide-react";
import type { Article, CategoryId } from "../types";
import { CATEGORY_LABELS } from "../utils/format";
import { MediaFallback } from "./MediaFallback";
import { ArticleCoverArt } from "./ArticleCoverArt";

interface CategoryViewProps {
  section: "tech" | "business";
  articles: Article[];
  onOpenArticle: (article: Article) => void;
}

export function CategoryView({ section, articles, onOpenArticle }: CategoryViewProps) {
  const [subFilter, setSubFilter] = useState<"all" | CategoryId>("all");
  const [query, setQuery] = useState("");

  const allowed: CategoryId[] =
    section === "tech" ? ["ai", "datacenter", "it"] : ["business", "growth"];

  const sectionTitle =
    section === "tech" ? "فناوری اطلاعات، دیتاسنتر و هوش مصنوعی" : "مدیریت کسب‌وکار و توسعه فردی";
  const sectionDesc =
    section === "tech"
      ? "تازه‌ترین خبرها، گزارش‌های زیرساختی و تحلیل‌های عمیق پیرامون اکوسیستم دیجیتال و پردازش هوشمند."
      : "یادداشت‌های تحلیلی درباره راهبرد سازمانی، رهبری تیم‌ها، تمرکز عمیق و مهارت‌های رشد فردی.";

  const filtered = articles.filter((a) => {
    if (!allowed.includes(a.category)) return false;
    if (subFilter !== "all" && a.category !== subFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return a.title.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q);
  });

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="pb-6 mb-8 border-b border-neutral-200 dark:border-neutral-800">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111827] dark:text-white">
          {sectionTitle}
        </h1>
        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400 max-w-2xl leading-7">
          {sectionDesc}
        </p>

        <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-neutral-100 dark:bg-[#14171D] rounded-lg border border-neutral-200/70 dark:border-neutral-800">
            <button
              type="button"
              onClick={() => setSubFilter("all")}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                subFilter === "all"
                  ? "bg-white dark:bg-[#232833] text-[#111827] dark:text-white shadow-sm"
                  : "text-neutral-600 dark:text-neutral-400 hover:text-[#111827] dark:hover:text-white"
              }`}
            >
              همه مطالب
            </button>
            {allowed.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSubFilter(cat)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  subFilter === cat
                    ? "bg-white dark:bg-[#232833] text-[#111827] dark:text-white shadow-sm"
                    : "text-neutral-600 dark:text-neutral-400 hover:text-[#111827] dark:hover:text-white"
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="فیلتر در این بخش..."
              className="w-full pr-9 pl-3 py-1.5 text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#14171D] text-[#111827] dark:text-white"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-16 text-center text-neutral-500 dark:text-neutral-400">
          مطلبی در این فیلتر یافت نشد.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filtered.map((article) => (
            <article
              key={article.id}
              onClick={() => onOpenArticle(article)}
              className="group cursor-pointer flex flex-col border-b border-neutral-200 dark:border-neutral-800 pb-6"
            >
              <div className="aspect-[4/3] rounded-xl overflow-hidden bg-neutral-100 dark:bg-neutral-800 mb-4">
                {article.image ? (
                  <MediaFallback
                    src={article.image}
                    alt={article.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                ) : (
                  <ArticleCoverArt category={article.category} accentTone={article.accentTone} />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-2">
                <span className="font-semibold text-[#14827C] dark:text-[#3BD1C9]">
                  {CATEGORY_LABELS[article.category]}
                </span>
                <span aria-hidden="true">·</span>
                <span>{article.date}</span>
                <span aria-hidden="true">·</span>
                <span>{article.readTime}</span>
                {article.isTranslated && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>ترجمه‌شده</span>
                  </>
                )}
              </div>

              <h2 className="text-lg font-bold leading-[1.55] text-[#111827] dark:text-white group-hover:text-[#B1005D] dark:group-hover:text-[#3BD1C9] transition-colors">
                {article.title}
              </h2>
              <p className="mt-2 text-sm leading-6 text-neutral-600 dark:text-neutral-400 line-clamp-2">
                {article.subtitle}
              </p>
              <p className="mt-3 text-xs text-neutral-500 dark:text-neutral-500">
                نوشته {article.author}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
