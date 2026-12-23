import { useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";
import type { CategoryId, RouteView } from "../types";
import { ALL_CATEGORIES, CATEGORY_LABELS, toPersianDigits } from "../utils/format";

interface HeaderProps {
  activeRoute: RouteView;
  activeCategory?: "all" | CategoryId;
  onNavigate: (route: RouteView) => void;
  onOpenCategory: (category: CategoryId) => void;
  cartCount: number;
  onOpenCart: () => void;
}

interface MenuGroup {
  id: "news" | "articles" | "magazine";
  label: string;
  categories: CategoryId[];
}

const MENU_GROUPS: MenuGroup[] = [
  {
    id: "news",
    label: "اخبار فناوری",
    categories: ["iran-tech", "world-tech"],
  },
  {
    id: "articles",
    label: "مقالات تخصصی",
    categories: ["datacenter-network", "management", "personal-growth"],
  },
  {
    id: "magazine",
    label: "مجله و سرگرمی",
    categories: ["editorial", "editors-pick", "success-story", "caricature", "entertainment"],
  },
];

export function Header({
  activeRoute,
  activeCategory,
  onNavigate,
  onOpenCategory,
  cartCount,
  onOpenCart,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<MenuGroup["id"] | null>(null);
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenDropdown(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const isGroupActive = (group: MenuGroup) =>
    activeRoute === "category" &&
    !!activeCategory &&
    activeCategory !== "all" &&
    group.categories.includes(activeCategory);

  const handleNav = (route: RouteView) => {
    onNavigate(route);
    setOpenDropdown(null);
    setMobileOpen(false);
  };

  const handleCategory = (catId: CategoryId) => {
    onOpenCategory(catId);
    setOpenDropdown(null);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#090C0E]/95 backdrop-blur-md border-b border-neutral-200 dark:border-neutral-800">
      {/* Primary navigation row */}
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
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

        {/* Zone 2: Structured main menu with category dropdowns */}
        <nav
          ref={navRef}
          className="hidden lg:flex items-center gap-6 text-[14px] font-semibold text-neutral-700 dark:text-neutral-200"
          aria-label="منوی اصلی"
        >
          <button
            type="button"
            onClick={() => handleNav("home")}
            className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeRoute === "home" || activeRoute === "article"
                ? "text-[#B1005D] dark:text-[#3BD1C9]"
                : "hover:text-[#B1005D] dark:hover:text-[#3BD1C9]"
            }`}
          >
            صفحه نخست
            {(activeRoute === "home" || activeRoute === "article") && (
              <span
                className="absolute inset-x-0 -bottom-[19px] h-[3px] bg-gradient-to-l from-[#B1005D] to-[#2DBDB6]"
                aria-hidden="true"
              />
            )}
          </button>

          {MENU_GROUPS.map((group) => {
            const isActive = isGroupActive(group);
            const isOpen = openDropdown === group.id;
            return (
              <div
                key={group.id}
                className="relative"
                onMouseEnter={() => setOpenDropdown(group.id)}
                onMouseLeave={() => setOpenDropdown((curr) => (curr === group.id ? null : curr))}
              >
                <button
                  type="button"
                  onClick={() => setOpenDropdown((curr) => (curr === group.id ? null : group.id))}
                  aria-expanded={isOpen}
                  aria-haspopup="menu"
                  className={`relative inline-flex items-center gap-1 py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isActive || isOpen
                      ? "text-[#B1005D] dark:text-[#3BD1C9]"
                      : "hover:text-[#B1005D] dark:hover:text-[#3BD1C9]"
                  }`}
                >
                  {group.label}
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  />
                  {isActive && (
                    <span
                      className="absolute inset-x-0 -bottom-[19px] h-[3px] bg-gradient-to-l from-[#B1005D] to-[#2DBDB6]"
                      aria-hidden="true"
                    />
                  )}
                </button>

                {isOpen && (
                  <div
                    role="menu"
                    className="absolute top-full right-0 pt-2.5 z-50 min-w-[260px]"
                  >
                    <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111519] shadow-xl py-2">
                      {group.categories.map((catId) => {
                        const isCatActive =
                          activeRoute === "category" && activeCategory === catId;
                        return (
                          <button
                            key={catId}
                            type="button"
                            role="menuitem"
                            onClick={() => handleCategory(catId)}
                            className={`w-full text-right px-4 py-2.5 text-[13px] font-semibold transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                              isCatActive
                                ? "bg-[#B1005D]/8 text-[#B1005D] dark:bg-[#2DBDB6]/15 dark:text-[#3BD1C9]"
                                : "text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800/80 hover:text-[#B1005D] dark:hover:text-[#3BD1C9]"
                            }`}
                          >
                            <span>{CATEGORY_LABELS[catId]}</span>
                            {isCatActive && (
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-[#B1005D] dark:bg-[#3BD1C9] shrink-0"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => handleNav("store")}
            className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeRoute === "store"
                ? "text-[#B1005D] dark:text-[#3BD1C9]"
                : "hover:text-[#B1005D] dark:hover:text-[#3BD1C9]"
            }`}
          >
            فروشگاه کتاب
            {activeRoute === "store" && (
              <span
                className="absolute inset-x-0 -bottom-[19px] h-[3px] bg-gradient-to-l from-[#B1005D] to-[#2DBDB6]"
                aria-hidden="true"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => handleNav("translator")}
            className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeRoute === "translator"
                ? "text-[#B1005D] dark:text-[#3BD1C9]"
                : "hover:text-[#B1005D] dark:hover:text-[#3BD1C9]"
            }`}
          >
            مترجم هوشمند
            {activeRoute === "translator" && (
              <span
                className="absolute inset-x-0 -bottom-[19px] h-[3px] bg-gradient-to-l from-[#B1005D] to-[#2DBDB6]"
                aria-hidden="true"
              />
            )}
          </button>
        </nav>

        {/* Zone 3: Cart CTA + mobile toggle */}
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
            className="lg:hidden p-2 rounded-md text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            aria-label="باز کردن منو"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Persistent secondary main-menu bar displaying all 10 official categories */}
      <div className="border-t border-neutral-200/80 dark:border-neutral-800/80 bg-[#F9FAFA] dark:bg-[#0D1013]">
        <nav
          aria-label="دسته‌بندی‌های نشریه"
          className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-5 overflow-x-auto no-scrollbar h-10"
        >
          {ALL_CATEGORIES.map((catId) => {
            const isActive = activeRoute === "category" && activeCategory === catId;
            return (
              <button
                key={catId}
                type="button"
                onClick={() => handleCategory(catId)}
                className={`relative h-full inline-flex items-center text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isActive
                    ? "text-[#B1005D] dark:text-[#3BD1C9]"
                    : "text-neutral-600 dark:text-neutral-300 hover:text-[#B1005D] dark:hover:text-[#3BD1C9]"
                }`}
              >
                {CATEGORY_LABELS[catId]}
                {isActive && (
                  <span
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#B1005D] dark:bg-[#3BD1C9]"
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
          className="lg:hidden border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0D1013] px-4 py-4 flex flex-col gap-4 max-h-[75vh] overflow-y-auto"
          aria-label="منوی موبایل"
        >
          <div className="flex flex-col gap-1">
            {[
              { route: "home" as RouteView, label: "صفحه نخست" },
              { route: "store" as RouteView, label: "فروشگاه کتاب" },
              { route: "translator" as RouteView, label: "مترجم هوشمند" },
            ].map((item) => {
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
          </div>

          <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3 flex flex-col gap-3">
            {MENU_GROUPS.map((group) => (
              <div key={group.id}>
                <p className="px-3 pb-1.5 text-[11px] font-bold text-neutral-400 dark:text-neutral-500">
                  {group.label}
                </p>
                <div className="flex flex-col gap-0.5">
                  {group.categories.map((catId) => {
                    const isCatActive =
                      activeRoute === "category" && activeCategory === catId;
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
              </div>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
