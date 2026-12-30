import { useEffect, useState } from "react";
import { Bookmark, Menu, PackageSearch, X } from "lucide-react";
import type { CategoryId, RouteView } from "../types";
import { ALL_CATEGORIES, CATEGORY_LABELS, toPersianDigits } from "../utils/format";

interface HeaderProps {
  activeRoute: RouteView;
  activeCategory?: "all" | CategoryId;
  onNavigate: (route: RouteView) => void;
  onOpenCategory: (category: CategoryId) => void;
  cartCount: number;
  bookmarkCount?: number;
  onOpenCart: () => void;
}

const PRIMARY_LINKS: Array<{ route: RouteView; label: string }> = [
  { route: "home", label: "صفحه نخست" },
  { route: "store", label: "فروشگاه کتاب" },
  { route: "contact", label: "تماس با ما" },
];

export function Header({
  activeRoute,
  activeCategory,
  onNavigate,
  onOpenCategory,
  cartCount,
  bookmarkCount = 0,
  onOpenCart,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleNav = (route: RouteView) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  const handleCategory = (catId: CategoryId) => {
    onOpenCategory(catId);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#090C0E]/95 backdrop-blur-md border-b border-neutral-200 dark:border-neutral-800">
      {/* Row 1: Official logo, primary pages, and cart action */}
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        <button
          type="button"
          onClick={() => handleNav("home")}
          className="inline-flex items-center shrink-0 cursor-pointer rounded-md bg-transparent dark:bg-white dark:px-2.5 dark:py-1 transition-transform duration-150 hover:opacity-90"
          aria-label="صفحه نخست ویراگستر"
        >
          <img
            src="/assets/aistudio/ViraGostar_Logo_618e4b9b.png"
            alt="لوگوی نشریه ویراگستر"
            className="h-8 sm:h-9 w-auto object-contain block"
          />
        </button>

        <nav
          className="hidden md:flex items-center gap-8 text-[14px] font-semibold text-neutral-700 dark:text-neutral-200"
          aria-label="بخش‌های اصلی سایت"
        >
          {PRIMARY_LINKS.map((item) => {
            const isActive =
              activeRoute === item.route || (activeRoute === "article" && item.route === "home");
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isActive
                    ? "text-[#B1005D] dark:text-[#3BD1C9]"
                    : "hover:text-[#B1005D] dark:hover:text-[#3BD1C9]"
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    className="absolute inset-x-0 -bottom-[19px] h-[3px] bg-gradient-to-l from-[#B1005D] to-[#2DBDB6]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleNav("track")}
            className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeRoute === "track"
                ? "bg-[#2DBDB6]/15 text-[#14827C] dark:text-[#3BD1C9]"
                : "text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            }`}
            title="پیگیری سفارش"
            aria-label="پیگیری سفارش"
          >
            <PackageSearch className="w-4 h-4" />
            <span className="hidden lg:inline">پیگیری سفارش</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav("saved")}
            className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeRoute === "saved"
                ? "bg-[#B1005D]/10 text-[#B1005D] dark:bg-[#2DBDB6]/15 dark:text-[#3BD1C9]"
                : "text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            }`}
            title="مطالب نشان‌شده"
            aria-label="مطالب نشان‌شده"
          >
            <Bookmark className="w-4 h-4" />
            {bookmarkCount > 0 && (
              <span className="text-[11px] font-bold tabular-nums text-[#B1005D] dark:text-[#3BD1C9]">
                {toPersianDigits(bookmarkCount)}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className="px-4 py-2 text-xs sm:text-sm font-bold rounded-md bg-[#B1005D] text-white hover:bg-[#8E004A] dark:bg-[#2DBDB6] dark:text-[#090C0E] dark:hover:bg-[#3BD1C9] transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
          >
            {cartCount > 0 ? `سبد خرید (${toPersianDigits(cartCount)})` : "سبد خرید"}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-md text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            aria-label="باز کردن منو"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Row 2: Direct flat navigation for the exact 10 official categories */}
      <div className="border-t border-neutral-200/80 dark:border-neutral-800/80 bg-[#F9FAFA] dark:bg-[#0D1013]">
        <nav
          aria-label="دسته‌بندی‌های اصلی نشریه"
          className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-5 overflow-x-auto no-scrollbar h-11"
        >
          {ALL_CATEGORIES.map((catId) => {
            const isActive = activeRoute === "category" && activeCategory === catId;
            return (
              <button
                key={catId}
                type="button"
                onClick={() => handleCategory(catId)}
                className={`relative h-full inline-flex items-center text-[12.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isActive
                    ? "text-[#B1005D] dark:text-[#3BD1C9]"
                    : "text-neutral-700 dark:text-neutral-300 hover:text-[#B1005D] dark:hover:text-[#3BD1C9]"
                }`}
              >
                {CATEGORY_LABELS[catId]}
                {isActive && (
                  <span
                    className="absolute inset-x-0 bottom-0 h-[2.5px] bg-[#B1005D] dark:bg-[#3BD1C9]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <nav
          className="md:hidden border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0D1013] px-4 py-4 flex flex-col gap-3 max-h-[75vh] overflow-y-auto"
          aria-label="منوی موبایل"
        >
          <div className="flex flex-col gap-1">
            {PRIMARY_LINKS.map((item) => {
              const isActive = activeRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNav(item.route)}
                  className={`text-right px-3 py-2.5 rounded-md text-sm font-bold transition-colors cursor-pointer ${
                    isActive
                      ? "bg-[#B1005D]/10 text-[#B1005D] dark:bg-[#2DBDB6]/15 dark:text-[#3BD1C9]"
                      : "text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleNav("saved")}
              className={`text-right px-3 py-2.5 rounded-md text-sm font-bold transition-colors cursor-pointer flex items-center justify-between ${
                activeRoute === "saved"
                  ? "bg-[#B1005D]/10 text-[#B1005D] dark:bg-[#2DBDB6]/15 dark:text-[#3BD1C9]"
                  : "text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Bookmark className="w-4 h-4" />
                مطالب نشان‌شده
              </span>
              {bookmarkCount > 0 && (
                <span className="text-xs tabular-nums">{toPersianDigits(bookmarkCount)}</span>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleNav("track")}
              className={`text-right px-3 py-2.5 rounded-md text-sm font-bold transition-colors cursor-pointer flex items-center gap-2 ${
                activeRoute === "track"
                  ? "bg-[#B1005D]/10 text-[#B1005D] dark:bg-[#2DBDB6]/15 dark:text-[#3BD1C9]"
                  : "text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              }`}
            >
              <PackageSearch className="w-4 h-4" />
              پیگیری سفارش
            </button>
          </div>

          <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3 flex flex-col gap-0.5">
            <p className="px-3 pb-1.5 text-[11px] font-bold text-neutral-400 dark:text-neutral-500">
              دسته‌بندی‌ها
            </p>
            {ALL_CATEGORIES.map((catId) => {
              const isCatActive = activeRoute === "category" && activeCategory === catId;
              return (
                <button
                  key={catId}
                  type="button"
                  onClick={() => handleCategory(catId)}
                  className={`text-right px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                    isCatActive
                      ? "bg-[#B1005D]/10 text-[#B1005D] dark:bg-[#2DBDB6]/15 dark:text-[#3BD1C9]"
                      : "text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  }`}
                >
                  {CATEGORY_LABELS[catId]}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
