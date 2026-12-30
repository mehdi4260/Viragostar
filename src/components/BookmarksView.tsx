import { Bookmark, Trash2, ArrowLeft } from "lucide-react";
import type { Article } from "../types";
import { CATEGORY_LABELS, toPersianDigits } from "../utils/format";
import { ArticleCoverArt } from "./ArticleCoverArt";
import { MediaFallback } from "./MediaFallback";

interface BookmarksViewProps {
  articles: Article[];
  bookmarkedIds: string[];
  onToggleBookmark: (id: string) => void;
  onOpenArticle: (article: Article) => void;
  onGoHome: () => void;
}

export function BookmarksView({
  articles,
  bookmarkedIds,
  onToggleBookmark,
  onOpenArticle,
  onGoHome,
}: BookmarksViewProps) {
  const savedArticles = bookmarkedIds
    .map((id) => articles.find((a) => a.id === id))
    .filter((a): a is Article => Boolean(a));

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="pb-6 mb-8 border-b border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111827] dark:text-white flex items-center gap-2.5">
            <Bookmark className="w-7 h-7 text-[#B1005D] dark:text-[#3BD1C9]" />
            <span>مطالب نشان‌شده من</span>
          </h1>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
            {savedArticles.length > 0
              ? `${toPersianDigits(savedArticles.length)} مطلب برای مطالعه بعدی ذخیره کرده‌اید.`
              : "هنوز هیچ مطلبی را برای مطالعه بعدی نشان نکرده‌اید."}
          </p>
        </div>

        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#B1005D] dark:text-[#3BD1C9] hover:opacity-80 cursor-pointer self-start sm:self-auto"
        >
          <span>مرور مطالب جدید</span>
          <ArrowLeft className="w-4 h-4" />
        </button>
      </div>

      {savedArticles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-[#F9FAFA] dark:bg-[#11151A] py-16 px-6 text-center">
          <Bookmark className="w-10 h-10 mx-auto text-neutral-400 mb-3" />
          <h2 className="text-base font-bold text-[#111827] dark:text-white">فهرست مطالعه شما خالی است</h2>
          <p className="mt-2 text-sm text-neutral-500 max-w-md mx-auto leading-6">
            هنگام مطالعه هر مقاله یا فصلنامه، روی دکمه «ذخیره مقاله» کلیک کنید تا همیشه در این بخش در دسترس باشد.
          </p>
          <button
            type="button"
            onClick={onGoHome}
            className="mt-5 px-5 py-2.5 rounded-lg bg-[#B1005D] text-white dark:bg-[#2DBDB6] dark:text-[#090C0E] text-sm font-bold hover:opacity-90 cursor-pointer"
          >
            بازگشت به صفحه نخست
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {savedArticles.map((art) => (
            <article
              key={art.id}
              className="group rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161B] flex flex-col"
            >
              <button
                type="button"
                onClick={() => onOpenArticle(art)}
                className="aspect-[16/10] w-full overflow-hidden bg-neutral-100 dark:bg-neutral-800 cursor-pointer block"
              >
                {art.image ? (
                  <MediaFallback
                    src={art.image}
                    alt={art.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                ) : (
                  <ArticleCoverArt category={art.category} accentTone={art.accentTone} />
                )}
              </button>

              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-2">
                  <span className="font-semibold text-[#14827C] dark:text-[#3BD1C9]">
                    {CATEGORY_LABELS[art.category]}
                  </span>
                  <span>{art.readTime}</span>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenArticle(art)}
                  className="text-right cursor-pointer"
                >
                  <h2 className="text-base font-bold leading-7 text-[#111827] dark:text-white group-hover:text-[#B1005D] dark:group-hover:text-[#3BD1C9] transition-colors">
                    {art.title}
                  </h2>
                </button>

                <p className="mt-2 text-xs leading-6 text-neutral-600 dark:text-neutral-400 line-clamp-2 flex-1">
                  {art.summary || art.subtitle}
                </p>

                <div className="mt-4 pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenArticle(art)}
                    className="text-xs font-bold text-[#B1005D] dark:text-[#3BD1C9] hover:opacity-80 cursor-pointer"
                  >
                    ادامه مطالعه
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(art.id)}
                    className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
