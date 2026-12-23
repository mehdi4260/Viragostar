import { useState } from "react";
import { ArrowLeft, CheckCircle2, Globe, Loader2, Trash2 } from "lucide-react";
import type { Article, ArticleBlock, CategoryId } from "../types";
import { ALL_CATEGORIES, CATEGORY_LABELS } from "../utils/format";

interface TranslatorStudioViewProps {
  publishedTranslations: Article[];
  onPublishArticle: (article: Article) => void;
  onDeleteTranslation: (id: string) => void;
  onOpenArticle: (article: Article) => void;
}

interface DraftTranslation {
  title: string;
  subtitle: string;
  category: CategoryId;
  author: string;
  sourceTitle: string;
  sourceUrl: string;
  readTime: string;
  summary: string;
  keyTakeaways: string[];
  content: ArticleBlock[];
  translationNotes: string[];
}

const SAMPLE_ENGLISH_ARTICLE = `Liquid Cooling Becomes Mandatory as AI Server Racks Cross 120 Kilowatts

Enterprise data center operators are accelerating the shift from traditional raised-floor air cooling to direct-to-chip liquid cooling as next-generation AI clusters surpass 120 kilowatts per rack. While air handlers struggle to dissipate concentrated thermal loads from densely packed GPUs, cold-plate liquid loops capture heat directly at the processor surface and cut cooling electricity usage significantly.

Analysts note that power delivery, optical networking latency, and modular facility retrofits now dictate which regional cloud providers can scale inference services economically. Rather than building monolithic facilities designed strictly for legacy virtual machines, IT leaders are adopting split-zone architectures that pair high-density AI halls with conventional storage racks.`;

export function TranslatorStudioView({
  publishedTranslations,
  onPublishArticle,
  onDeleteTranslation,
  onOpenArticle,
}: TranslatorStudioViewProps) {
  const [mode, setMode] = useState<"url" | "text">("url");
  const [urlInput, setUrlInput] = useState("");
  const [rawText, setRawText] = useState("");
  const [style, setStyle] = useState<"editorial" | "executive" | "literal">("editorial");
  const [model, setModel] = useState<"gemini-helium" | "gemini-3.5-flash-lite">("gemini-helium");
  const [targetCategory, setTargetCategory] = useState<"" | CategoryId>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<DraftTranslation | null>(null);
  const [publishedNotice, setPublishedNotice] = useState(false);

  const handleTranslate = async () => {
    setError("");
    setPublishedNotice(false);

    if (mode === "url" && !urlInput.trim()) {
      setError("لطفاً نشانی اینترنتی مقاله خارجی (شروع‌شده با https://) را وارد کنید.");
      return;
    }
    if (mode === "text" && rawText.trim().length < 30) {
      setError("لطفاً حداقل چند جمله از متن مقاله خارجی را برای ترجمه وارد کنید.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/ai/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          url: urlInput.trim(),
          rawText: rawText.trim(),
          style,
          model,
          targetCategory,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "دریافت و ترجمه مقاله با خطا مواجه شد.");
        return;
      }
      const art = data.article;
      setDraft({
        title: String(art.title || ""),
        subtitle: String(art.subtitle || ""),
        category: (ALL_CATEGORIES.includes(art.category)
          ? art.category
          : "world-tech") as CategoryId,
        author: String(art.author || "تحریریه ویراگستر"),
        sourceTitle: String(art.sourceTitle || "منبع بین‌المللی"),
        sourceUrl: String(art.sourceUrl || ""),
        readTime: String(art.readTime || "۵ دقیقه"),
        summary: String(art.summary || ""),
        keyTakeaways: Array.isArray(art.keyTakeaways) ? art.keyTakeaways : [],
        content: Array.isArray(art.content) ? art.content : [],
        translationNotes: Array.isArray(art.translationNotes) ? art.translationNotes : [],
      });
    } catch {
      setError("خطا در ارتباط با سرویس ترجمه هوشمند سرور.");
    } finally {
      setLoading(false);
    }
  };

  const handlePublish = () => {
    if (!draft) return;
    const newArticle: Article = {
      id: `tr-${Date.now()}`,
      title: draft.title.trim() || "مقاله ترجمه‌شده",
      subtitle: draft.subtitle.trim(),
      category: draft.category,
      author: draft.author || "تحریریه ویراگستر",
      date: new Date().toLocaleDateString("fa-IR"),
      readTime: draft.readTime || "۵ دقیقه",
      accentTone:
        draft.category === "editorial" ||
        draft.category === "editors-pick" ||
        draft.category === "success-story" ||
        draft.category === "caricature"
          ? "magenta"
          : draft.category === "personal-growth"
            ? "umber"
            : "teal",
      isTranslated: true,
      sourceTitle: draft.sourceTitle,
      sourceUrl: draft.sourceUrl,
      summary: draft.summary,
      keyTakeaways: draft.keyTakeaways,
      content: draft.content,
      translationNotes: draft.translationNotes,
    };
    onPublishArticle(newArticle);
    setPublishedNotice(true);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="pb-6 mb-8 border-b border-neutral-200 dark:border-neutral-800">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111827] dark:text-white">
          استودیوی دریافت و ترجمه هوشمند مقالات خارجی
        </h1>
        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400 max-w-3xl leading-7">
          لینک مقاله انگلیسی یا متن خام آن را وارد کنید تا مدل هوش مصنوعی ویراگستر آن را با لحن تحریریه
          مورد نظر شما ترجمه، ویراستاری و با ساختار استاندارد آماده انتشار مستقیم در صفحه نخست کند.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Controls Column */}
        <section className="lg:col-span-5 bg-white dark:bg-[#14171D] border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 space-y-5">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-neutral-100 dark:bg-[#0E1015] rounded-lg border border-neutral-200/70 dark:border-neutral-800">
            <button
              type="button"
              onClick={() => {
                setMode("url");
                setError("");
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === "url"
                  ? "bg-white dark:bg-[#232833] text-[#111827] dark:text-white shadow-sm"
                  : "text-neutral-600 dark:text-neutral-400"
              }`}
            >
              دریافت از نشانی (URL)
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("text");
                setError("");
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === "text"
                  ? "bg-white dark:bg-[#232833] text-[#111827] dark:text-white shadow-sm"
                  : "text-neutral-600 dark:text-neutral-400"
              }`}
            >
              ترجمه متن خارجی
            </button>
          </div>

          {mode === "url" ? (
            <div className="space-y-3">
              <label className="block">
                <span className="text-xs font-semibold text-[#111827] dark:text-neutral-200">
                  نشانی مقاله خارجی
                </span>
                <div className="relative mt-1.5">
                  <Globe className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="url"
                    dir="ltr"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://example.com/article"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#0E1015] text-[#111827] dark:text-white"
                  />
                </div>
              </label>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-6">
                مقاله به‌طور مستقیم از طریق سرور بررسی و استخراج می‌شود. در صورت محدودیت دسترسی برخی سایت‌ها، می‌توانید متن را در تب «ترجمه متن خارجی» جای‌گذاری کنید.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#111827] dark:text-neutral-200">
                  متن اصلی مقاله (انگلیسی یا سایر زبان‌ها)
                </span>
                <button
                  type="button"
                  onClick={() => setRawText(SAMPLE_ENGLISH_ARTICLE)}
                  className="text-xs font-medium text-[#14827C] dark:text-[#3BD1C9] hover:underline cursor-pointer"
                >
                  درج متن نمونه فناوری
                </button>
              </div>
              <textarea
                rows={7}
                dir="ltr"
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Paste foreign article paragraphs here..."
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#0E1015] text-[#111827] dark:text-white leading-6"
              />
            </div>
          )}

          {/* Editorial Style */}
          <label className="block">
            <span className="text-xs font-semibold text-[#111827] dark:text-neutral-200">
              لحن و سبک تحریریه
            </span>
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value as typeof style)}
              className="mt-1.5 w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#0E1015] text-[#111827] dark:text-white"
            >
              <option value="editorial">ژورنالیستی روان (سبک دیجیاتو و زومیت)</option>
              <option value="executive">تحلیلی و مدیریتی (سبک پیوست)</option>
              <option value="literal">ترجمه وفادار و تخصصی</option>
            </select>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#111827] dark:text-neutral-200">مدل هوش مصنوعی</span>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value as typeof model)}
                className="mt-1.5 w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#0E1015] text-[#111827] dark:text-white"
              >
                <option value="gemini-helium">Gemini Helium (دقیق تحریریه)</option>
                <option value="gemini-3.5-flash-lite">Gemini Flash Lite (سریع)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-[#111827] dark:text-neutral-200">دسته‌بندی مقصد</span>
              <select
                value={targetCategory}
                onChange={(e) => setTargetCategory(e.target.value as "" | CategoryId)}
                className="mt-1.5 w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#0E1015] text-[#111827] dark:text-white"
              >
                <option value="">تشخیص خودکار</option>
                {ALL_CATEGORIES.map((catId) => (
                  <option key={catId} value={catId}>
                    {CATEGORY_LABELS[catId]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {error && (
            <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-xs text-red-800 dark:text-red-300 leading-6">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleTranslate}
            disabled={loading}
            className="w-full py-3 rounded-lg bg-[#B1005D] text-white dark:bg-[#2DBDB6] dark:text-[#090C0E] text-sm font-bold inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-60 cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{loading ? "در حال دریافت و ترجمه مقاله..." : "دریافت و ترجمه مقاله"}</span>
          </button>
        </section>

        {/* Preview & Publish Column */}
        <section className="lg:col-span-7 bg-white dark:bg-[#14171D] border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 sm:p-8 min-h-[420px] flex flex-col">
          {!draft && !loading && (
            <div className="my-auto text-center max-w-md mx-auto py-12">
              <h2 className="text-lg font-bold text-[#111827] dark:text-white">
                پیش‌نمایش مقاله ترجمه‌شده
              </h2>
              <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400 leading-7">
                پس از اجرای ترجمه، تیتر، روتیتر، نکات کلیدی، متن کامل فارسی و یادداشت مترجم در این بخش آماده ویرایش و انتشار مستقیم روی سایت خواهد بود.
              </p>
            </div>
          )}

          {loading && (
            <div className="my-auto text-center py-16 space-y-3">
              <Loader2 className="w-8 h-8 animate-spin text-[#2DBDB6] mx-auto" />
              <p className="text-sm font-semibold text-[#111827] dark:text-white">
                در حال تحلیل متن مبدأ، انتخاب واژگان تخصصی و ویراستاری فارسی...
              </p>
            </div>
          )}

          {draft && !loading && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-neutral-200 dark:border-neutral-800">
                <div className="text-xs text-neutral-500 dark:text-neutral-400">
                  دسته: <strong className="text-[#14827C] dark:text-[#3BD1C9]">{CATEGORY_LABELS[draft.category]}</strong>
                  <span className="mx-2">·</span>
                  منبع: {draft.sourceTitle}
                  <span className="mx-2">·</span>
                  {draft.readTime}
                </div>

                <button
                  type="button"
                  onClick={handlePublish}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>انتشار در ویراگستر</span>
                </button>
              </div>

              {publishedNotice && (
                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300">
                  مقاله با موفقیت منتشر شد و اکنون در صفحه نخست و آرشیو «{CATEGORY_LABELS[draft.category]}» در دسترس است.
                </div>
              )}

              <label className="block">
                <span className="text-xs text-neutral-500 mb-1 block">تیتر (قابل ویرایش)</span>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  className="w-full px-3 py-2 text-lg font-extrabold rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#0E1015] text-[#111827] dark:text-white"
                />
              </label>

              <label className="block">
                <span className="text-xs text-neutral-500 mb-1 block">روتیتر / لید (قابل ویرایش)</span>
                <textarea
                  rows={2}
                  value={draft.subtitle}
                  onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                  className="w-full px-3 py-2 text-sm leading-7 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#0E1015] text-neutral-700 dark:text-neutral-200"
                />
              </label>

              {draft.keyTakeaways.length > 0 && (
                <div className="p-4 rounded-lg bg-neutral-50 dark:bg-[#171A21] border border-neutral-200 dark:border-neutral-800">
                  <h3 className="text-xs font-bold text-[#111827] dark:text-white mb-2">نکات کلیدی</h3>
                  <ul className="space-y-1.5 text-xs leading-6 text-neutral-600 dark:text-neutral-300">
                    {draft.keyTakeaways.map((k, i) => (
                      <li key={i}>— {k}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-4 text-sm leading-8 text-neutral-800 dark:text-neutral-200">
                {draft.content.map((block, idx) =>
                  block.type === "heading" ? (
                    <h4 key={idx} className="font-bold text-base text-[#111827] dark:text-white pt-2">
                      {block.text}
                    </h4>
                  ) : block.type === "quote" ? (
                    <blockquote
                      key={idx}
                      className="py-3 border-y border-neutral-200 dark:border-neutral-700 font-medium text-center"
                    >
                      «{block.text}»
                    </blockquote>
                  ) : (
                    <p key={idx}>{block.text}</p>
                  )
                )}
              </div>

              {draft.translationNotes.length > 0 && (
                <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 text-xs text-neutral-500 dark:text-neutral-400 space-y-1">
                  <p className="font-semibold text-[#111827] dark:text-neutral-200">یادداشت مترجم:</p>
                  {draft.translationNotes.map((n, i) => (
                    <p key={i}>— {n}</p>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Published Translations Archive */}
      {publishedTranslations.length > 0 && (
        <section className="mt-14 pt-8 border-t border-neutral-200 dark:border-neutral-800">
          <h2 className="text-xl font-bold text-[#111827] dark:text-white mb-5">
            مقالات ترجمه‌شده و منتشرشده در این مرورگر
          </h2>
          <div className="divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#14171D] border border-neutral-200 dark:border-neutral-800 rounded-xl px-6">
            {publishedTranslations.map((item) => (
              <div key={item.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#111827] dark:text-white">{item.title}</h3>
                  <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                    {CATEGORY_LABELS[item.category]} · منبع: {item.sourceTitle || "خارجی"} · {item.date}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenArticle(item)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#B1005D] dark:text-[#3BD1C9] hover:underline cursor-pointer"
                  >
                    <span>مطالعه</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTranslation(item.id)}
                    className="p-1.5 text-neutral-400 hover:text-red-600 cursor-pointer"
                    aria-label="حذف مقاله ترجمه‌شده"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
