import { ArrowLeft, BookOpen, Moon, Newspaper, Search, Sun } from "lucide-react";
import type { AdBanner, Article, CategoryId, Product, RouteView } from "../types";
import {
  CATEGORY_LABELS,
  CATEGORY_SHORT_LABELS,
  formatToman,
  isBookProduct,
  isQuarterlyMagazine,
  toPersianDigits,
} from "../utils/format";
import { MediaFallback } from "./MediaFallback";
import { ArticleCoverArt } from "./ArticleCoverArt";
import { BookCoverArt } from "./BookCoverArt";
import { AdBannerSlot } from "./AdBannerSlot";

interface HomeViewProps {
  articles: Article[];
  products: Product[];
  banners?: AdBanner[];
  darkMode: boolean;
  onToggleDarkMode: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenArticle: (article: Article) => void;
  onOpenCategory: (category: CategoryId) => void;
  onNavigate: (route: RouteView) => void;
  onNavigatePath?: (path: string) => void;
  onOpenStoreFilter?: (filter: "all" | "magazines" | "books") => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

export function HomeView({
  articles,
  products,
  banners = [],
  darkMode,
  onToggleDarkMode,
  searchQuery,
  onSearchChange,
  onOpenArticle,
  onOpenCategory,
  onNavigate,
  onNavigatePath,
  onOpenStoreFilter,
  onSelectProduct,
  onAddToCart,
}: HomeViewProps) {
  const query = searchQuery.trim().toLowerCase();
  const visibleArticles = query
    ? articles.filter(
        (a) =>
          a.title.toLowerCase().includes(query) ||
          a.subtitle.toLowerCase().includes(query) ||
          (CATEGORY_LABELS[a.category] || "").toLowerCase().includes(query)
      )
    : articles;

  const leadStory = visibleArticles[0] ?? articles[0];
  const mosaicTop = visibleArticles[1] ?? articles[1];
  const mosaicBottom = visibleArticles[2] ?? articles[2];
  const wireStream = visibleArticles.slice(3, 8);

  const techReports = visibleArticles.filter(
    (a) =>
      a.category === "iran-tech" ||
      a.category === "world-tech" ||
      a.category === "datacenter-network"
  );
  const featuredTechLead =
    techReports.find((a) => a.id === "iran-cloud-ecosystem-2026") ?? techReports[0];
  const featuredTechSide = techReports.filter((a) => a.id !== featuredTechLead?.id).slice(0, 3);

  const dossierArticles = visibleArticles.filter(
    (a) =>
      a.category === "management" ||
      a.category === "personal-growth" ||
      a.category === "success-story"
  );

  const magazineCorner = visibleArticles.filter(
    (a) =>
      a.category === "editorial" ||
      a.category === "quarterly-archive" ||
      a.category === "caricature" ||
      a.category === "entertainment"
  );

  const quarterlyMagazines = products.filter(isQuarterlyMagazine);
  const featuredMagazine = quarterlyMagazines[0];
  const secondaryMagazines = quarterlyMagazines.slice(1, 3);
  const booksOnly = products.filter(isBookProduct);

  const topBanner = banners.find((b) => b.slot === "top-editorial");
  const midBanner = banners.find((b) => b.slot === "mid-feed");

  return (
    <div className="bg-white dark:bg-[#090C0E]">
      {/* Slim editorial utility strip */}
      <div className="border-b border-neutral-200 dark:border-neutral-800/90 bg-white dark:bg-[#090C0E]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-12 flex items-center justify-between gap-4">
          <div className="hidden sm:flex items-center gap-2.5 text-xs font-medium text-neutral-600 dark:text-neutral-400 whitespace-nowrap shrink-0">
            <span className="font-bold text-[#0A0B0E] dark:text-white">سه‌شنبه ۲ دی ۱۴۰۵</span>
            <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-700">|</span>
            <span>نشریه فناوری، مرکز داده، مدیریت و فرهنگ</span>
          </div>

          <div className="flex items-center gap-2.5 flex-1 sm:flex-initial justify-end">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="جست‌وجو در تیترها و تحلیل‌ها..."
                className="w-full pr-8 pl-3 py-1 text-xs rounded-md border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#14181D] text-[#0A0B0E] dark:text-white placeholder:text-neutral-400"
                aria-label="جست‌وجو در مقالات ویراگستر"
              />
            </div>

            <button
              type="button"
              onClick={onToggleDarkMode}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#14181D] text-neutral-700 dark:text-neutral-200 hover:border-[#2DBDB6] dark:hover:border-[#2DBDB6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label={darkMode ? "تغییر به حالت روز" : "تغییر به حالت شب"}
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{darkMode ? "روز" : "شب"}</span>
            </button>
          </div>
        </div>
      </div>

      {query && visibleArticles.length === 0 ? (
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-24 text-center">
          <p className="text-lg font-bold text-[#0A0B0E] dark:text-white">
            مقاله‌ای مطابق با «{searchQuery}» یافت نشد.
          </p>
          <button
            type="button"
            onClick={() => onSearchChange("")}
            className="mt-4 px-5 py-2 text-sm font-semibold text-[#B1005D] dark:text-[#3BD1C9] hover:underline cursor-pointer"
          >
            پاک کردن جست‌وجو
          </button>
        </div>
      ) : (
        <>
          {/* SECTION 1: Flagship 4-Tile Bento Mosaic Hero */}
          <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
              {leadStory && (
                <article
                  onClick={() => onOpenArticle(leadStory)}
                  className="lg:col-span-6 group relative rounded-lg overflow-hidden bg-[#0A0D10] cursor-pointer min-h-[380px] lg:min-h-[500px] flex flex-col justify-end"
                >
                  {leadStory.image ? (
                    <MediaFallback
                      src={leadStory.image}
                      alt={leadStory.title}
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
                    />
                  ) : (
                    <div className="absolute inset-0">
                      <ArticleCoverArt category={leadStory.category} accentTone={leadStory.accentTone} />
                    </div>
                  )}

                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#080B0E]/95 via-[#080B0E]/45 to-transparent"
                    aria-hidden="true"
                  />

                  <div className="relative z-10 p-6 sm:p-8 lg:p-9">
                    <div className="flex items-center gap-2.5 text-xs mb-3">
                      <span className="inline-block w-6 h-[3px] bg-[#2DBDB6]" aria-hidden="true" />
                      <span className="font-bold text-[#6CEAE4]">
                        {CATEGORY_SHORT_LABELS[leadStory.category]}
                      </span>
                      <span aria-hidden="true" className="text-neutral-400">·</span>
                      <span className="text-neutral-200">{leadStory.date}</span>
                      <span aria-hidden="true" className="text-neutral-400">·</span>
                      <span className="text-neutral-200">{leadStory.readTime}</span>
                    </div>

                    <h1 className="text-2xl sm:text-3xl lg:text-[2.1rem] font-extrabold text-white leading-[1.35] group-hover:text-neutral-100 transition-colors">
                      {leadStory.title}
                    </h1>

                    <p className="mt-3 text-sm leading-7 text-neutral-200/90 line-clamp-2 max-w-xl">
                      {leadStory.subtitle}
                    </p>
                  </div>
                </article>
              )}

              <div className="lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3.5">
                {[mosaicTop, mosaicBottom].filter(Boolean).map((item, idx) => (
                  <article
                    key={item.id}
                    onClick={() => onOpenArticle(item)}
                    className="group relative rounded-lg overflow-hidden bg-[#0A0D10] cursor-pointer min-h-[235px] lg:min-h-0 flex flex-col justify-end"
                  >
                    {item.image ? (
                      <MediaFallback
                        src={item.image}
                        alt={item.title}
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                      />
                    ) : (
                      <div className="absolute inset-0">
                        <ArticleCoverArt category={item.category} accentTone={item.accentTone} />
                      </div>
                    )}
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-[#080B0E]/92 via-[#080B0E]/35 to-transparent"
                      aria-hidden="true"
                    />
                    <div className="relative z-10 p-5">
                      <div className="flex items-center gap-2 text-[11px] text-neutral-200 mb-1.5">
                        <span className={`font-bold ${idx === 0 ? "text-[#4ADED7]" : "text-[#F07AB4]"}`}>
                          {CATEGORY_SHORT_LABELS[item.category]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.readTime}</span>
                      </div>
                      <h2 className="text-[15px] font-bold leading-6 text-white group-hover:text-neutral-100 line-clamp-3">
                        {item.title}
                      </h2>
                    </div>
                  </article>
                ))}
              </div>

              <aside className="lg:col-span-3 rounded-lg bg-[#0B0E11] text-white border border-neutral-800 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-3.5 mb-1 border-b border-neutral-800">
                    <h2 className="text-sm font-extrabold tracking-tight text-white">
                      نبض ویراگستر
                    </h2>
                    <button
                      type="button"
                      onClick={() => onNavigate("category")}
                      className="text-[11px] font-semibold text-[#3BD1C9] hover:text-white transition-colors cursor-pointer"
                    >
                      آرشیو کامل
                    </button>
                  </div>

                  <ol className="divide-y divide-neutral-800/90">
                    {wireStream.map((item, idx) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => onOpenArticle(item)}
                          className="w-full text-right py-3.5 group flex items-start gap-3 cursor-pointer"
                        >
                          <span className="font-mono-tabular text-sm font-bold text-[#2DBDB6] pt-0.5 shrink-0">
                            {toPersianDigits(`0${idx + 1}`)}
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-[13px] font-semibold leading-6 text-neutral-100 group-hover:text-[#4ADED7] transition-colors line-clamp-2">
                              {item.title}
                            </h3>
                            <p className="mt-1 text-[11px] text-neutral-400">
                              {CATEGORY_SHORT_LABELS[item.category]} · {item.readTime}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>
              </aside>
            </div>
          </section>

          {/* AD BANNER SLOT 1 — Top Editorial Placement */}
          {topBanner && topBanner.active && (
            <div className="pb-14">
              <AdBannerSlot
                banner={topBanner}
                variant="teal"
                onNavigateInternal={onNavigatePath}
              />
            </div>
          )}

          {/* SECTION 2: Iran & World Tech + Data Center */}
          <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 pb-16">
            <div className="flex items-end justify-between pb-3.5 mb-7 border-b-2 border-[#0A0B0E] dark:border-neutral-700">
              <div className="flex items-center gap-3">
                <span className="w-2 h-6 bg-[#B1005D] rounded-xs hidden sm:block" aria-hidden="true" />
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#0A0B0E] dark:text-white">
                  اخبار فناوری ایران و جهان، مرکز داده و شبکه
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onOpenCategory("iran-tech")}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#B1005D] dark:text-[#3BD1C9] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>مشاهده همه</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {featuredTechLead && (
                <article
                  onClick={() => onOpenArticle(featuredTechLead)}
                  className="lg:col-span-7 group cursor-pointer"
                >
                  <div className="aspect-[16/10] rounded-lg overflow-hidden bg-neutral-100 dark:bg-neutral-900 mb-4">
                    {featuredTechLead.image ? (
                      <MediaFallback
                        src={featuredTechLead.image}
                        alt={featuredTechLead.title}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <ArticleCoverArt category={featuredTechLead.category} accentTone={featuredTechLead.accentTone} />
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-2">
                    <span className="font-bold text-[#14827C] dark:text-[#3BD1C9]">
                      {CATEGORY_LABELS[featuredTechLead.category]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{featuredTechLead.author}</span>
                    <span aria-hidden="true">·</span>
                    <span>{featuredTechLead.date}</span>
                    <span aria-hidden="true">·</span>
                    <span>{featuredTechLead.readTime}</span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-extrabold leading-[1.45] text-[#0A0B0E] dark:text-white group-hover:text-[#B1005D] dark:group-hover:text-[#3BD1C9] transition-colors">
                    {featuredTechLead.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-7 text-neutral-600 dark:text-neutral-400 max-w-2xl">
                    {featuredTechLead.subtitle}
                  </p>
                </article>
              )}

              <div className="lg:col-span-5 divide-y divide-neutral-200 dark:divide-neutral-800 border-t lg:border-t-0 border-neutral-200 dark:border-neutral-800">
                {featuredTechSide.map((article) => (
                  <article
                    key={article.id}
                    onClick={() => onOpenArticle(article)}
                    className="py-5 first:pt-0 last:pb-0 group cursor-pointer grid grid-cols-12 gap-4 items-center"
                  >
                    <div className="col-span-7 sm:col-span-8">
                      <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400 mb-1.5">
                        <span className="font-bold text-[#14827C] dark:text-[#3BD1C9]">
                          {CATEGORY_SHORT_LABELS[article.category]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{article.readTime}</span>
                      </div>
                      <h3 className="text-[15px] font-bold leading-6 text-[#0A0B0E] dark:text-white group-hover:text-[#B1005D] dark:group-hover:text-[#3BD1C9] transition-colors line-clamp-2">
                        {article.title}
                      </h3>
                      <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400 line-clamp-1">
                        نوشته {article.author} · {article.date}
                      </p>
                    </div>
                    <div className="col-span-5 sm:col-span-4 aspect-[4/3] rounded-md overflow-hidden bg-neutral-100 dark:bg-neutral-900">
                      {article.image ? (
                        <MediaFallback
                          src={article.image}
                          alt={article.title}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.05]"
                        />
                      ) : (
                        <ArticleCoverArt category={article.category} accentTone={article.accentTone} />
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* SECTION 3: Dark Editorial Dossier Band — Management, Growth & Success Story */}
          <section className="bg-[#0B0E11] text-white py-16 border-y border-neutral-800">
            <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-10 border-b border-neutral-800">
                <div>
                  <p className="text-xs font-bold text-[#3BD1C9] mb-2">پرونده ویژه تحریریه</p>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                    مقالات مدیریتی، توسعه فردی و داستان یک موفقیت
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenCategory("management")}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-200 hover:text-[#3BD1C9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>مشاهده پرونده</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
                {dossierArticles.slice(0, 3).map((article) => (
                  <article
                    key={article.id}
                    onClick={() => onOpenArticle(article)}
                    className="group cursor-pointer flex flex-col"
                  >
                    <div className="aspect-[4/3] rounded-lg overflow-hidden bg-neutral-900 mb-4 border border-neutral-800">
                      {article.image ? (
                        <MediaFallback
                          src={article.image}
                          alt={article.title}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                      ) : (
                        <ArticleCoverArt category={article.category} accentTone={article.accentTone} />
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs text-neutral-400 mb-2">
                      <span className="font-bold text-[#F07AB4]">
                        {CATEGORY_SHORT_LABELS[article.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{article.author}</span>
                      <span aria-hidden="true">·</span>
                      <span>{article.readTime}</span>
                    </div>

                    <h3 className="text-lg font-bold leading-7 text-white group-hover:text-[#4ADED7] transition-colors">
                      {article.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-neutral-400 line-clamp-2">
                      {article.summary}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* AD BANNER SLOT 2 — Mid-Feed Sponsorship Placement */}
          {midBanner && midBanner.active && (
            <div className="pt-14">
              <AdBannerSlot
                banner={midBanner}
                variant="magenta"
                onNavigateInternal={onNavigatePath}
              />
            </div>
          )}

          {/* SECTION 4: Editorial, Quarterly Archive, Caricature & Entertainment */}
          {magazineCorner.length > 0 && (
            <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
              <div className="flex items-end justify-between pb-3.5 mb-7 border-b-2 border-[#0A0B0E] dark:border-neutral-700">
                <div className="flex items-center gap-3">
                  <span className="w-2 h-6 bg-[#2DBDB6] rounded-xs hidden sm:block" aria-hidden="true" />
                  <h2 className="text-xl sm:text-2xl font-extrabold text-[#0A0B0E] dark:text-white">
                    سرمقاله، آرشیو فصلنامه‌ها، کاریکاتور و سرگرمی
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenCategory("quarterly-archive")}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#14827C] dark:text-[#3BD1C9] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>مشاهده آرشیو فصلنامه‌ها</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {magazineCorner.slice(0, 4).map((item) => (
                  <article
                    key={item.id}
                    onClick={() => onOpenArticle(item)}
                    className="group cursor-pointer flex flex-col"
                  >
                    <div className="aspect-[4/3] rounded-lg overflow-hidden bg-neutral-100 dark:bg-neutral-900 mb-3.5">
                      {item.image ? (
                        <MediaFallback
                          src={item.image}
                          alt={item.title}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                        />
                      ) : (
                        <ArticleCoverArt category={item.category} accentTone={item.accentTone} />
                      )}
                    </div>
                    <p className="text-[11px] font-bold text-[#B1005D] dark:text-[#3BD1C9] mb-1.5">
                      {CATEGORY_SHORT_LABELS[item.category]} · {item.readTime}
                    </p>
                    <h3 className="text-[15px] font-bold leading-6 text-[#0A0B0E] dark:text-white group-hover:text-[#B1005D] dark:group-hover:text-[#3BD1C9] transition-colors line-clamp-2">
                      {item.title}
                    </h3>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* SECTION 5: Dedicated Quarterly Magazine Sales Block */}
          {quarterlyMagazines.length > 0 && (
            <section className="bg-[#0B0E11] text-white py-16 border-y border-neutral-800">
              <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-10 border-b border-neutral-800">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F07AB4] mb-2">
                      <Newspaper className="w-3.5 h-3.5" />
                      <span>فروش نسخه چاپی فصلنامه</span>
                    </p>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                      شماره‌های فصلنامه چاپی ویراگستر
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => (onOpenStoreFilter ? onOpenStoreFilter("magazines") : onNavigate("store"))}
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-[#3BD1C9] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>مشاهده همه فصلنامه‌ها</span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
                  {featuredMagazine && (
                    <article className="lg:col-span-7 rounded-xl overflow-hidden bg-[#12161D] border border-neutral-800 grid grid-cols-1 sm:grid-cols-12">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(featuredMagazine)}
                        className="sm:col-span-5 aspect-[3/4] sm:aspect-auto w-full h-full overflow-hidden bg-[#1A1F28] cursor-pointer"
                      >
                        {featuredMagazine.image ? (
                          <MediaFallback
                            src={featuredMagazine.image}
                            alt={featuredMagazine.title}
                            className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.04]"
                          />
                        ) : (
                          <BookCoverArt
                            title={featuredMagazine.title}
                            subtitle={featuredMagazine.coverSubtitle}
                            edition={featuredMagazine.coverEdition}
                            variant={featuredMagazine.coverVariant}
                          />
                        )}
                      </button>

                      <div className="sm:col-span-7 p-6 sm:p-7 flex flex-col justify-between">
                        <div>
                          <p className="text-xs font-medium text-neutral-400 mb-2">
                            {featuredMagazine.coverEdition || featuredMagazine.categoryLabel}
                            <span aria-hidden="true" className="mx-1.5">·</span>
                            <span>{featuredMagazine.stockLabel}</span>
                          </p>
                          <button
                            type="button"
                            onClick={() => onSelectProduct(featuredMagazine)}
                            className="text-right cursor-pointer"
                          >
                            <h3 className="text-xl sm:text-2xl font-extrabold text-white leading-snug hover:text-[#3BD1C9] transition-colors">
                              {featuredMagazine.title}
                            </h3>
                          </button>
                          <p className="mt-3 text-sm leading-7 text-neutral-300 line-clamp-3">
                            {featuredMagazine.synopsis}
                          </p>
                        </div>

                        <div className="mt-6 pt-5 border-t border-neutral-800 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            {featuredMagazine.oldPrice && (
                              <span className="block text-[11px] text-neutral-500 line-through tabular-nums">
                                {formatToman(featuredMagazine.oldPrice)}
                              </span>
                            )}
                            <span className="text-lg font-extrabold text-white tabular-nums">
                              {formatToman(featuredMagazine.price)}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onSelectProduct(featuredMagazine)}
                              className="px-3.5 py-2.5 text-xs font-semibold rounded-md border border-neutral-700 text-neutral-200 hover:border-[#3BD1C9] hover:text-white transition-colors cursor-pointer"
                            >
                              جزئیات شماره
                            </button>
                            <button
                              type="button"
                              onClick={() => onAddToCart(featuredMagazine)}
                              className="px-4 py-2.5 text-xs font-bold rounded-md bg-[#B1005D] text-white hover:bg-[#8E004A] transition-colors whitespace-nowrap cursor-pointer"
                            >
                              خرید فصلنامه
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  )}

                  <div className="lg:col-span-5 flex flex-col gap-4">
                    {secondaryMagazines.map((mag) => (
                      <article
                        key={mag.id}
                        className="flex-1 rounded-xl overflow-hidden bg-[#12161D] border border-neutral-800 p-4 flex items-center gap-4"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectProduct(mag)}
                          className="w-24 sm:w-28 aspect-[3/4] shrink-0 rounded-lg overflow-hidden bg-[#1A1F28] cursor-pointer"
                        >
                          {mag.image ? (
                            <MediaFallback
                              src={mag.image}
                              alt={mag.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <BookCoverArt
                              title={mag.title}
                              subtitle={mag.coverSubtitle}
                              edition={mag.coverEdition}
                              variant={mag.coverVariant}
                              compact
                            />
                          )}
                        </button>

                        <div className="flex-1 min-w-0 flex flex-col justify-between h-full">
                          <div>
                            <p className="text-[11px] font-medium text-[#3BD1C9] mb-1">
                              {mag.coverEdition || mag.categoryLabel}
                            </p>
                            <button
                              type="button"
                              onClick={() => onSelectProduct(mag)}
                              className="text-right cursor-pointer"
                            >
                              <h3 className="text-sm sm:text-[15px] font-bold text-white leading-6 hover:text-[#F07AB4] transition-colors line-clamp-2">
                                {mag.title}
                              </h3>
                            </button>
                            <p className="mt-1 text-xs text-neutral-400 line-clamp-2">
                              {mag.coverSubtitle || mag.synopsis}
                            </p>
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-neutral-800 flex items-center justify-between gap-2">
                            <span className="text-sm font-extrabold text-white tabular-nums">
                              {formatToman(mag.price)}
                            </span>
                            <button
                              type="button"
                              onClick={() => onAddToCart(mag)}
                              className="px-3 py-1.5 text-[11px] font-bold rounded-md bg-[#2DBDB6] text-[#090C0E] hover:bg-[#3BD1C9] transition-colors whitespace-nowrap cursor-pointer"
                            >
                              افزودن به سبد
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* SECTION 6: Dedicated Book Sales Block */}
          <section className="bg-[#F4F3F0] dark:bg-[#101418] py-16 border-b border-neutral-200 dark:border-neutral-800">
            <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-10 border-b border-neutral-300/80 dark:border-neutral-800">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B1005D] dark:text-[#3BD1C9] mb-2">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>فروشگاه کتاب ویراگستر</span>
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0A0B0E] dark:text-white">
                    کتاب‌های تخصصی فناوری، مدیریت و توسعه فردی
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => (onOpenStoreFilter ? onOpenStoreFilter("books") : onNavigate("store"))}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0A0B0E] dark:text-white hover:text-[#B1005D] dark:hover:text-[#3BD1C9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>مشاهده همه کتاب‌ها</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {booksOnly.slice(0, 4).map((product) => (
                  <article
                    key={product.id}
                    className="group flex flex-col bg-white dark:bg-[#151A1F] rounded-lg overflow-hidden border border-neutral-200/80 dark:border-neutral-800 transition-transform duration-200 hover:-translate-y-1"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="aspect-[3/4] w-full overflow-hidden bg-[#EAE6DE] dark:bg-[#1B2027] cursor-pointer"
                    >
                      {product.image ? (
                        <MediaFallback
                          src={product.image}
                          alt={product.title}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                      ) : (
                        <BookCoverArt
                          title={product.title}
                          subtitle={product.coverSubtitle}
                          edition={product.coverEdition}
                          variant={product.coverVariant}
                          compact
                        />
                      )}
                    </button>

                    <div className="p-4 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1.5">
                          {product.categoryLabel} · {product.stockLabel}
                        </p>
                        <button
                          type="button"
                          onClick={() => onSelectProduct(product)}
                          className="text-right cursor-pointer"
                        >
                          <h3 className="text-sm font-extrabold text-[#0A0B0E] dark:text-white leading-6 group-hover:text-[#B1005D] dark:group-hover:text-[#3BD1C9] transition-colors line-clamp-2">
                            {product.title}
                          </h3>
                        </button>
                        <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 line-clamp-1">
                          {product.authorOrMaker}
                        </p>
                      </div>

                      <div className="mt-4 pt-3.5 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2">
                        <div>
                          {product.oldPrice && (
                            <span className="block text-[10px] text-neutral-400 line-through tabular-nums">
                              {formatToman(product.oldPrice)}
                            </span>
                          )}
                          <span className="text-sm font-extrabold text-[#0A0B0E] dark:text-white tabular-nums">
                            {formatToman(product.price)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onAddToCart(product)}
                          className="px-3 py-1.5 text-[11px] font-bold rounded-md bg-[#0B0E11] text-white dark:bg-[#2DBDB6] dark:text-[#090C0E] hover:bg-[#B1005D] dark:hover:bg-[#3BD1C9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          افزودن به سبد
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
