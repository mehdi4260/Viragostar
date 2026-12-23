import { useState } from "react";
import { Menu, X } from "lucide-react";
import type { RouteView } from "../types";
import { toPersianDigits } from "../utils/format";

interface HeaderProps {
  activeRoute: RouteView;
  onNavigate: (route: RouteView) => void;
  cartCount: number;
  onOpenCart: () => void;
}

const NAV_ITEMS: Array<{ route: RouteView; label: string }> = [
  { route: "home", label: "صفحه نخست" },
  { route: "tech", label: "فناوری و هوش" },
  { route: "business", label: "کسب‌وکار" },
  { route: "store", label: "فروشگاه کتاب" },
  { route: "translator", label: "مترجم هوشمند" },
];

export function Header({ activeRoute, onNavigate, cartCount, onOpenCart }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (route: RouteView) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#090C0E]/95 backdrop-blur-md border-b border-neutral-200 dark:border-neutral-800">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Official ViraGostar brand logo */}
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

        {/* Zone 2: 5 crisp single-line text nav links */}
        <nav
          className="hidden md:flex items-center gap-8 text-[14px] font-semibold text-neutral-600 dark:text-neutral-300"
          aria-label="منوی اصلی"
        >
          {NAV_ITEMS.map((item) => {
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
                    className="absolute inset-x-0 -bottom-[20px] h-[3px] bg-gradient-to-l from-[#B1005D] to-[#2DBDB6]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-2 shrink-0">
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
            className="md:hidden p-2 rounded-md text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            aria-label="باز کردن منو"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          className="md:hidden border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0D1013] px-4 py-3 flex flex-col gap-1"
          aria-label="منوی موبایل"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`text-right px-3 py-2.5 rounded-md text-sm font-semibold transition-colors ${
                  isActive
                    ? "bg-[#B1005D]/10 text-[#B1005D] dark:bg-[#2DBDB6]/15 dark:text-[#3BD1C9]"
                    : "text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
