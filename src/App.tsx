import { useCallback, useEffect, useState } from "react";
import { INITIAL_ARTICLES } from "./data/articles";
import { PRODUCTS as INITIAL_PRODUCTS } from "./data/products";
import type { Article, CartItem, CategoryId, OrderRecord, Product, RouteView, SiteSettings } from "./types";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";
import { HomeView } from "./components/HomeView";
import { CategoryView } from "./components/CategoryView";
import { ArticleReaderView } from "./components/ArticleReaderView";
import { StoreView } from "./components/StoreView";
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

  // Live backend-hydrated data (with initial bundled fallback for fast paint)
  const [articles, setArticles] = useState<Article[]>(INITIAL_ARTICLES);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [settings, setSettings] = useState<SiteSettings | undefined>(undefined);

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

  const fetchBootstrap = useCallback(async () => {
    try {
      const res = await fetch("/api/bootstrap");
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.articles)) setArticles(data.articles);
      if (Array.isArray(data.products)) setProducts(data.products);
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

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  };

  const navigate = (next: RouteView) => {
    if (next === "category") {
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

  const activeArticle =
    articles.find((a) => a.id === activeArticleId) ?? articles[0];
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
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {route === "home" && (
          <HomeView
            articles={articles}
            products={products}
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
            selectedProduct={selectedProduct}
            onSelectProduct={setSelectedProduct}
            onAddToCart={handleAddToCart}
            orders={orders}
          />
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
