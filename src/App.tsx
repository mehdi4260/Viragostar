import { useCallback, useEffect, useState } from "react";
import { INITIAL_ARTICLES } from "./data/articles";
import { PRODUCTS as INITIAL_PRODUCTS } from "./data/products";
import { DEFAULT_AD_BANNERS } from "./data/defaultBanners";
import type { AdBanner, Article, CartItem, CategoryId, OrderRecord, Product, RouteView, SiteSettings } from "./types";
import { ALL_CATEGORIES, CATEGORY_LABELS } from "./utils/format";
import { applySeo } from "./utils/seo";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";
import { HomeView } from "./components/HomeView";
import { CategoryView } from "./components/CategoryView";
import { ArticleReaderView } from "./components/ArticleReaderView";
import { StoreView, type StoreFilterId } from "./components/StoreView";
import { BookmarksView } from "./components/BookmarksView";
import { OrderTrackingView } from "./components/OrderTrackingView";
import { ContactView } from "./components/ContactView";
import { CartDrawer } from "./components/CartDrawer";
import { CheckoutModal } from "./components/CheckoutModal";
import { AdminPanelView } from "./components/AdminPanelView";

const STORAGE_KEYS = {
  theme: "viragostar_theme",
  cart: "viragostar_cart",
  orders: "viragostar_orders",
  bookmarks: "viragostar_bookmarks",
};

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

interface ParsedLocation {
  route: RouteView;
  category: "all" | CategoryId;
  articleId: string | null;
}

function parseLocationPath(pathname: string): ParsedLocation {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/admin") {
    return { route: "admin", category: "all", articleId: null };
  }
  if (clean === "/store") {
    return { route: "store", category: "all", articleId: null };
  }
  if (clean === "/saved") {
    return { route: "saved", category: "all", articleId: null };
  }
  if (clean === "/track") {
    return { route: "track", category: "all", articleId: null };
  }
  if (clean === "/contact") {
    return { route: "contact", category: "all", articleId: null };
  }
  if (clean.startsWith("/category/")) {
    const raw = decodeURIComponent(clean.slice("/category/".length));
    if (raw === "all" || ALL_CATEGORIES.includes(raw as CategoryId)) {
      return { route: "category", category: raw as "all" | CategoryId, articleId: null };
    }
    return { route: "category", category: "all", articleId: null };
  }
  if (clean.startsWith("/article/")) {
    const id = decodeURIComponent(clean.slice("/article/".length));
    if (id) {
      return { route: "article", category: "all", articleId: id };
    }
  }
  return { route: "home", category: "all", articleId: null };
}

function buildLocationPath(route: RouteView, category: "all" | CategoryId, articleId: string | null): string {
  switch (route) {
    case "admin":
      return "/admin";
    case "store":
      return "/store";
    case "saved":
      return "/saved";
    case "track":
      return "/track";
    case "contact":
      return "/contact";
    case "category":
      return `/category/${encodeURIComponent(category)}`;
    case "article":
      return articleId ? `/article/${encodeURIComponent(articleId)}` : "/";
    case "home":
    default:
      return "/";
  }
}

export default function App() {
  const initialLoc =
    typeof window !== "undefined"
      ? parseLocationPath(window.location.pathname)
      : { route: "home" as RouteView, category: "all" as const, articleId: null };

  const [route, setRoute] = useState<RouteView>(initialLoc.route);
  const [previousRoute, setPreviousRoute] = useState<RouteView>("home");
  const [selectedCategory, setSelectedCategory] = useState<"all" | CategoryId>(initialLoc.category);
  const [activeArticleId, setActiveArticleId] = useState<string | null>(initialLoc.articleId);
  const [searchQuery, setSearchQuery] = useState("");
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.theme) === "dark";
    } catch {
      return false;
    }
  });

  // Live backend-hydrated data (with initial bundled fallback for fast paint)
  const [articles, setArticles] = useState<Article[]>(INITIAL_ARTICLES);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [banners, setBanners] = useState<AdBanner[]>(DEFAULT_AD_BANNERS);
  const [settings, setSettings] = useState<SiteSettings | undefined>(undefined);
  const [storeFilter, setStoreFilter] = useState<StoreFilterId>("all");

  const [cart, setCart] = useState<CartItem[]>(() =>
    readJsonStorage<CartItem[]>(STORAGE_KEYS.cart, [])
  );
  const [orders, setOrders] = useState<OrderRecord[]>(() =>
    readJsonStorage<OrderRecord[]>(STORAGE_KEYS.orders, [])
  );
  const [bookmarks, setBookmarks] = useState<string[]>(() =>
    readJsonStorage<string[]>(STORAGE_KEYS.bookmarks, [])
  );

  const [discountCode, setDiscountCode] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const pushPath = useCallback(
    (nextRoute: RouteView, nextCategory: "all" | CategoryId, nextArticleId: string | null) => {
      try {
        const target = buildLocationPath(nextRoute, nextCategory, nextArticleId);
        if (window.location.pathname !== target) {
          window.history.pushState({}, "", target);
        }
      } catch {
        // Ignore History API errors inside restricted contexts
      }
    },
    []
  );

  // Sync browser Back/Forward buttons
  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseLocationPath(window.location.pathname);
      setRoute(parsed.route);
      setSelectedCategory(parsed.category);
      setActiveArticleId(parsed.articleId);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const fetchBootstrap = useCallback(async () => {
    try {
      const res = await fetch("/api/bootstrap");
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.articles)) setArticles(data.articles);
      if (Array.isArray(data.products)) setProducts(data.products);
      if (Array.isArray(data.banners) && data.banners.length > 0) setBanners(data.banners);
      if (data.settings) setSettings(data.settings);
    } catch {
      // Keep bundled fallback data if server unreachable
    }
  }, []);

  useEffect(() => {
    fetchBootstrap();
  }, [fetchBootstrap]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, darkMode ? "dark" : "light");
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(cart));
    } catch {
      // Ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));
    } catch {
      // Ignore storage errors
    }
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.bookmarks, JSON.stringify(bookmarks));
    } catch {
      // Ignore storage errors
    }
  }, [bookmarks]);

  const activeArticle =
    articles.find((a) => a.id === activeArticleId) ?? articles[0];

  // Dynamic SEO, OpenGraph, Twitter Cards & Schema.org JSON-LD per route
  useEffect(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const siteName = settings?.siteTitle || "نشریه ویراگستر";

    if (route === "article" && activeArticle) {
      applySeo({
        title: `${activeArticle.title} | ${siteName}`,
        description: activeArticle.summary || activeArticle.subtitle,
        path: `/article/${encodeURIComponent(activeArticle.id)}`,
        image: activeArticle.image || "/assets/aistudio/ViraGostar_Logo_618e4b9b.png",
        type: "article",
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "NewsArticle",
          headline: activeArticle.title,
          description: activeArticle.summary || activeArticle.subtitle,
          author: { "@type": "Person", name: activeArticle.author },
          publisher: {
            "@type": "Organization",
            name: siteName,
            logo: {
              "@type": "ImageObject",
              url: `${origin}/assets/aistudio/ViraGostar_Logo_618e4b9b.png`,
            },
          },
          image: activeArticle.image ? [activeArticle.image] : undefined,
          mainEntityOfPage: `${origin}/article/${encodeURIComponent(activeArticle.id)}`,
          articleSection: CATEGORY_LABELS[activeArticle.category],
        },
      });
      return;
    }

    if (route === "category") {
      const catLabel =
        selectedCategory === "all" ? "همه مطالب" : CATEGORY_LABELS[selectedCategory];
      applySeo({
        title: `${catLabel} | ${siteName}`,
        description: `آخرین مقالات، گزارش‌ها و تحلیل‌های تخصصی در بخش ${catLabel} در ${siteName}.`,
        path: `/category/${encodeURIComponent(selectedCategory)}`,
      });
      return;
    }

    if (route === "store") {
      applySeo({
        title: `فروشگاه کتاب | ${siteName}`,
        description: `خرید آنلاین کتاب‌های منتخب فناوری، هوش مصنوعی، دیتاسنتر و مدیریت از فروشگاه ${siteName}.`,
        path: "/store",
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "Store",
          name: `فروشگاه کتاب ${siteName}`,
          url: `${origin}/store`,
        },
      });
      return;
    }

    if (route === "saved") {
      applySeo({
        title: `مطالب نشان‌شده من | ${siteName}`,
        description: `فهرست مقالاتی که برای مطالعه بعدی در ${siteName} ذخیره کرده‌اید.`,
        path: "/saved",
      });
      return;
    }

    if (route === "track") {
      applySeo({
        title: `پیگیری سفارش | ${siteName}`,
        description: `استعلام زنده وضعیت پردازش و ارسال سفارش‌های فروشگاه کتاب ${siteName}.`,
        path: "/track",
      });
      return;
    }

    if (route === "contact") {
      applySeo({
        title: `تماس با ما | ${siteName}`,
        description: `ارتباط با تحریریه، واحد تبلیغات و فروشگاه کتاب ${siteName}.`,
        path: "/contact",
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "ContactPage",
          name: `تماس با ${siteName}`,
          url: `${origin}/contact`,
        },
      });
      return;
    }

    if (route === "admin") {
      applySeo({
        title: `پنل مدیریت | ${siteName}`,
        description: `کنترل‌پنل مدیریت محتوا و فروشگاه ${siteName}.`,
        path: "/admin",
      });
      return;
    }

    applySeo({
      title: `${siteName} | فناوری اطلاعات، دیتاسنتر، هوش مصنوعی و فروشگاه کتاب`,
      description:
        settings?.tagline ||
        "نشریه تخصصی فناوری اطلاعات، دیتاسنتر و شبکه، هوش مصنوعی، مدیریت کسب‌وکار و توسعه فردی به همراه فروشگاه کتاب‌های منتخب.",
      path: "/",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "NewsMediaOrganization",
        name: siteName,
        url: `${origin}/`,
        logo: `${origin}/assets/aistudio/ViraGostar_Logo_618e4b9b.png`,
      },
    });
  }, [route, selectedCategory, activeArticle, settings]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  };

  const navigate = (next: RouteView) => {
    const nextCat = next === "category" ? "all" : selectedCategory;
    if (next === "category") {
      setSelectedCategory("all");
    }
    setRoute(next);
    pushPath(next, nextCat, next === "article" ? activeArticleId : null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenCategory = (cat: CategoryId) => {
    setSelectedCategory(cat);
    setRoute("category");
    pushPath("category", cat, null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenArticle = (article: Article) => {
    if (route !== "article") setPreviousRoute(route);
    setActiveArticleId(article.id);
    setRoute("article");
    pushPath("article", selectedCategory, article.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenStoreFilter = (filter: StoreFilterId) => {
    setStoreFilter(filter);
    setSelectedProduct(null);
    setRoute("store");
    pushPath("store", selectedCategory, null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleNavigatePath = (rawPath: string) => {
    const clean = rawPath.split("?")[0];
    const parsed = parseLocationPath(clean);
    if (parsed.route === "store") {
      setStoreFilter("all");
      setSelectedProduct(null);
    }
    setSelectedCategory(parsed.category);
    setActiveArticleId(parsed.articleId);
    setRoute(parsed.route);
    pushPath(parsed.route, parsed.category, parsed.articleId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleAddToCart = (product: Product, quantity = 1) => {
    if (product.stock <= 0) {
      showToast("موجودی این کالا به اتمام رسیده است.");
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id
            ? { ...i, quantity: Math.min(product.stock, i.quantity + quantity) }
            : i
        );
      }
      return [...prev, { productId: product.id, quantity: Math.min(product.stock, quantity) }];
    });
    showToast(`«${product.title}» به سبد خرید اضافه شد.`);
  };

  const handleUpdateCartQty = (productId: string, delta: number) => {
    const product = products.find((p) => p.id === productId);
    const maxStock = product?.stock ?? 20;
    setCart((prev) =>
      prev
        .map((i) =>
          i.productId === productId ? { ...i, quantity: Math.min(maxStock, i.quantity + delta) } : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const handleRemoveFromCart = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  };

  const handleToggleBookmark = (id: string) => {
    setBookmarks((prev) =>
      prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id]
    );
  };

  const handleOrderComplete = (order: OrderRecord) => {
    setOrders((prev) => [order, ...prev]);
    setCart([]);
    setDiscountCode("");
    // Refresh live stock counts from backend
    fetchBootstrap();
  };

  if (route === "admin") {
    return (
      <AdminPanelView
        onBackToSite={() => navigate("home")}
        onDataChanged={fetchBootstrap}
      />
    );
  }

  const relatedArticles = articles.filter((a) => a.id !== activeArticle?.id);
  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0A0B0E] dark:bg-[#090C0E] dark:text-[#F4F6F6]">
      {settings?.announcement && (
        <div className="bg-[#B1005D] text-white text-xs font-semibold py-2 px-4 text-center">
          {settings.announcement}
        </div>
      )}

      <Header
        activeRoute={route}
        activeCategory={selectedCategory}
        onNavigate={navigate}
        onOpenCategory={handleOpenCategory}
        cartCount={cartCount}
        bookmarkCount={bookmarks.length}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {route === "home" && (
          <HomeView
            articles={articles}
            products={products}
            banners={banners}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((v) => !v)}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onOpenArticle={handleOpenArticle}
            onOpenCategory={handleOpenCategory}
            onNavigate={navigate}
            onNavigatePath={handleNavigatePath}
            onOpenStoreFilter={handleOpenStoreFilter}
            onSelectProduct={(product) => {
              setSelectedProduct(product);
              setRoute("store");
              pushPath("store", selectedCategory, null);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onAddToCart={(product) => handleAddToCart(product, 1)}
          />
        )}

        {route === "category" && (
          <CategoryView
            initialCategory={selectedCategory}
            articles={articles}
            onOpenArticle={handleOpenArticle}
          />
        )}

        {route === "article" && activeArticle && (
          <ArticleReaderView
            article={activeArticle}
            relatedArticles={relatedArticles}
            isBookmarked={bookmarks.includes(activeArticle.id)}
            onToggleBookmark={handleToggleBookmark}
            onBack={() => navigate(previousRoute)}
            onOpenArticle={handleOpenArticle}
          />
        )}

        {route === "store" && (
          <StoreView
            products={products}
            initialFilter={storeFilter}
            selectedProduct={selectedProduct}
            onSelectProduct={setSelectedProduct}
            onAddToCart={handleAddToCart}
            orders={orders}
          />
        )}

        {route === "saved" && (
          <BookmarksView
            articles={articles}
            bookmarkedIds={bookmarks}
            onOpenArticle={handleOpenArticle}
            onToggleBookmark={handleToggleBookmark}
            onGoHome={() => navigate("home")}
          />
        )}

        {route === "track" && (
          <OrderTrackingView recentOrders={orders} />
        )}

        {route === "contact" && (
          <ContactView settings={settings} />
        )}
      </main>

      <Footer settings={settings} onNavigate={navigate} onOpenCategory={handleOpenCategory} />

      <CartDrawer
        open={cartOpen}
        items={cart}
        products={products}
        discountCode={discountCode}
        freeShippingThreshold={settings?.freeShippingThreshold}
        onDiscountCodeChange={setDiscountCode}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemove={handleRemoveFromCart}
        onProceedToCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        items={cart}
        discountCode={discountCode}
        expressShippingCost={settings?.expressShippingCost}
        courierShippingCost={settings?.courierShippingCost}
        onClose={() => setCheckoutOpen(false)}
        onOrderComplete={handleOrderComplete}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl bg-[#111827] text-white dark:bg-neutral-100 dark:text-[#111827] text-sm font-medium shadow-xl whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
