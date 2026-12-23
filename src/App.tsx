import { useEffect, useState } from "react";
import { INITIAL_ARTICLES } from "./data/articles";
import { PRODUCTS } from "./data/products";
import type { Article, CartItem, CategoryId, OrderRecord, Product, RouteView } from "./types";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";
import { HomeView } from "./components/HomeView";
import { CategoryView } from "./components/CategoryView";
import { ArticleReaderView } from "./components/ArticleReaderView";
import { StoreView } from "./components/StoreView";
import { CartDrawer } from "./components/CartDrawer";
import { CheckoutModal } from "./components/CheckoutModal";
import { TranslatorStudioView } from "./components/TranslatorStudioView";

const STORAGE_KEYS = {
  theme: "viragostar_theme",
  cart: "viragostar_cart",
  orders: "viragostar_orders",
  bookmarks: "viragostar_bookmarks",
  translations: "viragostar_translations",
};

const LEGACY_CATEGORY_MAP: Record<string, CategoryId> = {
  ai: "world-tech",
  it: "world-tech",
  datacenter: "datacenter-network",
  business: "management",
  growth: "personal-growth",
};

const VALID_CATEGORIES = new Set<CategoryId>([
  "iran-tech",
  "world-tech",
  "datacenter-network",
  "management",
  "personal-growth",
  "caricature",
  "entertainment",
  "editorial",
  "editors-pick",
  "success-story",
]);

function normalizeSavedTranslations(items: Article[]): Article[] {
  return items.map((item) => {
    if (VALID_CATEGORIES.has(item.category)) return item;
    const mapped = LEGACY_CATEGORY_MAP[String(item.category)] ?? "world-tech";
    return { ...item, category: mapped };
  });
}

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [route, setRoute] = useState<RouteView>("home");
  const [previousRoute, setPreviousRoute] = useState<RouteView>("home");
  const [selectedCategory, setSelectedCategory] = useState<"all" | CategoryId>("all");
  const [activeArticleId, setActiveArticleId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.theme) === "dark";
    } catch {
      return false;
    }
  });

  const [translatedArticles, setTranslatedArticles] = useState<Article[]>(() =>
    normalizeSavedTranslations(readJsonStorage<Article[]>(STORAGE_KEYS.translations, []))
  );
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

  const allArticles = [...translatedArticles, ...INITIAL_ARTICLES];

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

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.translations, JSON.stringify(translatedArticles));
    } catch {
      // Ignore storage errors
    }
  }, [translatedArticles]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  };

  const navigate = (next: RouteView) => {
    if (next === "tech" || next === "business") {
      setSelectedCategory("all");
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenCategory = (cat: CategoryId) => {
    setSelectedCategory(cat);
    setRoute("category");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenArticle = (article: Article) => {
    if (route !== "article") setPreviousRoute(route);
    setActiveArticleId(article.id);
    setRoute("article");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleAddToCart = (product: Product, quantity = 1) => {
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
    const product = PRODUCTS.find((p) => p.id === productId);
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
  };

  const handlePublishTranslation = (article: Article) => {
    setTranslatedArticles((prev) => [article, ...prev]);
    showToast("مقاله ترجمه‌شده در صفحه نخست ویراگستر منتشر شد.");
  };

  const handleDeleteTranslation = (id: string) => {
    setTranslatedArticles((prev) => prev.filter((a) => a.id !== id));
    if (activeArticleId === id) {
      setActiveArticleId(null);
      setRoute("translator");
    }
  };

  const activeArticle =
    allArticles.find((a) => a.id === activeArticleId) ?? allArticles[0];
  const relatedArticles = allArticles.filter((a) => a.id !== activeArticle?.id);
  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0A0B0E] dark:bg-[#090C0E] dark:text-[#F4F6F6]">
      <Header
        activeRoute={route}
        activeCategory={selectedCategory}
        onNavigate={navigate}
        onOpenCategory={handleOpenCategory}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {route === "home" && (
          <HomeView
            articles={allArticles}
            products={PRODUCTS}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((v) => !v)}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onOpenArticle={handleOpenArticle}
            onOpenCategory={handleOpenCategory}
            onNavigate={navigate}
            onSelectProduct={(product) => {
              setSelectedProduct(product);
              setRoute("store");
            }}
            onAddToCart={(product) => handleAddToCart(product, 1)}
          />
        )}

        {(route === "tech" || route === "business" || route === "category") && (
          <CategoryView
            mode={route === "category" ? "all" : route}
            initialCategory={selectedCategory}
            articles={allArticles}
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
            products={PRODUCTS}
            selectedProduct={selectedProduct}
            onSelectProduct={setSelectedProduct}
            onAddToCart={handleAddToCart}
            orders={orders}
          />
        )}

        {route === "translator" && (
          <TranslatorStudioView
            publishedTranslations={translatedArticles}
            onPublishArticle={handlePublishTranslation}
            onDeleteTranslation={handleDeleteTranslation}
            onOpenArticle={handleOpenArticle}
          />
        )}
      </main>

      <Footer onNavigate={navigate} onOpenCategory={handleOpenCategory} />

      <CartDrawer
        open={cartOpen}
        items={cart}
        products={PRODUCTS}
        discountCode={discountCode}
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
