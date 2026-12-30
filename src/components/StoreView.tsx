import { useEffect, useState } from "react";
import { Check, Minus, Plus, ReceiptText, Search, X } from "lucide-react";
import type { OrderRecord, Product, ProductCategoryId } from "../types";
import { formatToman, isBookProduct, isQuarterlyMagazine, toPersianDigits } from "../utils/format";
import { MediaFallback } from "./MediaFallback";
import { BookCoverArt } from "./BookCoverArt";

export type StoreFilterId = "all" | "magazines" | "books" | Exclude<ProductCategoryId, "all">;

interface StoreViewProps {
  products: Product[];
  selectedProduct: Product | null;
  onSelectProduct: (product: Product | null) => void;
  onAddToCart: (product: Product, quantity?: number) => void;
  orders: OrderRecord[];
  initialFilter?: StoreFilterId;
}

const CATEGORIES: Array<{ id: StoreFilterId; label: string }> = [
  { id: "all", label: "همه آثار" },
  { id: "magazines", label: "فصلنامه‌ها" },
  { id: "books", label: "همه کتاب‌ها" },
  { id: "tech-books", label: "کتاب فناوری و AI" },
  { id: "business-books", label: "مدیریت و کسب‌وکار" },
  { id: "growth-books", label: "توسعه فردی" },
  { id: "cultural-goods", label: "کالاهای فرهنگی" },
];

export function StoreView({
  products,
  selectedProduct,
  onSelectProduct,
  onAddToCart,
  orders,
  initialFilter = "all",
}: StoreViewProps) {
  const [category, setCategory] = useState<StoreFilterId>(initialFilter);
  const [sort, setSort] = useState<"featured" | "price-asc" | "price-desc">("featured");
  const [query, setQuery] = useState("");
  const [pdpQty, setPdpQty] = useState(1);
  const [showOrders, setShowOrders] = useState(false);

  useEffect(() => {
    setCategory(initialFilter);
  }, [initialFilter]);

  const filtered = products
    .filter((p) => {
      if (category === "magazines" && !isQuarterlyMagazine(p)) return false;
      if (category === "books" && !isBookProduct(p)) return false;
      if (category !== "all" && category !== "magazines" && category !== "books" && p.category !== category) {
        return false;
      }
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.authorOrMaker.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (sort === "price-asc") return a.price - b.price;
      if (sort === "price-desc") return b.price - a.price;
      return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    });

  const openPdp = (product: Product) => {
    setPdpQty(1);
    onSelectProduct(product);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="pb-6 mb-8 border-b border-neutral-200 dark:border-neutral-800">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111827] dark:text-white">
              فروشگاه کتاب و کالاهای فرهنگی ویراگستر
            </h1>
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400 max-w-2xl leading-7">
              انتخابی سنجیده از کتاب‌های مرجع فناوری اطلاعات، مدیریت و توسعه فردی به همراه ملزومات دست‌ساز مطالعه.
              ارسال رایگان برای سفارش‌های بالای ۱٬۲۰۰٬۰۰۰ تومان.
            </p>
          </div>

          {orders.length > 0 && (
            <button
              type="button"
              onClick={() => setShowOrders((v) => !v)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#14171D] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ReceiptText className="w-4 h-4" />
              <span>سفارش‌های من ({toPersianDigits(orders.length)})</span>
            </button>
          )}
        </div>

        {/* Orders history expandable panel */}
        {showOrders && orders.length > 0 && (
          <div className="mt-6 p-5 rounded-xl bg-white dark:bg-[#14171D] border border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-[#111827] dark:text-white">سوابق سفارش‌های ثبت‌شده</h2>
              <button
                type="button"
                onClick={() => setShowOrders(false)}
                className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
              >
                بستن
              </button>
            </div>
            <div className="divide-y divide-neutral-200 dark:divide-neutral-800 text-sm">
              {orders.map((ord) => (
                <div key={ord.orderId} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-mono-tabular font-semibold text-[#111827] dark:text-white">
                      {ord.orderId}
                    </span>
                    <span className="mx-2 text-neutral-400">·</span>
                    <span className="text-xs text-neutral-600 dark:text-neutral-400">
                      {ord.status === "paid"
                        ? "پرداخت موفق (درگاه آزمایشی)"
                        : ord.status === "processing"
                          ? "در حال آماده‌سازی"
                          : ord.status === "shipped"
                            ? "ارسال‌شده"
                            : ord.status === "delivered"
                              ? "تحویل‌داده‌شده"
                              : ord.status === "cancelled"
                                ? "لغوشده"
                                : ord.status === "awaiting_payment"
                                  ? "در انتظار پرداخت"
                                  : "پرداخت ناموفق"}
                    </span>
                    <span className="mx-2 text-neutral-400">·</span>
                    <span className="text-xs text-neutral-500">{ord.customer.city}</span>
                  </div>
                  <div className="font-bold tabular-nums text-[#111827] dark:text-white">
                    {formatToman(ord.totalAmount)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Filter & Sort toolbar */}
        <div className="mt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-100 dark:bg-[#14171D] rounded-lg border border-neutral-200/70 dark:border-neutral-800">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === cat.id
                    ? "bg-white dark:bg-[#232833] text-[#111827] dark:text-white shadow-sm"
                    : "text-neutral-600 dark:text-neutral-400 hover:text-[#111827] dark:hover:text-white"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جست‌وجوی کتاب یا کالا..."
                className="w-full pr-9 pl-3 py-1.5 text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#14171D] text-[#111827] dark:text-white"
              />
            </div>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              aria-label="مرتب‌سازی محصولات"
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#14171D] text-[#111827] dark:text-white"
            >
              <option value="featured">برگزیده تحریریه</option>
              <option value="price-asc">ارزان‌ترین</option>
              <option value="price-desc">گران‌ترین</option>
            </select>
          </div>
        </div>
      </div>

      {/* Catalog Grid */}
      {filtered.length === 0 ? (
        <div className="py-16 text-center text-neutral-500 dark:text-neutral-400">
          محصولی مطابق با فیلتر شما یافت نشد.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {filtered.map((product) => (
            <article
              key={product.id}
              className="group flex flex-col bg-white dark:bg-[#14171D] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
            >
              <button
                type="button"
                onClick={() => openPdp(product)}
                className="aspect-[4/3] w-full overflow-hidden bg-[#EFECE6] dark:bg-[#1A1D24] cursor-pointer"
              >
                {product.image ? (
                  <MediaFallback
                    src={product.image}
                    alt={product.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                ) : (
                  <BookCoverArt
                    title={product.title}
                    subtitle={product.coverSubtitle}
                    edition={product.coverEdition}
                    variant={product.coverVariant}
                  />
                )}
              </button>

              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-1.5">
                    <span>{product.categoryLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{product.stockLabel}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openPdp(product)}
                    className="text-right cursor-pointer"
                  >
                    <h2 className="text-base font-bold text-[#111827] dark:text-white leading-7 group-hover:text-[#B1005D] dark:group-hover:text-[#3BD1C9] transition-colors">
                      {product.title}
                    </h2>
                  </button>
                  <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                    {product.authorOrMaker}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-3">
                  <div className="flex flex-col">
                    {product.oldPrice && (
                      <span className="text-[11px] text-neutral-400 line-through tabular-nums">
                        {formatToman(product.oldPrice)}
                      </span>
                    )}
                    <span className="text-sm font-bold text-[#111827] dark:text-white tabular-nums">
                      {formatToman(product.price)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onAddToCart(product, 1)}
                    className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0B0E11] text-white dark:bg-[#2DBDB6] dark:text-[#090C0E] hover:bg-[#B1005D] dark:hover:bg-[#3BD1C9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    افزودن به سبد
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Product Detail Modal (PDP) */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdp-title"
          onClick={() => onSelectProduct(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#12151B] border border-neutral-200 dark:border-neutral-800 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800">
              <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                {selectedProduct.categoryLabel} · {selectedProduct.stockLabel}
              </span>
              <button
                type="button"
                onClick={() => onSelectProduct(null)}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                aria-label="بستن جزئیات محصول"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 p-6 sm:p-8">
              <div className="md:col-span-5">
                <div className="aspect-[3/4] rounded-xl overflow-hidden bg-[#EFECE6] dark:bg-[#1A1D24]">
                  {selectedProduct.image ? (
                    <MediaFallback
                      src={selectedProduct.image}
                      alt={selectedProduct.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <BookCoverArt
                      title={selectedProduct.title}
                      subtitle={selectedProduct.coverSubtitle}
                      edition={selectedProduct.coverEdition}
                      variant={selectedProduct.coverVariant}
                    />
                  )}
                </div>
              </div>

              <div className="md:col-span-7 flex flex-col justify-between">
                <div>
                  <h2 id="pdp-title" className="text-2xl font-extrabold text-[#111827] dark:text-white leading-snug">
                    {selectedProduct.title}
                  </h2>
                  <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
                    {selectedProduct.authorOrMaker}
                  </p>

                  <p className="mt-5 text-sm leading-8 text-neutral-700 dark:text-neutral-300">
                    {selectedProduct.synopsis}
                  </p>

                  <dl className="mt-6 divide-y divide-neutral-200 dark:divide-neutral-800 border-y border-neutral-200 dark:border-neutral-800 text-sm">
                    {selectedProduct.specs.map((spec) => (
                      <div key={spec.label} className="py-2.5 flex items-center justify-between gap-4">
                        <dt className="text-neutral-500 dark:text-neutral-400">{spec.label}</dt>
                        <dd className="font-medium text-[#111827] dark:text-neutral-100 text-left tabular-nums">
                          {spec.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="mt-7 pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    {selectedProduct.oldPrice && (
                      <span className="block text-xs text-neutral-400 line-through tabular-nums">
                        {formatToman(selectedProduct.oldPrice)}
                      </span>
                    )}
                    <span className="text-xl font-extrabold text-[#111827] dark:text-white tabular-nums">
                      {formatToman(selectedProduct.price * pdpQty)}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="inline-flex items-center border border-neutral-300 dark:border-neutral-700 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setPdpQty((q) => Math.max(1, q - 1))}
                        className="p-2.5 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                        aria-label="کاهش تعداد"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-9 text-center text-sm font-bold tabular-nums text-[#111827] dark:text-white">
                        {toPersianDigits(pdpQty)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPdpQty((q) => Math.min(selectedProduct.stock, q + 1))}
                        className="p-2.5 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                        aria-label="افزایش تعداد"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onAddToCart(selectedProduct, pdpQty);
                        onSelectProduct(null);
                      }}
                      className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#B1005D] text-white dark:bg-[#2DBDB6] dark:text-[#090C0E] text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>افزودن به سبد خرید</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
