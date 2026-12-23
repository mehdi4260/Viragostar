import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import type { Article, CategoryId } from "../types";
import { ALL_CATEGORIES, CATEGORY_GROUPS, CATEGORY_LABELS, CATEGORY_SHORT_LABELS } from "../utils/format";
import { MediaFallback } from "./MediaFallback";
import { ArticleCoverArt } from "./ArticleCoverArt";

interface CategoryViewProps {
  mode: "tech" | "business" | "all";
  initialCategory?: "all" | CategoryId;
  articles: Article[];
  onOpenArticle: (article: Article) => void;
}

export function CategoryView({
  mode,
  initialCategory = "all",
  articles,
  onOpenArticle,
}: CategoryViewProps) {
  const [selected, setSelected] = useState<"all" | CategoryId>(initialCategory);
  const [query, setQuery] = useState("");

  useEffect(() => {
    setSelected(initialCategory);
  }, [initialCategory, mode]);

  const filterList: CategoryId[] =
    mode === "all" ? ALL_CATEGORIES : CATEGORY_GROUPS[mode];

  const heading =
    selected !== "all"
      ? CATEGORY_LABELS[selected]
      : mode === "tech"
        ? "اخبار فناوری ایران و جهان، مرکز داده و شبکه"
        : mode === "business"
          ? "مدیریت، توسعه فردی و بخش‌های مجله"
          : "آرشیو کامل نشریه ویراگستر";

  const filtered = articles.filter((a) => {
    if (selected !== "all") {
      if (a.category !== selected) return false;
    } else if (mode !== "all" && !CATEGORY_GROUPS[mode].includes(a.category)) {
      return false;
    }
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      a.title.toLowerCase().includes(q) ||
      a.subtitle.toLowerCase().includes(q) ||
      CATEGORY_LABELS[a.category].toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="pb-6 mb-8 border-b border-neutral-200 dark:border-neutral-800">
        <p className="text-xs font-bold text-[#14827C] dark:text-[#3BD1C9] mb-2">
          دسته‌بندی‌های تحریریه ویراگستر
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A0B0E] dark:text-white">
          {heading}
        </h1>

        <div className="mt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelected("all")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                selected === "all"
                  ? "bg-[#B1005D] border-[#B1005D] text-white dark:bg-[#2DBDB6] dark:border-[#2DBDB6] dark:text-[#090C0E]"
                  : "border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#14181D] text-neutral-600 dark:text-neutral-300 hover:border-[#B1005D] dark:hover:border-[#2DBDB6]"
              }`}
            >
              همه
            </button>
            {filterList.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelected(cat)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  selected === cat
                    ? "bg-[#B1005D] border-[#B1005D] text-white dark:bg-[#2DBDB6] dark:border-[#2DBDB6] dark:text-[#090C0E]"
                    : "border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#14181D] text-neutral-600 dark:text-neutral-300 hover:border-[#B1005D] dark:hover:border-[#2DBDB6]"
                }`}
              >
                {CATEGORY_SHORT_LABELS[cat]}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-64 shrink-0">
            <Search className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="فیلتر در مطالب..."
              className="w-full pr-9 pl-3 py-1.5 text-sm rounded-md border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#14181D] text-[#0A0B0E] dark:text-white"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-16 text-center text-neutral-500 dark:text-neutral-400">
          هنوز مطلبی با این فیلتر ثبت نشده است.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filtered.map((article) => (
            <article
              key={article.id}
              onClick={() => onOpenArticle(article)}
              className="group cursor-pointer flex flex-col border-b border-neutral-200 dark:border-neutral-800 pb-6"
            >
              <div className="aspect-[4/3] rounded-lg overflow-hidden bg-neutral-100 dark:bg-neutral-800 mb-4">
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
                  {CATEGORY_SHORT_LABELS[article.category]}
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

              <h2 className="text-lg font-bold leading-[1.55] text-[#0A0B0E] dark:text-white group-hover:text-[#B1005D] dark:group-hover:text-[#3BD1C9] transition-colors">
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
