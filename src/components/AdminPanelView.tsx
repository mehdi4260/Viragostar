import { useCallback, useEffect, useState, FormEvent } from "react";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  FileDown,
  FileText,
  Inbox,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Megaphone,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { signInWithGoogle, logOut } from "../lib/firebase";
import { DEFAULT_AD_BANNERS } from "../data/defaultBanners";
import type {
  AdBanner,
  AdminRole,
  AdminUserPublic,
  Article,
  ArticleBlock,
  ArticleComment,
  AuditEntry,
  CategoryId,
  CommentStatus,
  ContactMessage,
  ContactMessageStatus,
  DiscountCode,
  NewsletterSubscriber,
  OrderRecord,
  OrderStatus,
  Product,
  ProductCategoryId,
  SiteSettings,
} from "../types";
import { ALL_CATEGORIES, CATEGORY_LABELS, formatToman, toPersianDigits } from "../utils/format";

interface AdminPanelViewProps {
  onBackToSite: () => void;
  onDataChanged: () => void;
}

type AdminTab =
  | "dashboard"
  | "articles"
  | "comments"
  | "banners"
  | "messages"
  | "products"
  | "orders"
  | "discounts"
  | "newsletter"
  | "users"
  | "settings"
  | "audit";

interface AuthStatus {
  envPasscodeConfigured: boolean;
  hasAdminUsers: boolean;
  setupRequired: boolean;
}

interface OverviewPayload {
  metrics: {
    totalArticles: number;
    publishedArticles: number;
    draftArticles: number;
    totalProducts: number;
    lowStockProducts: number;
    totalOrders: number;
    pendingOrders: number;
    totalRevenue: number;
    newsletterCount: number;
    activeDiscounts: number;
    adminUsersCount: number;
    pendingComments?: number;
    unreadMessages?: number;
  };
  categoryBreakdown: Record<string, number>;
  recentOrders: OrderRecord[];
  lowStockList: Product[];
}

const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: "مدیر ارشد (دسترسی کامل)",
  editor: "دبیر تحریریه",
  store_manager: "مدیر فروشگاه",
};

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  awaiting_payment: "در انتظار پرداخت",
  paid: "پرداخت‌شده",
  processing: "در حال آماده‌سازی",
  shipped: "ارسال‌شده",
  delivered: "تحویل‌داده‌شده",
  cancelled: "لغوشده",
  failed: "ناموفق",
};

const PRODUCT_CATEGORY_OPTIONS: Array<{ id: Exclude<ProductCategoryId, "all">; label: string }> = [
  { id: "tech-books", label: "کتاب‌های فناوری و هوش" },
  { id: "business-books", label: "کتاب‌های مدیریت کسب‌وکار" },
  { id: "growth-books", label: "کتاب‌های توسعه فردی" },
  { id: "cultural-goods", label: "کالاهای فرهنگی و نشریه چاپی" },
];

export function AdminPanelView({ onBackToSite, onDataChanged }: AdminPanelViewProps) {
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AdminUserPublic | null>(null);
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  // Setup & Login forms
  const [setupName, setSetupName] = useState("");
  const [setupEmail, setSetupEmail] = useState("");
  const [setupPassword, setSetupPassword] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Panel state
  const [activeTab, setActiveTab] = useState<AdminTab>("dashboard");
  const [panelError, setPanelError] = useState("");
  const [panelNotice, setPanelNotice] = useState("");
  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [articles, setArticles] = useState<Article[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [discounts, setDiscounts] = useState<DiscountCode[]>([]);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [users, setUsers] = useState<AdminUserPublic[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);
  const [comments, setComments] = useState<ArticleComment[]>([]);
  const [commentStatusFilter, setCommentStatusFilter] = useState<"all" | CommentStatus>("all");
  const [banners, setBanners] = useState<AdBanner[]>(DEFAULT_AD_BANNERS);
  const [savingBannerSlot, setSavingBannerSlot] = useState<AdBanner["slot"] | null>(null);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [messageStatusFilter, setMessageStatusFilter] = useState<"all" | ContactMessageStatus>("all");
  const [uploadingField, setUploadingField] = useState<
    "article-image" | "article-pdf" | "product-image" | "banner-top-editorial" | "banner-mid-feed" | null
  >(null);
  const [docxImporting, setDocxImporting] = useState(false);

  // Filters
  const [articleSearch, setArticleSearch] = useState("");
  const [articleCatFilter, setArticleCatFilter] = useState<"all" | CategoryId>("all");
  const [productSearch, setProductSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState<"all" | OrderStatus>("all");

  // Inline confirm delete keys
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  // Editors
  const [editingArticle, setEditingArticle] = useState<Article | null>(null);
  const [articleModalOpen, setArticleModalOpen] = useState(false);
  const [artForm, setArtForm] = useState({
    id: "",
    title: "",
    subtitle: "",
    category: "iran-tech" as CategoryId,
    author: "",
    date: "",
    readTime: "۵ دقیقه",
    image: "",
    imageCaption: "",
    pdfUrl: "",
    accentTone: "teal",
    featured: false,
    status: "published" as "published" | "draft",
    summary: "",
    keyTakeawaysText: "",
    contentText: "",
  });

  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [prdForm, setPrdForm] = useState({
    id: "",
    title: "",
    authorOrMaker: "",
    category: "tech-books" as Exclude<ProductCategoryId, "all">,
    categoryLabel: "کتاب‌های فناوری و هوش",
    price: "350000",
    oldPrice: "",
    stock: "10",
    image: "",
    coverVariant: "slate" as NonNullable<Product["coverVariant"]>,
    coverEdition: "",
    coverSubtitle: "",
    synopsis: "",
    specsText: "",
    featured: false,
    active: true,
  });

  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);

  // Discount create
  const [newDiscCode, setNewDiscCode] = useState("");
  const [newDiscPercent, setNewDiscPercent] = useState("10");
  const [newDiscDesc, setNewDiscDesc] = useState("");

  // User create
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserRole, setNewUserRole] = useState<AdminRole>("editor");
  const [newUserPassword, setNewUserPassword] = useState("");

  const [copiedEmails, setCopiedEmails] = useState(false);

  const flashNotice = (msg: string) => {
    setPanelNotice(msg);
    setPanelError("");
    window.setTimeout(() => {
      setPanelNotice((curr) => (curr === msg ? "" : curr));
    }, 3200);
  };

  const apiFetch = useCallback(
    async (url: string, options: RequestInit = {}) => {
      const headers = new Headers(options.headers);
      if (options.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
      const res = await fetch(url, { ...options, headers });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401 && token) {
        setToken(null);
        setCurrentUser(null);
        setAuthError("نشست کاربری منقضی شد. لطفاً دوباره وارد شوید.");
      }
      if (!res.ok) {
        throw new Error(data?.error || "عملیات با خطا مواجه شد.");
      }
      return data;
    },
    [token]
  );

  const checkAuthStatus = useCallback(async () => {
    setStatusLoading(true);
    setStatusError("");
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch("/api/admin/auth/status", {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        throw new Error(
          "سرور بک‌اند مدیریت روی این آدرس در دسترس نیست. لطفاً مطمئن شوید خروجی api/index.js و فایل vercel.json همراه با آخرین نسخه پروژه روی Vercel منتشر (Deploy) شده‌اند."
        );
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data?.error === "string" && data.error.trim()
            ? data.error
            : "خطا در بررسی وضعیت سرور مدیریت. لطفاً متغیرهای محیطی دیتابیس در Vercel را بررسی کنید."
        );
      }
      setAuthStatus(data as AuthStatus);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setStatusError("پاسخ سرور مدیریت بیش از حد طول کشید. لطفاً دوباره تلاش کنید.");
      } else if (err instanceof Error && err.message) {
        setStatusError(err.message);
      } else {
        setStatusError("خطا در اتصال به سرور مدیریت. لطفاً اتصال اینترنت یا سرور را بررسی کنید.");
      }
    } finally {
      window.clearTimeout(timer);
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void checkAuthStatus();
  }, [checkAuthStatus]);

  const normalizeOverview = (raw: unknown): OverviewPayload => {
    const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const rawMetrics = (obj.metrics && typeof obj.metrics === "object"
      ? obj.metrics
      : obj.stats && typeof obj.stats === "object"
      ? obj.stats
      : {}) as Record<string, unknown>;
    const rawBreakdown = (obj.categoryBreakdown && typeof obj.categoryBreakdown === "object"
      ? obj.categoryBreakdown
      : obj.categoryCounts && typeof obj.categoryCounts === "object"
      ? obj.categoryCounts
      : {}) as Record<string, number>;
    const recentOrders = Array.isArray(obj.recentOrders) ? (obj.recentOrders as OrderRecord[]) : [];
    const lowStockList = Array.isArray(obj.lowStockList)
      ? (obj.lowStockList as Product[])
      : Array.isArray(obj.lowStockProducts)
      ? (obj.lowStockProducts as Product[])
      : [];
    return {
      metrics: {
        totalArticles: Number(rawMetrics.totalArticles ?? 0),
        publishedArticles: Number(rawMetrics.publishedArticles ?? 0),
        draftArticles: Number(rawMetrics.draftArticles ?? 0),
        totalProducts: Number(rawMetrics.totalProducts ?? 0),
        lowStockProducts: Number(rawMetrics.lowStockProducts ?? rawMetrics.lowStockCount ?? 0),
        totalOrders: Number(rawMetrics.totalOrders ?? 0),
        pendingOrders: Number(rawMetrics.pendingOrders ?? 0),
        totalRevenue: Number(rawMetrics.totalRevenue ?? 0),
        newsletterCount: Number(rawMetrics.newsletterCount ?? 0),
        activeDiscounts: Number(rawMetrics.activeDiscounts ?? 0),
        adminUsersCount: Number(rawMetrics.adminUsersCount ?? 0),
        pendingComments: Number(rawMetrics.pendingComments ?? 0),
        unreadMessages: Number(rawMetrics.unreadMessages ?? 0),
      },
      categoryBreakdown: rawBreakdown,
      recentOrders,
      lowStockList,
    };
  };

  const loadTabData = useCallback(
    async (tab: AdminTab, role: AdminRole) => {
      setPanelError("");
      try {
        if (tab === "dashboard") {
          const data = await apiFetch("/api/admin/overview");
          setOverview(normalizeOverview(data));
        } else if (tab === "articles" && (role === "super_admin" || role === "editor")) {
          const data = await apiFetch("/api/admin/articles");
          setArticles(data.articles || []);
        } else if (tab === "comments" && (role === "super_admin" || role === "editor")) {
          const data = await apiFetch("/api/admin/comments");
          setComments(data.comments || []);
        } else if (tab === "banners" && (role === "super_admin" || role === "editor")) {
          const data = await apiFetch("/api/admin/banners");
          if (Array.isArray(data.banners) && data.banners.length > 0) {
            setBanners(data.banners);
          }
        } else if (tab === "messages" && (role === "super_admin" || role === "editor")) {
          const data = await apiFetch("/api/admin/messages");
          setMessages(data.messages || []);
        } else if (tab === "products" && (role === "super_admin" || role === "store_manager")) {
          const data = await apiFetch("/api/admin/products");
          setProducts(data.products || []);
        } else if (tab === "orders" && (role === "super_admin" || role === "store_manager")) {
          const data = await apiFetch("/api/admin/orders");
          setOrders(data.orders || []);
        } else if (tab === "discounts" && (role === "super_admin" || role === "store_manager")) {
          const data = await apiFetch("/api/admin/discounts");
          setDiscounts(data.discounts || []);
        } else if (tab === "newsletter" && (role === "super_admin" || role === "editor")) {
          const data = await apiFetch("/api/admin/newsletter");
          setSubscribers(data.subscribers || []);
        } else if (tab === "users" && role === "super_admin") {
          const data = await apiFetch("/api/admin/users");
          setUsers(data.users || []);
        } else if (tab === "settings" && role === "super_admin") {
          const data = await apiFetch("/api/admin/settings");
          setSettings(data.settings);
        } else if (tab === "audit" && role === "super_admin") {
          const data = await apiFetch("/api/admin/audit");
          setAuditEntries(data.entries || []);
        }
      } catch (err) {
        setPanelError(err instanceof Error ? err.message : "خطا در دریافت اطلاعات.");
      }
    },
    [apiFetch]
  );

  useEffect(() => {
    if (token && currentUser) {
      loadTabData(activeTab, currentUser.role);
    }
  }, [token, currentUser, activeTab, loadTabData]);

  const handleSetup = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      const res = await fetch("/api/admin/auth/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: setupName.trim(),
          email: setupEmail.trim(),
          password: setupPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data?.error || "راه‌اندازی حساب مدیر ناموفق بود.");
        return;
      }
      setToken(data.token);
      setCurrentUser(data.user);
      setAuthStatus({ envPasscodeConfigured: false, hasAdminUsers: true, setupRequired: false });
      setSetupPassword("");
    } catch {
      setAuthError("ارتباط با سرور برقرار نشد.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword }),
      });
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        setAuthError("سرور بک‌اند ورود در دسترس نیست. اگر روی ورسل هستید، مطمئن شوید آخرین نسخه شامل api/index.js منتشر شده است.");
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAuthError(data?.error || "ورود ناموفق بود.");
        return;
      }
      setToken(data.token);
      setCurrentUser(data.user);
      setLoginPassword("");
    } catch {
      setAuthError("ارتباط با سرور برقرار نشد.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError("");
    setAuthLoading(true);
    try {
      const credential = await signInWithGoogle();
      const idToken = await credential.user.getIdToken();
      const res = await fetch("/api/admin/auth/firebase", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        await logOut().catch(() => undefined);
        setAuthError(data?.error || "ورود با حساب گوگل ناموفق بود.");
        return;
      }
      setToken(data.token);
      setCurrentUser(data.user);
      setAuthStatus((prev) =>
        prev ? { ...prev, hasAdminUsers: true, setupRequired: false } : prev
      );
    } catch (err) {
      const code = (err as { code?: string })?.code ?? "";
      if (code === "auth/popup-closed-by-user") {
        setAuthError("پنجره ورود گوگل بسته شد.");
      } else if (code === "auth/popup-blocked") {
        setAuthError("مرورگر پنجره بازشو (Popup) ورود گوگل را مسدود کرد. لطفاً اجازه Popup بدهید یا با رمز سرور وارد شوید.");
      } else if (code === "auth/unauthorized-domain") {
        setAuthError("این دامنه در Firebase Authentication (Authorized Domains) مجاز نشده است. با ایمیل/رمز یا ADMIN_PASSCODE وارد شوید.");
      } else if (code === "auth/operation-not-allowed") {
        setAuthError("ورود با گوگل در Firebase Authentication فعال نشده است.");
      } else {
        setAuthError(
          code
            ? `ورود با حساب گوگل ناموفق بود (${code}). با رمز عبور سرور (ADMIN_PASSCODE) وارد شوید.`
            : "ورود با حساب گوگل انجام نشد. لطفاً با رمز عبور سرور وارد شوید."
        );
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      if (token) {
        await apiFetch("/api/admin/auth/logout", { method: "POST" });
      }
    } catch {
      // Ignore logout error
    }
    await logOut().catch(() => undefined);
    setToken(null);
    setCurrentUser(null);
    setActiveTab("dashboard");
  };

  // ---- Article handlers ----
  const openCreateArticle = () => {
    setEditingArticle(null);
    setArtForm({
      id: "",
      title: "",
      subtitle: "",
      category: "iran-tech",
      author: currentUser?.name || "تحریریه ویراگستر",
      date: new Date().toLocaleDateString("fa-IR"),
      readTime: "۵ دقیقه",
      image: "",
      imageCaption: "",
      pdfUrl: "",
      accentTone: "teal",
      featured: false,
      status: "published",
      summary: "",
      keyTakeawaysText: "",
      contentText: "",
    });
    setArticleModalOpen(true);
  };

  const openEditArticle = (art: Article) => {
    setEditingArticle(art);
    const serializedBody = art.content
      .map((b) => (b.type === "heading" ? `## ${b.text}` : b.type === "quote" ? `> ${b.text}` : b.text))
      .join("\n\n");
    setArtForm({
      id: art.id,
      title: art.title,
      subtitle: art.subtitle,
      category: art.category,
      author: art.author,
      date: art.date,
      readTime: art.readTime,
      image: art.image || "",
      imageCaption: art.imageCaption || "",
      pdfUrl: art.pdfUrl || "",
      accentTone: art.accentTone || "teal",
      featured: Boolean(art.featured),
      status: art.status === "draft" ? "draft" : "published",
      summary: art.summary || "",
      keyTakeawaysText: (art.keyTakeaways || []).join("\n"),
      contentText: serializedBody,
    });
    setArticleModalOpen(true);
  };

  const parseContentBlocks = (raw: string): ArticleBlock[] =>
    raw
      .split(/\n{2,}/)
      .map((chunk) => chunk.trim())
      .filter(Boolean)
      .map((chunk) => {
        if (chunk.startsWith("## ")) return { type: "heading" as const, text: chunk.slice(3).trim() };
        if (chunk.startsWith("> ")) return { type: "quote" as const, text: chunk.slice(2).trim() };
        return { type: "paragraph" as const, text: chunk };
      });

  const handleSaveArticle = async (e: FormEvent) => {
    e.preventDefault();
    setPanelError("");
    const payload = {
      id: artForm.id.trim() || undefined,
      title: artForm.title.trim(),
      subtitle: artForm.subtitle.trim(),
      category: artForm.category,
      author: artForm.author.trim(),
      date: artForm.date.trim(),
      readTime: artForm.readTime.trim(),
      image: artForm.image.trim(),
      imageCaption: artForm.imageCaption.trim(),
      pdfUrl: artForm.pdfUrl.trim(),
      accentTone: artForm.accentTone,
      featured: artForm.featured,
      status: artForm.status,
      summary: artForm.summary.trim(),
      keyTakeaways: artForm.keyTakeawaysText
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean),
      content: parseContentBlocks(artForm.contentText),
    };
    try {
      if (editingArticle) {
        await apiFetch(`/api/admin/articles/${encodeURIComponent(editingArticle.id)}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        flashNotice("مطلب با موفقیت ویرایش شد.");
      } else {
        await apiFetch("/api/admin/articles", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        flashNotice("مطلب جدید با موفقیت منتشر/ذخیره شد.");
      }
      setArticleModalOpen(false);
      await loadTabData("articles", currentUser!.role);
      onDataChanged();
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "ذخیره مطلب با خطا مواجه شد.");
    }
  };

  const handleDeleteArticle = async (id: string) => {
    try {
      await apiFetch(`/api/admin/articles/${encodeURIComponent(id)}`, { method: "DELETE" });
      setConfirmDeleteKey(null);
      flashNotice("مطلب حذف شد.");
      await loadTabData("articles", currentUser!.role);
      onDataChanged();
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "حذف مطلب با خطا مواجه شد.");
    }
  };

  // ---- Media Upload (Supabase Storage) ----
  const uploadFileToServer = async (
    file: File,
    folder: "images" | "pdfs",
    fieldKey: "article-image" | "article-pdf" | "product-image" | "banner-top-editorial" | "banner-mid-feed"
  ) => {
    setUploadingField(fieldKey);
    setPanelError("");
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("خواندن فایل انتخاب‌شده ناموفق بود."));
        reader.readAsDataURL(file);
      });
      const data = await apiFetch("/api/admin/upload", {
        method: "POST",
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type || (folder === "pdfs" ? "application/pdf" : "image/jpeg"),
          folder,
          dataBase64: dataUrl,
        }),
      });
      if (fieldKey === "article-image") {
        setArtForm((prev) => ({ ...prev, image: data.url }));
      } else if (fieldKey === "article-pdf") {
        setArtForm((prev) => ({ ...prev, pdfUrl: data.url }));
      } else if (fieldKey === "banner-top-editorial") {
        setBanners((prev) => prev.map((b) => (b.slot === "top-editorial" ? { ...b, image: data.url } : b)));
      } else if (fieldKey === "banner-mid-feed") {
        setBanners((prev) => prev.map((b) => (b.slot === "mid-feed" ? { ...b, image: data.url } : b)));
      } else {
        setPrdForm((prev) => ({ ...prev, image: data.url }));
      }
      flashNotice("فایل با موفقیت در فضای ذخیره‌سازی آپلود شد.");
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "آپلود فایل با خطا مواجه شد.");
    } finally {
      setUploadingField(null);
    }
  };

  // ---- Word (.docx) Article Import ----
  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("خواندن فایل انتخاب‌شده ناموفق بود."));
      reader.readAsDataURL(file);
    });

  const handleImportDocxToForm = async (file: File) => {
    setDocxImporting(true);
    setPanelError("");
    try {
      const dataBase64 = await readFileAsDataUrl(file);
      const data = await apiFetch("/api/admin/articles/import-docx", {
        method: "POST",
        body: JSON.stringify({
          filename: file.name,
          dataBase64,
          saveAsDraft: false,
        }),
      });
      const p = data?.preview;
      if (!p) throw new Error("پاسخ استخراج فایل Word معتبر نیست.");
      setArtForm((prev) => ({
        ...prev,
        title: p.title || prev.title,
        subtitle: p.subtitle || prev.subtitle,
        summary: p.summary || prev.summary,
        readTime: p.readTime || prev.readTime,
        contentText: p.contentText || prev.contentText,
        image: p.image || prev.image,
      }));
      if (p.embeddedImagesCount > 0 && p.image) {
        flashNotice("محتوای فایل Word و تصویر شاخص آن با موفقیت استخراج و در فرم قرار گرفت.");
      } else if (p.embeddedImagesCount > 0) {
        flashNotice(
          `محتوای فایل Word استخراج شد. ${toPersianDigits(p.embeddedImagesCount)} تصویر داخل فایل شناسایی شد؛ می‌توانید تصویر شاخص را جداگانه آپلود کنید.`
        );
      } else {
        flashNotice("محتوای فایل Word با موفقیت استخراج شد. لطفاً دسته‌بندی را بررسی و ذخیره کنید.");
      }
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "خطا در خواندن فایل Word.");
    } finally {
      setDocxImporting(false);
    }
  };

  const handleBulkImportDocx = async (files: FileList) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    setDocxImporting(true);
    setPanelError("");
    const targetCategory: CategoryId = articleCatFilter === "all" ? "iran-tech" : articleCatFilter;
    let successCount = 0;
    let failCount = 0;
    let lastError = "";
    try {
      for (const file of list) {
        try {
          const dataBase64 = await readFileAsDataUrl(file);
          await apiFetch("/api/admin/articles/import-docx", {
            method: "POST",
            body: JSON.stringify({
              filename: file.name,
              dataBase64,
              category: targetCategory,
              saveAsDraft: true,
            }),
          });
          successCount += 1;
        } catch (err) {
          failCount += 1;
          lastError = err instanceof Error ? err.message : "خطای نامشخص";
        }
      }
      if (successCount > 0) {
        await loadTabData("articles", currentUser!.role);
        onDataChanged();
        flashNotice(
          `${toPersianDigits(successCount)} فایل Word به عنوان پیش‌نویس در دسته‌بندی «${CATEGORY_LABELS[targetCategory]}» وارد شد.${
            failCount > 0 ? ` (${toPersianDigits(failCount)} مورد ناموفق)` : ""
          }`
        );
      } else if (lastError) {
        setPanelError(lastError);
      }
    } finally {
      setDocxImporting(false);
    }
  };

  // ---- Comment moderation handlers ----
  const handleModerateComment = async (id: string, status: CommentStatus) => {
    try {
      await apiFetch(`/api/admin/comments/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      flashNotice(
        status === "approved"
          ? "دیدگاه تأیید و در سایت منتشر شد."
          : status === "rejected"
          ? "دیدگاه رد شد."
          : "وضعیت دیدگاه به حالت انتظار تغییر کرد."
      );
      await loadTabData("comments", currentUser!.role);
      if (overview) {
        const ov = await apiFetch("/api/admin/overview").catch(() => null);
        if (ov) setOverview(normalizeOverview(ov));
      }
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "تغییر وضعیت دیدگاه با خطا مواجه شد.");
    }
  };

  const handleDeleteComment = async (id: string) => {
    try {
      await apiFetch(`/api/admin/comments/${encodeURIComponent(id)}`, { method: "DELETE" });
      setConfirmDeleteKey(null);
      flashNotice("دیدگاه حذف شد.");
      await loadTabData("comments", currentUser!.role);
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "حذف دیدگاه با خطا مواجه شد.");
    }
  };

  // ---- Ad Banner handlers ----
  const handleBannerChange = <K extends keyof AdBanner>(
    slot: AdBanner["slot"],
    field: K,
    value: AdBanner[K]
  ) => {
    setBanners((prev) => prev.map((b) => (b.slot === slot ? { ...b, [field]: value } : b)));
  };

  const handleSaveBanner = async (banner: AdBanner) => {
    setSavingBannerSlot(banner.slot);
    setPanelError("");
    try {
      const data = await apiFetch(`/api/admin/banners/${encodeURIComponent(banner.slot)}`, {
        method: "PUT",
        body: JSON.stringify({
          label: banner.label,
          title: banner.title,
          subtitle: banner.subtitle,
          ctaLabel: banner.ctaLabel,
          linkUrl: banner.linkUrl,
          image: banner.image || "",
          active: banner.active,
        }),
      });
      if (data.banner) {
        setBanners((prev) => prev.map((b) => (b.slot === banner.slot ? data.banner : b)));
      }
      flashNotice("بنر تبلیغاتی با موفقیت ذخیره شد.");
      onDataChanged();
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "ذخیره بنر با خطا مواجه شد.");
    } finally {
      setSavingBannerSlot(null);
    }
  };

  // ---- Contact Messages handlers ----
  const handleUpdateMessageStatus = async (id: string, status: ContactMessageStatus) => {
    try {
      await apiFetch(`/api/admin/messages/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      flashNotice("وضعیت پیام به‌روزرسانی شد.");
      await loadTabData("messages", currentUser!.role);
      if (overview) {
        const ov = await apiFetch("/api/admin/overview").catch(() => null);
        if (ov) setOverview(normalizeOverview(ov));
      }
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "تغییر وضعیت پیام با خطا مواجه شد.");
    }
  };

  const handleDeleteMessage = async (id: string) => {
    try {
      await apiFetch(`/api/admin/messages/${encodeURIComponent(id)}`, { method: "DELETE" });
      setConfirmDeleteKey(null);
      flashNotice("پیام حذف شد.");
      await loadTabData("messages", currentUser!.role);
      if (overview) {
        const ov = await apiFetch("/api/admin/overview").catch(() => null);
        if (ov) setOverview(normalizeOverview(ov));
      }
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "حذف پیام با خطا مواجه شد.");
    }
  };

  // ---- Product handlers ----
  const openCreateProduct = () => {
    setEditingProduct(null);
    setPrdForm({
      id: "",
      title: "",
      authorOrMaker: "",
      category: "tech-books",
      categoryLabel: "کتاب‌های فناوری و هوش",
      price: "350000",
      oldPrice: "",
      stock: "15",
      image: "",
      coverVariant: "slate",
      coverEdition: "",
      coverSubtitle: "",
      synopsis: "",
      specsText: "",
      featured: false,
      active: true,
    });
    setProductModalOpen(true);
  };

  const openEditProduct = (prd: Product) => {
    setEditingProduct(prd);
    setPrdForm({
      id: prd.id,
      title: prd.title,
      authorOrMaker: prd.authorOrMaker,
      category: prd.category,
      categoryLabel: prd.categoryLabel,
      price: String(prd.price),
      oldPrice: prd.oldPrice ? String(prd.oldPrice) : "",
      stock: String(prd.stock),
      image: prd.image || "",
      coverVariant: prd.coverVariant || "slate",
      coverEdition: prd.coverEdition || "",
      coverSubtitle: prd.coverSubtitle || "",
      synopsis: prd.synopsis,
      specsText: (prd.specs || []).map((s) => `${s.label}: ${s.value}`).join("\n"),
      featured: Boolean(prd.featured),
      active: prd.active !== false,
    });
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setPanelError("");
    const specs = prdForm.specsText
      .split("\n")
      .map((line) => {
        const sep = line.indexOf(":");
        if (sep === -1) return null;
        return { label: line.slice(0, sep).trim(), value: line.slice(sep + 1).trim() };
      })
      .filter(Boolean);
    const payload = {
      id: prdForm.id.trim() || undefined,
      title: prdForm.title.trim(),
      authorOrMaker: prdForm.authorOrMaker.trim(),
      category: prdForm.category,
      categoryLabel: prdForm.categoryLabel.trim(),
      price: Number(prdForm.price),
      oldPrice: prdForm.oldPrice ? Number(prdForm.oldPrice) : undefined,
      stock: Number(prdForm.stock),
      image: prdForm.image.trim(),
      coverVariant: prdForm.coverVariant,
      coverEdition: prdForm.coverEdition.trim(),
      coverSubtitle: prdForm.coverSubtitle.trim(),
      synopsis: prdForm.synopsis.trim(),
      specs,
      featured: prdForm.featured,
      active: prdForm.active,
    };
    try {
      if (editingProduct) {
        await apiFetch(`/api/admin/products/${encodeURIComponent(editingProduct.id)}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        flashNotice("محصول با موفقیت ویرایش شد.");
      } else {
        await apiFetch("/api/admin/products", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        flashNotice("محصول جدید به فروشگاه اضافه شد.");
      }
      setProductModalOpen(false);
      await loadTabData("products", currentUser!.role);
      onDataChanged();
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "ذخیره محصول با خطا مواجه شد.");
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await apiFetch(`/api/admin/products/${encodeURIComponent(id)}`, { method: "DELETE" });
      setConfirmDeleteKey(null);
      flashNotice("محصول حذف شد.");
      await loadTabData("products", currentUser!.role);
      onDataChanged();
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "حذف محصول با خطا مواجه شد.");
    }
  };

  // ---- Order handlers ----
  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      const data = await apiFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setOrders((prev) => prev.map((o) => (o.orderId === orderId ? data.order : o)));
      if (selectedOrder?.orderId === orderId) setSelectedOrder(data.order);
      flashNotice(`وضعیت سفارش ${orderId} به‌روزرسانی شد.`);
      onDataChanged();
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "تغییر وضعیت سفارش با خطا مواجه شد.");
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      await apiFetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, { method: "DELETE" });
      setConfirmDeleteKey(null);
      if (selectedOrder?.orderId === orderId) setSelectedOrder(null);
      setOrders((prev) => prev.filter((o) => o.orderId !== orderId));
      flashNotice(`سفارش ${orderId} حذف شد.`);
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "حذف سفارش با خطا مواجه شد.");
    }
  };

  // ---- Discount handlers ----
  const handleCreateDiscount = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/discounts", {
        method: "POST",
        body: JSON.stringify({
          code: newDiscCode.trim().toUpperCase(),
          percent: Number(newDiscPercent),
          description: newDiscDesc.trim(),
        }),
      });
      setNewDiscCode("");
      setNewDiscDesc("");
      setNewDiscPercent("10");
      flashNotice("کد تخفیف جدید ایجاد شد.");
      await loadTabData("discounts", currentUser!.role);
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "ثبت کد تخفیف با خطا مواجه شد.");
    }
  };

  const handleToggleDiscount = async (d: DiscountCode) => {
    try {
      await apiFetch(`/api/admin/discounts/${encodeURIComponent(d.code)}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !d.active }),
      });
      await loadTabData("discounts", currentUser!.role);
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "به‌روزرسانی کد تخفیف ناموفق بود.");
    }
  };

  const handleDeleteDiscount = async (code: string) => {
    try {
      await apiFetch(`/api/admin/discounts/${encodeURIComponent(code)}`, { method: "DELETE" });
      setConfirmDeleteKey(null);
      await loadTabData("discounts", currentUser!.role);
      flashNotice(`کد تخفیف ${code} حذف شد.`);
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "حذف کد تخفیف ناموفق بود.");
    }
  };

  // ---- Newsletter handlers ----
  const handleDeleteSubscriber = async (email: string) => {
    try {
      await apiFetch(`/api/admin/newsletter/${encodeURIComponent(email)}`, { method: "DELETE" });
      setSubscribers((prev) => prev.filter((s) => s.email !== email));
      flashNotice("ایمیل از فهرست خبرنامه حذف شد.");
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "حذف ایمیل ناموفق بود.");
    }
  };

  const handleCopyEmails = async () => {
    try {
      await navigator.clipboard.writeText(subscribers.map((s) => s.email).join("\n"));
      setCopiedEmails(true);
      window.setTimeout(() => setCopiedEmails(false), 2000);
    } catch {
      setPanelError("کپی خودکار در این مرورگر در دسترس نیست.");
    }
  };

  // ---- User & RBAC handlers ----
  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/users", {
        method: "POST",
        body: JSON.stringify({
          name: newUserName.trim(),
          email: newUserEmail.trim(),
          role: newUserRole,
          password: newUserPassword,
        }),
      });
      setNewUserName("");
      setNewUserEmail("");
      setNewUserPassword("");
      setNewUserRole("editor");
      flashNotice("حساب مدیر/همکار جدید با موفقیت ایجاد شد.");
      await loadTabData("users", currentUser!.role);
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "ایجاد کاربر با خطا مواجه شد.");
    }
  };

  const handleUpdateUser = async (id: string, patch: { role?: AdminRole; active?: boolean }) => {
    try {
      await apiFetch(`/api/admin/users/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      flashNotice("دسترسی کاربر به‌روزرسانی شد.");
      await loadTabData("users", currentUser!.role);
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "تغییر دسترسی ناموفق بود.");
    }
  };

  const handleDeleteUser = async (id: string) => {
    try {
      await apiFetch(`/api/admin/users/${encodeURIComponent(id)}`, { method: "DELETE" });
      setConfirmDeleteKey(null);
      flashNotice("کاربر حذف شد.");
      await loadTabData("users", currentUser!.role);
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "حذف کاربر ناموفق بود.");
    }
  };

  // ---- Settings handlers ----
  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      const data = await apiFetch("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify(settings),
      });
      setSettings(data.settings);
      flashNotice("تنظیمات سایت ذخیره و روی ویترین عمومی اعمال شد.");
      onDataChanged();
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : "ذخیره تنظیمات با خطا مواجه شد.");
    }
  };

  // ==================== AUTH SCREEN ====================
  if (!token || !currentUser) {
    return (
      <div className="min-h-screen bg-[#0B0E11] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-[#12161B] border border-neutral-800 p-7 sm:p-8 shadow-2xl">
          <div className="flex items-center justify-between mb-6 pb-5 border-b border-neutral-800">
            <div className="bg-white rounded-md px-3 py-1.5 inline-flex items-center">
              <img
                src="/assets/aistudio/ViraGostar_Logo_618e4b9b.png"
                alt="نشریه ویراگستر"
                className="h-7 w-auto object-contain block"
              />
            </div>
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-400 hover:text-[#3BD1C9] cursor-pointer"
            >
              <span>بازگشت به سایت</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {statusLoading ? (
            <p className="text-sm text-neutral-400 py-8 text-center">در حال بررسی وضعیت کنترل‌پنل...</p>
          ) : !authStatus ? (
            <div className="space-y-4 py-4 text-center">
              <div className="w-11 h-11 rounded-full bg-[#B1005D]/20 text-[#F07AB4] mx-auto flex items-center justify-center">
                <AlertCircle className="w-5 h-5" />
              </div>
              <h2 className="text-base font-bold text-white">عدم دسترسی به سرور مدیریت</h2>
              <p className="text-xs leading-6 text-neutral-400">
                {statusError || "پاسخی از سرور مدیریت دریافت نشد."}
              </p>
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => void checkAuthStatus()}
                  className="px-4 py-2 rounded-lg bg-[#2DBDB6] hover:bg-[#3BD1C9] text-[#090C0E] text-xs font-bold cursor-pointer"
                >
                  تلاش مجدد
                </button>
                <button
                  type="button"
                  onClick={onBackToSite}
                  className="px-4 py-2 rounded-lg border border-neutral-700 hover:border-neutral-500 text-neutral-300 text-xs font-semibold cursor-pointer"
                >
                  بازگشت به سایت
                </button>
              </div>
            </div>
          ) : authStatus.setupRequired ? (
            <form onSubmit={handleSetup} className="space-y-4">
              <div className="flex items-center gap-2 text-[#3BD1C9] mb-1">
                <Shield className="w-5 h-5" />
                <h1 className="text-lg font-extrabold text-white">راه‌اندازی اولیه حساب مدیر ارشد</h1>
              </div>
              <p className="text-xs leading-6 text-neutral-400">
                هنوز حساب مدیری برای کنترل‌پنل تعریف نشده است. با ثبت این فرم، حساب مدیر ارشد با رمزنگاری امن ایجاد شده و فرم راه‌اندازی قفل می‌شود.
              </p>

              <label className="block">
                <span className="text-xs text-neutral-300">نام و نام خانوادگی</span>
                <input
                  required
                  type="text"
                  value={setupName}
                  onChange={(e) => setSetupName(e.target.value)}
                  placeholder="مهدی نصرتی"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-700 bg-[#0B0E11] text-white"
                />
              </label>

              <label className="block">
                <span className="text-xs text-neutral-300">ایمیل مدیر ارشد</span>
                <input
                  required
                  dir="ltr"
                  type="email"
                  value={setupEmail}
                  onChange={(e) => setSetupEmail(e.target.value)}
                  placeholder="admin@viragostar.ir"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-700 bg-[#0B0E11] text-white"
                />
              </label>

              <label className="block">
                <span className="text-xs text-neutral-300">رمز عبور قوی (حداقل ۸ کاراکتر)</span>
                <input
                  required
                  minLength={8}
                  dir="ltr"
                  type="password"
                  value={setupPassword}
                  onChange={(e) => setSetupPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-700 bg-[#0B0E11] text-white"
                />
              </label>

              {authError && <p className="text-xs text-[#F07AB4]">{authError}</p>}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3 rounded-lg bg-[#B1005D] hover:bg-[#8E004A] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {authLoading ? "در حال ایجاد حساب..." : "ایجاد حساب مدیر ارشد و ورود"}
              </button>

              <div className="flex items-center gap-3 pt-1">
                <span className="h-px flex-1 bg-neutral-800" />
                <span className="text-[11px] text-neutral-500">یا</span>
                <span className="h-px flex-1 bg-neutral-800" />
              </div>

              <button
                type="button"
                disabled={authLoading}
                onClick={() => void handleGoogleLogin()}
                className="w-full py-2.5 rounded-lg border border-neutral-700 hover:border-[#2DBDB6] bg-[#0B0E11] text-white text-xs font-bold cursor-pointer disabled:opacity-60 transition-colors"
              >
                راه‌اندازی و ورود با حساب گوگل
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="flex items-center gap-2 text-[#3BD1C9] mb-1">
                <Lock className="w-5 h-5" />
                <h1 className="text-lg font-extrabold text-white">ورود به کنترل‌پنل ویراگستر</h1>
              </div>
              <p className="text-xs leading-6 text-neutral-400">
                {authStatus.envPasscodeConfigured
                  ? "رمز عبور مدیر ارشد (مقدار ADMIN_PASSCODE تنظیم‌شده در سرور) یا ایمیل و رمز عبور حساب همکار را وارد کنید."
                  : "برای مدیریت مطالب، فروشگاه، سفارش‌ها و تنظیمات وارد حساب کاربری خود شوید."}
              </p>

              {authStatus.envPasscodeConfigured && !authStatus.hasAdminUsers && (
                <div className="p-3 rounded-lg border border-[#2DBDB6]/40 bg-[#2DBDB6]/10 text-[11px] leading-6 text-[#BDF5F2]">
                  هنوز حساب مدیر با ایمیل و رمز در دیتابیس ساخته نشده است. برای اولین ورود،{" "}
                  <strong>ایمیل را خالی بگذارید</strong> و فقط مقدار{" "}
                  <strong dir="ltr" className="font-mono-tabular">ADMIN_PASSCODE</strong> را در فیلد رمز عبور وارد کنید؛ سپس از تب «کاربران و دسترسی‌ها» حساب شخصی خودتان را اضافه کنید.
                </div>
              )}

              <label className="block">
                <span className="text-xs text-neutral-300">
                  ایمیل {authStatus.envPasscodeConfigured ? "(اختیاری برای رمز سرور)" : ""}
                </span>
                <input
                  required={!authStatus.envPasscodeConfigured}
                  dir="ltr"
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="admin@viragostar.ir"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-700 bg-[#0B0E11] text-white"
                />
              </label>

              <label className="block">
                <span className="text-xs text-neutral-300">رمز عبور</span>
                <input
                  required
                  dir="ltr"
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-700 bg-[#0B0E11] text-white"
                />
              </label>

              {authError && <p className="text-xs text-[#F07AB4]">{authError}</p>}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3 rounded-lg bg-[#2DBDB6] hover:bg-[#3BD1C9] text-[#090C0E] text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {authLoading ? "در حال بررسی..." : "ورود به پنل مدیریت"}
              </button>

              <div className="flex items-center gap-3 pt-1">
                <span className="h-px flex-1 bg-neutral-800" />
                <span className="text-[11px] text-neutral-500">یا</span>
                <span className="h-px flex-1 bg-neutral-800" />
              </div>

              <button
                type="button"
                disabled={authLoading}
                onClick={() => void handleGoogleLogin()}
                className="w-full py-2.5 rounded-lg border border-neutral-700 hover:border-[#2DBDB6] bg-[#0B0E11] text-white text-xs font-bold cursor-pointer disabled:opacity-60 transition-colors"
              >
                ورود با حساب گوگل
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // ==================== AUTHORIZED PANEL ====================
  const role = currentUser.role;
  const allNavItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard; allowed: AdminRole[]; badge?: number }> = [
    { id: "dashboard", label: "داشبورد", icon: LayoutDashboard, allowed: ["super_admin", "editor", "store_manager"] },
    { id: "articles", label: "مدیریت مطالب", icon: FileText, allowed: ["super_admin", "editor"] },
    {
      id: "comments",
      label: "دیدگاه‌ها",
      icon: MessageSquare,
      allowed: ["super_admin", "editor"],
      badge: overview?.metrics?.pendingComments || 0,
    },
    { id: "banners", label: "بنرهای تبلیغاتی", icon: Megaphone, allowed: ["super_admin", "editor"] },
    {
      id: "messages",
      label: "پیام‌های تماس",
      icon: Inbox,
      allowed: ["super_admin", "editor"],
      badge: overview?.metrics?.unreadMessages || 0,
    },
    { id: "products", label: "مدیریت فروشگاه", icon: BookOpen, allowed: ["super_admin", "store_manager"] },
    { id: "orders", label: "سفارش‌ها", icon: ShoppingBag, allowed: ["super_admin", "store_manager"] },
    { id: "discounts", label: "کدهای تخفیف", icon: Tag, allowed: ["super_admin", "store_manager"] },
    { id: "newsletter", label: "خبرنامه", icon: Mail, allowed: ["super_admin", "editor"] },
    { id: "users", label: "کاربران و دسترسی‌ها", icon: Users, allowed: ["super_admin"] },
    { id: "settings", label: "تنظیمات سایت", icon: Settings, allowed: ["super_admin"] },
    { id: "audit", label: "گزارش فعالیت‌ها", icon: Activity, allowed: ["super_admin"] },
  ];
  const navItems = allNavItems.filter((item) => item.allowed.includes(role));

  const visibleArticles = articles.filter((a) => {
    if (articleCatFilter !== "all" && a.category !== articleCatFilter) return false;
    const q = articleSearch.trim().toLowerCase();
    if (!q) return true;
    return a.title.toLowerCase().includes(q) || a.author.toLowerCase().includes(q);
  });

  const visibleProducts = products.filter((p) => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return true;
    return p.title.toLowerCase().includes(q) || p.authorOrMaker.toLowerCase().includes(q);
  });

  const visibleOrders = orders.filter((o) =>
    orderStatusFilter === "all" ? true : o.status === orderStatusFilter
  );

  return (
    <div className="min-h-screen bg-[#F5F7F7] dark:bg-[#090C0E] text-[#0A0B0E] dark:text-[#F4F6F6] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-64 bg-[#0B0E11] text-neutral-300 border-b lg:border-b-0 lg:border-l border-neutral-800 flex flex-col shrink-0">
        <div className="p-5 border-b border-neutral-800 flex items-center justify-between lg:block">
          <button
            type="button"
            onClick={onBackToSite}
            className="bg-white rounded-md px-3 py-1.5 inline-flex items-center cursor-pointer"
          >
            <img
              src="/assets/aistudio/ViraGostar_Logo_618e4b9b.png"
              alt="ویراگستر"
              className="h-7 w-auto object-contain block"
            />
          </button>
          <p className="hidden lg:block mt-3 text-[11px] font-semibold text-[#3BD1C9]">
            کنترل‌پنل مدیریت ویراگستر
          </p>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto no-scrollbar lg:flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setConfirmDeleteKey(null);
                }}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? "bg-[#B1005D] text-white"
                    : "text-neutral-300 hover:bg-neutral-800/80 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="flex-1 text-right">{item.label}</span>
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-[#2DBDB6] text-[#090C0E] tabular-nums">
                    {toPersianDigits(item.badge)}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-neutral-800 space-y-2.5 hidden lg:block">
          <div className="text-xs">
            <p className="font-bold text-white truncate">{currentUser.name}</p>
            <p className="text-neutral-400 truncate mt-0.5">{ROLE_LABELS[role]}</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onBackToSite}
              className="flex-1 py-2 text-xs font-semibold rounded-md border border-neutral-700 text-neutral-200 hover:bg-neutral-800 cursor-pointer"
            >
              نمایش سایت
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-2 text-xs font-semibold rounded-md bg-neutral-800 text-[#F07AB4] hover:bg-neutral-700 cursor-pointer inline-flex items-center gap-1"
              aria-label="خروج از کنترل‌پنل"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1360px]">
        {/* Mobile Top Actions */}
        <div className="lg:hidden mb-4 flex items-center justify-between gap-2 pb-3 border-b border-neutral-200 dark:border-neutral-800">
          <span className="text-xs font-bold">{currentUser.name} · {ROLE_LABELS[role]}</span>
          <div className="flex gap-2">
            <button type="button" onClick={onBackToSite} className="px-3 py-1.5 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 cursor-pointer">سایت</button>
            <button type="button" onClick={handleLogout} className="px-3 py-1.5 text-xs rounded-md bg-[#B1005D] text-white cursor-pointer">خروج</button>
          </div>
        </div>

        {panelNotice && (
          <div className="mb-4 px-4 py-3 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            {panelNotice}
          </div>
        )}
        {panelError && (
          <div className="mb-4 px-4 py-3 rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs font-semibold text-red-800 dark:text-red-300">
            {panelError}
          </div>
        )}

        {/* ==================== DASHBOARD ==================== */}
        {activeTab === "dashboard" && overview && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-extrabold">داشبورد مدیریت ویراگستر</h1>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                خلاصه زنده وضعیت تحریریه، فروشگاه، سفارش‌ها و کاربران
              </p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 rounded-xl bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800">
                <p className="text-xs text-neutral-500">درآمد تاییدشده</p>
                <p className="mt-2 text-lg sm:text-xl font-extrabold tabular-nums text-[#B1005D] dark:text-[#3BD1C9]">
                  {formatToman(overview.metrics?.totalRevenue ?? 0)}
                </p>
              </div>
              <div className="p-5 rounded-xl bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800">
                <p className="text-xs text-neutral-500">کل سفارش‌ها</p>
                <p className="mt-2 text-lg sm:text-xl font-extrabold tabular-nums">
                  {toPersianDigits(overview.metrics?.totalOrders ?? 0)}
                </p>
                <p className="mt-1 text-[11px] text-neutral-500">
                  {toPersianDigits(overview.metrics?.pendingOrders ?? 0)} نیازمند ارسال
                </p>
              </div>
              <div className="p-5 rounded-xl bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800">
                <p className="text-xs text-neutral-500">مطالب نشریه</p>
                <p className="mt-2 text-lg sm:text-xl font-extrabold tabular-nums">
                  {toPersianDigits(overview.metrics?.totalArticles ?? 0)}
                </p>
                <p className="mt-1 text-[11px] text-neutral-500">
                  {toPersianDigits(overview.metrics?.publishedArticles ?? 0)} منتشرشده · {toPersianDigits(overview.metrics?.draftArticles ?? 0)} پیش‌نویس
                </p>
              </div>
              <div className="p-5 rounded-xl bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800">
                <p className="text-xs text-neutral-500">محصولات و خبرنامه</p>
                <p className="mt-2 text-lg sm:text-xl font-extrabold tabular-nums">
                  {toPersianDigits(overview.metrics?.totalProducts ?? 0)} کالا
                </p>
                <p className="mt-1 text-[11px] text-neutral-500">
                  {toPersianDigits(overview.metrics?.newsletterCount ?? 0)} مشترک · {toPersianDigits(overview.metrics?.lowStockProducts ?? 0)} کم‌موجود
                  {typeof overview.metrics?.pendingComments === "number" && overview.metrics.pendingComments > 0
                    ? ` · ${toPersianDigits(overview.metrics.pendingComments)} دیدگاه منتظر`
                    : ""}
                  {typeof overview.metrics?.unreadMessages === "number" && overview.metrics.unreadMessages > 0
                    ? ` · ${toPersianDigits(overview.metrics.unreadMessages)} پیام جدید`
                    : ""}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 p-5 rounded-xl bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800">
                <h2 className="text-sm font-bold mb-4">توزیع مطالب در ۱۰ دسته‌بندی اصلی</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {ALL_CATEGORIES.map((cat) => (
                    <div
                      key={cat}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-neutral-50 dark:bg-[#171C22] border border-neutral-200/70 dark:border-neutral-800"
                    >
                      <span className="font-medium truncate">{CATEGORY_LABELS[cat]}</span>
                      <span className="font-bold tabular-nums text-[#14827C] dark:text-[#3BD1C9]">
                        {toPersianDigits(overview.categoryBreakdown?.[cat] ?? 0)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 p-5 rounded-xl bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800">
                <h2 className="text-sm font-bold mb-4">آخرین سفارش‌های فروشگاه</h2>
                {overview.recentOrders.length === 0 ? (
                  <p className="text-xs text-neutral-500 py-8 text-center">
                    هنوز سفارشی در سرور ثبت نشده است.
                  </p>
                ) : (
                  <div className="divide-y divide-neutral-200 dark:divide-neutral-800 text-xs">
                    {overview.recentOrders.map((o) => (
                      <div key={o.orderId} className="py-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold truncate">{o.customer?.fullName || "مشتری"}</p>
                          <p className="text-neutral-500 font-mono-tabular mt-0.5">{o.orderId}</p>
                        </div>
                        <div className="text-left shrink-0">
                          <p className="font-bold tabular-nums">{formatToman(o.totalAmount ?? 0)}</p>
                          <p className="text-[#14827C] dark:text-[#3BD1C9] mt-0.5">{ORDER_STATUS_LABELS[o.status] || o.status}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== ARTICLES CRUD ==================== */}
        {activeTab === "articles" && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold">مدیریت مطالب و اخبار</h1>
                <p className="text-xs text-neutral-500 mt-1">
                  افزودن، ویرایش، تغییر وضعیت و حذف مطالب در ۱۰ دسته‌بندی رسمی
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <label className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#2DBDB6] text-[#14827C] dark:text-[#3BD1C9] hover:bg-[#2DBDB6]/10 text-xs font-bold cursor-pointer">
                  {docxImporting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>{docxImporting ? "در حال ورود Word..." : "ورود گروهی Word (.docx)"}</span>
                  <input
                    type="file"
                    accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    multiple
                    className="hidden"
                    disabled={docxImporting}
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        void handleBulkImportDocx(e.target.files);
                      }
                      e.target.value = "";
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={openCreateArticle}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#B1005D] hover:bg-[#8E004A] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>افزودن مطلب جدید</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={articleSearch}
                  onChange={(e) => setArticleSearch(e.target.value)}
                  placeholder="جست‌وجو بر اساس تیتر یا نویسنده..."
                  className="w-full pr-9 pl-3 py-2 text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#12161B]"
                />
              </div>
              <select
                value={articleCatFilter}
                onChange={(e) => setArticleCatFilter(e.target.value as "all" | CategoryId)}
                className="px-3 py-2 text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#12161B]"
              >
                <option value="all">همه دسته‌بندی‌ها</option>
                {ALL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{CATEGORY_LABELS[cat]}</option>
                ))}
              </select>
            </div>

            <div className="bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-x-auto">
              <table className="w-full text-right text-xs min-w-[700px]">
                <thead className="bg-neutral-50 dark:bg-[#171C22] border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">تیتر</th>
                    <th className="px-4 py-3 font-bold">دسته‌بندی</th>
                    <th className="px-4 py-3 font-bold">نویسنده</th>
                    <th className="px-4 py-3 font-bold">وضعیت</th>
                    <th className="px-4 py-3 font-bold">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {visibleArticles.map((art) => (
                    <tr key={art.id} className="hover:bg-neutral-50/60 dark:hover:bg-neutral-800/30">
                      <td className="px-4 py-3.5 max-w-xs">
                        <p className="font-bold line-clamp-1">{art.title}</p>
                        <p className="text-[11px] text-neutral-500 mt-0.5">{art.date} · {art.readTime}</p>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-[#14827C] dark:text-[#3BD1C9] whitespace-nowrap">
                        {CATEGORY_LABELS[art.category]}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">{art.author}</td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className={art.status === "draft" ? "text-amber-600 dark:text-amber-400 font-semibold" : "text-emerald-700 dark:text-emerald-400 font-semibold"}>
                          {art.status === "draft" ? "پیش‌نویس" : "منتشرشده"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditArticle(art)}
                            className="p-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 hover:text-[#B1005D] dark:hover:text-[#3BD1C9] cursor-pointer"
                            aria-label="ویرایش"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteKey === `art:${art.id}` ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteArticle(art.id)}
                              className="px-2.5 py-1 rounded-md bg-red-600 text-white font-bold cursor-pointer"
                            >
                              تأیید حذف
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(`art:${art.id}`)}
                              className="p-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 text-neutral-500 hover:text-red-600 cursor-pointer"
                              aria-label="حذف"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== PRODUCTS CRUD ==================== */}
        {activeTab === "products" && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold">مدیریت کتاب‌ها و محصولات فروشگاه</h1>
                <p className="text-xs text-neutral-500 mt-1">
                  کنترل قیمت، موجودی انبار، وضعیت نمایش و مشخصات محصولات
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateProduct}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#B1005D] hover:bg-[#8E004A] text-white text-xs font-bold cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>افزودن محصول جدید</span>
              </button>
            </div>

            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="جست‌وجو در نام کتاب یا نویسنده..."
                className="w-full pr-9 pl-3 py-2 text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#12161B]"
              />
            </div>

            <div className="bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-x-auto">
              <table className="w-full text-right text-xs min-w-[700px]">
                <thead className="bg-neutral-50 dark:bg-[#171C22] border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">محصول</th>
                    <th className="px-4 py-3 font-bold">قیمت</th>
                    <th className="px-4 py-3 font-bold">موجودی</th>
                    <th className="px-4 py-3 font-bold">وضعیت</th>
                    <th className="px-4 py-3 font-bold">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {visibleProducts.map((prd) => (
                    <tr key={prd.id} className="hover:bg-neutral-50/60 dark:hover:bg-neutral-800/30">
                      <td className="px-4 py-3.5 max-w-xs">
                        <p className="font-bold line-clamp-1">{prd.title}</p>
                        <p className="text-[11px] text-neutral-500 mt-0.5">{prd.categoryLabel}</p>
                      </td>
                      <td className="px-4 py-3.5 font-bold tabular-nums whitespace-nowrap">
                        {formatToman(prd.price)}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums whitespace-nowrap">
                        <span className={prd.stock <= 5 ? "text-[#B1005D] dark:text-[#F07AB4] font-bold" : ""}>
                          {toPersianDigits(prd.stock)} عدد
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className={prd.active === false ? "text-neutral-400" : "text-emerald-700 dark:text-emerald-400 font-semibold"}>
                          {prd.active === false ? "غیرفعال" : "فعال"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditProduct(prd)}
                            className="p-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 hover:text-[#B1005D] dark:hover:text-[#3BD1C9] cursor-pointer"
                            aria-label="ویرایش محصول"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteKey === `prd:${prd.id}` ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(prd.id)}
                              className="px-2.5 py-1 rounded-md bg-red-600 text-white font-bold cursor-pointer"
                            >
                              تأیید حذف
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(`prd:${prd.id}`)}
                              className="p-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 text-neutral-500 hover:text-red-600 cursor-pointer"
                              aria-label="حذف محصول"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== ORDERS ==================== */}
        {activeTab === "orders" && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold">مدیریت سفارش‌های مشتریان</h1>
                <p className="text-xs text-neutral-500 mt-1">
                  بررسی فاکتور، نشانی ارسال و تغییر وضعیت پردازش و ارسال سفارش
                </p>
              </div>
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value as "all" | OrderStatus)}
                className="px-3 py-2 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#12161B]"
              >
                <option value="all">همه وضعیت‌ها</option>
                {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                  <option key={st} value={st}>{ORDER_STATUS_LABELS[st]}</option>
                ))}
              </select>
            </div>

            {visibleOrders.length === 0 ? (
              <div className="p-12 text-center rounded-xl bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-500">
                سفارشی با این فیلتر یافت نشد.
              </div>
            ) : (
              <div className="bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-x-auto">
                <table className="w-full text-right text-xs min-w-[760px]">
                  <thead className="bg-neutral-50 dark:bg-[#171C22] border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                    <tr>
                      <th className="px-4 py-3 font-bold">شماره سفارش</th>
                      <th className="px-4 py-3 font-bold">مشتری</th>
                      <th className="px-4 py-3 font-bold">مبلغ کل</th>
                      <th className="px-4 py-3 font-bold">وضعیت</th>
                      <th className="px-4 py-3 font-bold">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                    {visibleOrders.map((o) => (
                      <tr key={o.orderId}>
                        <td className="px-4 py-3.5 font-mono-tabular font-bold">{o.orderId}</td>
                        <td className="px-4 py-3.5">
                          <p className="font-bold">{o.customer.fullName}</p>
                          <p className="text-[11px] text-neutral-500">{o.customer.city} · {o.customer.phone}</p>
                        </td>
                        <td className="px-4 py-3.5 font-bold tabular-nums">{formatToman(o.totalAmount)}</td>
                        <td className="px-4 py-3.5">
                          <select
                            value={o.status}
                            onChange={(e) => handleUpdateOrderStatus(o.orderId, e.target.value as OrderStatus)}
                            className="px-2.5 py-1.5 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0E11]"
                          >
                            {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                              <option key={st} value={st}>{ORDER_STATUS_LABELS[st]}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedOrder(o)}
                              className="px-2.5 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 font-semibold hover:text-[#B1005D] dark:hover:text-[#3BD1C9] cursor-pointer"
                            >
                              جزئیات
                            </button>
                            {role === "super_admin" && (
                              confirmDeleteKey === `ord:${o.orderId}` ? (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteOrder(o.orderId)}
                                  className="px-2.5 py-1 rounded-md bg-red-600 text-white font-bold cursor-pointer"
                                >
                                  تأیید حذف
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(`ord:${o.orderId}`)}
                                  className="p-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 text-neutral-500 hover:text-red-600 cursor-pointer"
                                  aria-label="حذف سفارش"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ==================== DISCOUNTS ==================== */}
        {activeTab === "discounts" && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-extrabold">کدهای تخفیف</h1>
              <p className="text-xs text-neutral-500 mt-1">تعریف، فعال‌سازی و مدیریت کدهای تخفیف فروشگاه</p>
            </div>

            <form
              onSubmit={handleCreateDiscount}
              className="p-5 rounded-xl bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
            >
              <label className="sm:col-span-3 block">
                <span className="text-xs text-neutral-500">کد تخفیف (انگلیسی)</span>
                <input
                  required
                  dir="ltr"
                  value={newDiscCode}
                  onChange={(e) => setNewDiscCode(e.target.value)}
                  placeholder="BAHAR20"
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent"
                />
              </label>
              <label className="sm:col-span-2 block">
                <span className="text-xs text-neutral-500">درصد تخفیف</span>
                <input
                  required
                  type="number"
                  min={1}
                  max={90}
                  value={newDiscPercent}
                  onChange={(e) => setNewDiscPercent(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent tabular-nums"
                />
              </label>
              <label className="sm:col-span-5 block">
                <span className="text-xs text-neutral-500">توضیح کوتاه</span>
                <input
                  value={newDiscDesc}
                  onChange={(e) => setNewDiscDesc(e.target.value)}
                  placeholder="مثلاً ویژه نمایشگاه کتاب"
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent"
                />
              </label>
              <button
                type="submit"
                className="sm:col-span-2 py-2.5 rounded-lg bg-[#B1005D] hover:bg-[#8E004A] text-white text-xs font-bold cursor-pointer"
              >
                ثبت کد
              </button>
            </form>

            <div className="bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800 rounded-xl divide-y divide-neutral-200 dark:divide-neutral-800">
              {discounts.map((d) => (
                <div key={d.code} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-mono-tabular text-sm font-extrabold">{d.code} — {toPersianDigits(Math.round(d.rate * 100))}٪</p>
                    <p className="text-neutral-500 mt-0.5">{d.description || "بدون توضیح"} · دفعات استفاده: {toPersianDigits(d.usedCount)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleDiscount(d)}
                      className={`px-3 py-1.5 rounded-md font-bold cursor-pointer border ${
                        d.active
                          ? "border-emerald-300 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400"
                          : "border-neutral-300 text-neutral-500 dark:border-neutral-700"
                      }`}
                    >
                      {d.active ? "فعال" : "غیرفعال"}
                    </button>
                    {confirmDeleteKey === `disc:${d.code}` ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteDiscount(d.code)}
                        className="px-2.5 py-1.5 rounded-md bg-red-600 text-white font-bold cursor-pointer"
                      >
                        تأیید حذف
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteKey(`disc:${d.code}`)}
                        className="p-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 text-neutral-500 hover:text-red-600 cursor-pointer"
                        aria-label="حذف کد تخفیف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================== NEWSLETTER ==================== */}
        {activeTab === "newsletter" && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold">مشترکین خبرنامه ({toPersianDigits(subscribers.length)})</h1>
                <p className="text-xs text-neutral-500 mt-1">ایمیل‌های ثبت‌شده از فرم خبرنامه فوتر سایت</p>
              </div>
              {subscribers.length > 0 && (
                <button
                  type="button"
                  onClick={handleCopyEmails}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-bold cursor-pointer"
                >
                  {copiedEmails ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedEmails ? "کپی شد" : "کپی همه ایمیل‌ها"}</span>
                </button>
              )}
            </div>

            <div className="bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800 rounded-xl divide-y divide-neutral-200 dark:divide-neutral-800">
              {subscribers.length === 0 ? (
                <p className="p-10 text-center text-sm text-neutral-500">هنوز ایمیلی در خبرنامه ثبت نشده است.</p>
              ) : (
                subscribers.map((s) => (
                  <div key={s.email} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p dir="ltr" className="font-mono-tabular font-semibold text-right">{s.email}</p>
                      <p className="text-neutral-500 mt-0.5">{new Date(s.subscribedAt).toLocaleDateString("fa-IR")}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteSubscriber(s.email)}
                      className="p-1.5 text-neutral-400 hover:text-red-600 cursor-pointer"
                      aria-label="حذف مشترک"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ==================== USERS & RBAC ==================== */}
        {activeTab === "users" && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-extrabold">کاربران و سطوح دسترسی</h1>
              <p className="text-xs text-neutral-500 mt-1">
                تعریف مدیر ارشد، دبیر تحریریه و مدیر فروشگاه با رمزنگاری امن رمز عبور
              </p>
            </div>

            <form
              onSubmit={handleCreateUser}
              className="p-5 rounded-xl bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
            >
              <label className="block">
                <span className="text-xs text-neutral-500">نام کامل</span>
                <input required value={newUserName} onChange={(e) => setNewUserName(e.target.value)} className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
              </label>
              <label className="block">
                <span className="text-xs text-neutral-500">ایمیل</span>
                <input required dir="ltr" type="email" value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)} className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
              </label>
              <label className="block">
                <span className="text-xs text-neutral-500">نقش</span>
                <select value={newUserRole} onChange={(e) => setNewUserRole(e.target.value as AdminRole)} className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0E11]">
                  <option value="editor">دبیر تحریریه</option>
                  <option value="store_manager">مدیر فروشگاه</option>
                  <option value="super_admin">مدیر ارشد</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs text-neutral-500">رمز عبور (حداقل ۸)</span>
                <input required minLength={8} dir="ltr" type="password" value={newUserPassword} onChange={(e) => setNewUserPassword(e.target.value)} className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
              </label>
              <button type="submit" className="py-2.5 rounded-lg bg-[#B1005D] hover:bg-[#8E004A] text-white text-xs font-bold cursor-pointer">
                افزودن کاربر
              </button>
            </form>

            <div className="bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800 rounded-xl divide-y divide-neutral-200 dark:divide-neutral-800">
              {users.length === 0 ? (
                <p className="p-8 text-center text-xs text-neutral-500">
                  در حال حاضر تنها از طریق رمز عبور سرور وارد شده‌اید. می‌توانید از فرم بالا حساب‌های مدیر تعریف کنید.
                </p>
              ) : (
                users.map((u) => (
                  <div key={u.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold">{u.name} {u.id === currentUser.id && <span className="text-[#14827C] dark:text-[#3BD1C9]">(شما)</span>}</p>
                      <p dir="ltr" className="text-neutral-500 font-mono-tabular mt-0.5 text-right">{u.email}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={u.role}
                        onChange={(e) => handleUpdateUser(u.id, { role: e.target.value as AdminRole })}
                        className="px-2.5 py-1.5 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0E11]"
                      >
                        <option value="super_admin">مدیر ارشد</option>
                        <option value="editor">دبیر تحریریه</option>
                        <option value="store_manager">مدیر فروشگاه</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleUpdateUser(u.id, { active: !u.active })}
                        className={`px-3 py-1.5 rounded-md font-bold border cursor-pointer ${
                          u.active ? "border-emerald-300 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400" : "border-neutral-300 text-neutral-500"
                        }`}
                      >
                        {u.active ? "فعال" : "مسدود"}
                      </button>
                      {u.id !== currentUser.id && (
                        confirmDeleteKey === `usr:${u.id}` ? (
                          <button type="button" onClick={() => handleDeleteUser(u.id)} className="px-2.5 py-1.5 rounded-md bg-red-600 text-white font-bold cursor-pointer">
                            تأیید حذف
                          </button>
                        ) : (
                          <button type="button" onClick={() => setConfirmDeleteKey(`usr:${u.id}`)} className="p-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 text-neutral-500 hover:text-red-600 cursor-pointer" aria-label="حذف کاربر">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ==================== SETTINGS ==================== */}
        {activeTab === "settings" && settings && (
          <form onSubmit={handleSaveSettings} className="space-y-6 max-w-3xl">
            <div>
              <h1 className="text-2xl font-extrabold">تنظیمات عمومی سایت و فروشگاه</h1>
              <p className="text-xs text-neutral-500 mt-1">
                تغییرات این بخش بلافاصله در هدر، فوتر و محاسبات ارسال سبد خرید اعمال می‌شوند.
              </p>
            </div>

            <div className="p-6 rounded-xl bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-semibold">عنوان نشریه</span>
                  <input value={settings.siteTitle} onChange={(e) => setSettings({ ...settings, siteTitle: e.target.value })} className="mt-1.5 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold">شعار زیرعنوان</span>
                  <input value={settings.tagline} onChange={(e) => setSettings({ ...settings, tagline: e.target.value })} className="mt-1.5 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-semibold">پیام اطلاع‌رسانی بالای صفحه (خالی = پنهان)</span>
                <input value={settings.announcement} onChange={(e) => setSettings({ ...settings, announcement: e.target.value })} placeholder="مثلاً ارسال رایگان سفارش‌های بالای ۱٬۲۰۰٬۰۰۰ تومان" className="mt-1.5 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                <label className="block">
                  <span className="text-xs font-semibold">سقف ارسال رایگان (تومان)</span>
                  <input type="number" min={0} value={settings.freeShippingThreshold} onChange={(e) => setSettings({ ...settings, freeShippingThreshold: Number(e.target.value) })} className="mt-1.5 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent tabular-nums" />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold">هزینه پست پیشتاز</span>
                  <input type="number" min={0} value={settings.expressShippingCost} onChange={(e) => setSettings({ ...settings, expressShippingCost: Number(e.target.value) })} className="mt-1.5 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent tabular-nums" />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold">هزینه پیک اختصاصی</span>
                  <input type="number" min={0} value={settings.courierShippingCost} onChange={(e) => setSettings({ ...settings, courierShippingCost: Number(e.target.value) })} className="mt-1.5 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent tabular-nums" />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-semibold">ایمیل تماس</span>
                  <input dir="ltr" type="email" value={settings.contactEmail} onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })} className="mt-1.5 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold">تلفن تماس</span>
                  <input dir="ltr" value={settings.contactPhone} onChange={(e) => setSettings({ ...settings, contactPhone: e.target.value })} className="mt-1.5 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-semibold">متن کپی‌رایت فوتر</span>
                <input value={settings.footerCopyright} onChange={(e) => setSettings({ ...settings, footerCopyright: e.target.value })} className="mt-1.5 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
              </label>

              <label className="flex items-center gap-2.5 text-xs font-semibold cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={settings.newsletterEnabled}
                  onChange={(e) => setSettings({ ...settings, newsletterEnabled: e.target.checked })}
                  className="w-4 h-4 accent-[#B1005D]"
                />
                <span>فرم عضویت در خبرنامه فعال باشد</span>
              </label>

              <button type="submit" className="px-6 py-2.5 rounded-lg bg-[#B1005D] hover:bg-[#8E004A] text-white text-sm font-bold cursor-pointer">
                ذخیره تنظیمات
              </button>
            </div>
          </form>
        )}

        {/* ==================== COMMENTS MODERATION ==================== */}
        {activeTab === "comments" && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold">مدیریت دیدگاه‌های خوانندگان</h1>
                <p className="text-xs text-neutral-500 mt-1">
                  بررسی، تأیید انتشار، رد یا حذف دیدگاه‌های ثبت‌شده در پای مقالات
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs">
                {(
                  [
                    { id: "all", label: "همه" },
                    { id: "pending", label: "در انتظار تأیید" },
                    { id: "approved", label: "تأییدشده" },
                    { id: "rejected", label: "ردشده" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCommentStatusFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer transition-colors ${
                      commentStatusFilter === f.id
                        ? "bg-[#B1005D] border-[#B1005D] text-white"
                        : "bg-white dark:bg-[#12161B] border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {comments.filter((c) =>
                commentStatusFilter === "all" ? true : c.status === commentStatusFilter
              ).length === 0 ? (
                <div className="bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800 rounded-xl p-10 text-center text-xs text-neutral-500">
                  دیدگاهی با این فیلتر یافت نشد.
                </div>
              ) : (
                comments
                  .filter((c) =>
                    commentStatusFilter === "all" ? true : c.status === commentStatusFilter
                  )
                  .map((c) => {
                    const confirmKey = `comment-${c.id}`;
                    const statusColor =
                      c.status === "approved"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900"
                        : c.status === "rejected"
                        ? "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900"
                        : "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900";
                    const statusText =
                      c.status === "approved"
                        ? "تأییدشده"
                        : c.status === "rejected"
                        ? "ردشده"
                        : "در انتظار تأیید";
                    return (
                      <div
                        key={c.id}
                        className="bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div className="space-y-1 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold">{c.authorName}</span>
                              {c.authorEmail && (
                                <span className="text-neutral-500" dir="ltr">
                                  ({c.authorEmail})
                                </span>
                              )}
                              <span className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${statusColor}`}>
                                {statusText}
                              </span>
                            </div>
                            <p className="text-neutral-500">
                              مقاله: <span className="font-semibold text-neutral-700 dark:text-neutral-300">{c.articleTitle || c.articleId}</span> · {new Date(c.createdAt).toLocaleString("fa-IR")}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-xs shrink-0">
                            {c.status !== "approved" && (
                              <button
                                type="button"
                                onClick={() => handleModerateComment(c.id, "approved")}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 text-white font-semibold hover:bg-emerald-700 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>تأیید</span>
                              </button>
                            )}
                            {c.status !== "rejected" && (
                              <button
                                type="button"
                                onClick={() => handleModerateComment(c.id, "rejected")}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-amber-500 text-white font-semibold hover:bg-amber-600 cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>رد</span>
                              </button>
                            )}
                            {confirmDeleteKey === confirmKey ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteComment(c.id)}
                                className="px-2.5 py-1.5 rounded-md bg-red-600 text-white font-bold cursor-pointer"
                              >
                                تأیید حذف
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(confirmKey)}
                                className="p-1.5 rounded-md text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                                title="حذف دیدگاه"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-200 whitespace-pre-line border-t border-neutral-100 dark:border-neutral-800 pt-2.5">
                          {c.body}
                        </p>
                      </div>
                    );
                  })
              )}
            </div>
          </div>
        )}

        {/* ==================== AD BANNERS ==================== */}
        {activeTab === "banners" && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-extrabold">مدیریت بنرهای تبلیغاتی</h1>
              <p className="text-xs text-neutral-500 mt-1">
                ویرایش متن، تصویر، لینک مقصد و وضعیت نمایش دو جایگاه تبلیغاتی صفحه نخست
              </p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {banners.map((banner) => {
                const isTop = banner.slot === "top-editorial";
                const uploadKey: "banner-top-editorial" | "banner-mid-feed" = isTop
                  ? "banner-top-editorial"
                  : "banner-mid-feed";
                return (
                  <div
                    key={banner.slot}
                    className="bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden flex flex-col"
                  >
                    <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3 bg-[#F9FAFA] dark:bg-[#14181D]">
                      <div>
                        <h2 className="text-sm font-bold">
                          {isTop ? "جایگاه اول: بنر زیر بخش اصلی (Hero)" : "جایگاه دوم: بنر میانه صفحه نخست"}
                        </h2>
                        <p className="text-[11px] text-neutral-500 mt-0.5 font-mono-tabular" dir="ltr">
                          slot: {banner.slot}
                        </p>
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={banner.active}
                          onChange={(e) => handleBannerChange(banner.slot, "active", e.target.checked)}
                          className="accent-[#B1005D]"
                        />
                        <span>{banner.active ? "فعال" : "غیرفعال"}</span>
                      </label>
                    </div>

                    <div className="p-5 space-y-4 text-xs flex-1">
                      <div className="relative h-36 rounded-lg overflow-hidden bg-[#0E1216] border border-neutral-200 dark:border-neutral-800">
                        {banner.image ? (
                          <img
                            src={banner.image}
                            alt={banner.title}
                            className="w-full h-full object-cover opacity-85"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-neutral-500">
                            بدون تصویر پس‌زمینه
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-l from-black/80 via-black/45 to-transparent p-4 flex flex-col justify-end text-white">
                          <span className="text-[10px] font-bold text-[#3BD1C9]">{banner.label || "برچسب تبلیغ"}</span>
                          <p className="text-sm font-extrabold line-clamp-1 mt-0.5">{banner.title}</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="block space-y-1">
                          <span className="font-semibold text-neutral-600 dark:text-neutral-300">برچسب کوچک</span>
                          <input
                            type="text"
                            value={banner.label}
                            onChange={(e) => handleBannerChange(banner.slot, "label", e.target.value)}
                            placeholder="پیشنهاد ویژه تبلیغاتی"
                            className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-transparent"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="font-semibold text-neutral-600 dark:text-neutral-300">متن دکمه</span>
                          <input
                            type="text"
                            value={banner.ctaLabel}
                            onChange={(e) => handleBannerChange(banner.slot, "ctaLabel", e.target.value)}
                            placeholder="مشاهده جزئیات"
                            className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-transparent"
                          />
                        </label>
                      </div>

                      <label className="block space-y-1">
                        <span className="font-semibold text-neutral-600 dark:text-neutral-300">عنوان اصلی بنر</span>
                        <input
                          type="text"
                          value={banner.title}
                          onChange={(e) => handleBannerChange(banner.slot, "title", e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-transparent"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="font-semibold text-neutral-600 dark:text-neutral-300">توضیح کوتاه</span>
                        <textarea
                          rows={2}
                          value={banner.subtitle}
                          onChange={(e) => handleBannerChange(banner.slot, "subtitle", e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-transparent resize-none"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="font-semibold text-neutral-600 dark:text-neutral-300">لینک مقصد (داخلی یا https)</span>
                        <input
                          type="text"
                          dir="ltr"
                          value={banner.linkUrl}
                          onChange={(e) => handleBannerChange(banner.slot, "linkUrl", e.target.value)}
                          placeholder="/contact یا https://example.com"
                          className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-transparent font-mono-tabular"
                        />
                      </label>

                      <div className="space-y-1.5">
                        <span className="font-semibold text-neutral-600 dark:text-neutral-300">نشانی تصویر بنر</span>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            dir="ltr"
                            value={banner.image || ""}
                            onChange={(e) => handleBannerChange(banner.slot, "image", e.target.value)}
                            placeholder="https://... یا آپلود مستقیم"
                            className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-transparent font-mono-tabular"
                          />
                          <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer shrink-0 font-semibold">
                            {uploadingField === uploadKey ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                            <span>آپلود تصویر</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              disabled={uploadingField === uploadKey}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) void uploadFileToServer(file, "images", uploadKey);
                                e.target.value = "";
                              }}
                            />
                          </label>
                        </div>
                      </div>

                      <div className="pt-2 flex justify-end">
                        <button
                          type="button"
                          disabled={savingBannerSlot === banner.slot}
                          onClick={() => handleSaveBanner(banner)}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#B1005D] text-white font-bold hover:bg-[#8E004A] transition-colors cursor-pointer disabled:opacity-60"
                        >
                          {savingBannerSlot === banner.slot ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Check className="w-4 h-4" />
                          )}
                          <span>ذخیره تغییرات بنر</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== CONTACT MESSAGES ==================== */}
        {activeTab === "messages" && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold">پیام‌های تماس با ما</h1>
                <p className="text-xs text-neutral-500 mt-1">
                  درخواست‌های تبلیغات، همکاری تحریریه، پشتیبانی فروشگاه و پیام‌های ارسالی کاربران
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs">
                {(
                  [
                    { id: "all", label: "همه" },
                    { id: "unread", label: "خوانده‌نشده" },
                    { id: "read", label: "خوانده‌شده" },
                    { id: "replied", label: "پاسخ‌داده‌شده" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setMessageStatusFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer transition-colors ${
                      messageStatusFilter === f.id
                        ? "bg-[#B1005D] border-[#B1005D] text-white"
                        : "bg-white dark:bg-[#12161B] border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {messages.filter((m) =>
                messageStatusFilter === "all" ? true : m.status === messageStatusFilter
              ).length === 0 ? (
                <div className="bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800 rounded-xl p-10 text-center text-xs text-neutral-500">
                  پیامی با این فیلتر یافت نشد.
                </div>
              ) : (
                messages
                  .filter((m) =>
                    messageStatusFilter === "all" ? true : m.status === messageStatusFilter
                  )
                  .map((m) => {
                    const confirmKey = `message-${m.id}`;
                    const statusClass =
                      m.status === "replied"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900"
                        : m.status === "read"
                        ? "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900"
                        : "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900";
                    const statusLabel =
                      m.status === "replied"
                        ? "پاسخ‌داده‌شده"
                        : m.status === "read"
                        ? "خوانده‌شده"
                        : "خوانده‌نشده";
                    return (
                      <div
                        key={m.id}
                        className="bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div className="space-y-1 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold">{m.fullName}</span>
                              <span className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${statusClass}`}>
                                {statusLabel}
                              </span>
                            </div>
                            <p className="text-neutral-500">
                              موضوع: <span className="font-semibold text-neutral-700 dark:text-neutral-300">{m.subject}</span>
                              {" · "}
                              <span dir="ltr">{m.email}</span>
                              {m.phone ? (
                                <>
                                  {" · "}
                                  <span dir="ltr" className="font-mono-tabular">{m.phone}</span>
                                </>
                              ) : null}
                              {" · "}
                              {new Date(m.createdAt).toLocaleString("fa-IR")}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-xs shrink-0">
                            {m.status === "unread" && (
                              <button
                                type="button"
                                onClick={() => handleUpdateMessageStatus(m.id, "read")}
                                className="px-2.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 font-semibold hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                              >
                                خوانده شد
                              </button>
                            )}
                            {m.status !== "replied" && (
                              <button
                                type="button"
                                onClick={() => handleUpdateMessageStatus(m.id, "replied")}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 text-white font-semibold hover:bg-emerald-700 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>پاسخ داده شد</span>
                              </button>
                            )}
                            {confirmDeleteKey === confirmKey ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteMessage(m.id)}
                                className="px-2.5 py-1.5 rounded-md bg-red-600 text-white font-bold cursor-pointer"
                              >
                                تأیید حذف
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(confirmKey)}
                                className="p-1.5 rounded-md text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                                title="حذف پیام"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-200 whitespace-pre-line border-t border-neutral-100 dark:border-neutral-800 pt-2.5">
                          {m.message}
                        </p>
                      </div>
                    );
                  })
              )}
            </div>
          </div>
        )}

        {/* ==================== AUDIT LOG ==================== */}
        {activeTab === "audit" && (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-extrabold">گزارش فعالیت‌های مدیران</h1>
              <p className="text-xs text-neutral-500 mt-1">تاریخچه عملیات انجام‌شده در کنترل‌پنل</p>
            </div>
            <div className="bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800 rounded-xl divide-y divide-neutral-200 dark:divide-neutral-800 text-xs">
              {auditEntries.length === 0 ? (
                <p className="p-10 text-center text-neutral-500">هنوز فعالیتی ثبت نشده است.</p>
              ) : (
                auditEntries.map((entry) => (
                  <div key={entry.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="font-bold">{entry.details}</p>
                      <p className="text-neutral-500 mt-0.5">
                        {entry.actorName} ({ROLE_LABELS[entry.actorRole]}) · <span className="font-mono-tabular">{entry.action}</span>
                      </p>
                    </div>
                    <span className="text-neutral-400 font-mono-tabular shrink-0">
                      {new Date(entry.createdAt).toLocaleString("fa-IR")}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>

      {/* ==================== ARTICLE EDITOR MODAL ==================== */}
      {articleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800 shadow-2xl">
            <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <h2 className="text-base font-bold">{editingArticle ? "ویرایش مطلب" : "افزودن مطلب جدید"}</h2>
              <button type="button" onClick={() => setArticleModalOpen(false)} className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSaveArticle} className="p-6 space-y-4 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-dashed border-[#2DBDB6] bg-[#2DBDB6]/5">
                <div className="space-y-0.5">
                  <p className="font-bold text-neutral-900 dark:text-neutral-100">ورود سریع از فایل Word (.docx)</p>
                  <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                    تیتر، لید، خلاصه، زمان مطالعه، متن کامل (با تیترهای داخلی و نقل‌قول) و اولین تصویر داخلی به‌طور خودکار پر می‌شود.
                  </p>
                </div>
                <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#14827C] hover:bg-[#0F6964] text-white font-bold cursor-pointer shrink-0">
                  {docxImporting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{docxImporting ? "در حال خواندن..." : "انتخاب فایل .docx"}</span>
                  <input
                    type="file"
                    accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    className="hidden"
                    disabled={docxImporting}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleImportDocxToForm(file);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block sm:col-span-2">
                  <span className="font-semibold">تیتر مطلب *</span>
                  <input required value={artForm.title} onChange={(e) => setArtForm({ ...artForm, title: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </label>
                <label className="block sm:col-span-2">
                  <span className="font-semibold">روتیتر / لید</span>
                  <textarea rows={2} value={artForm.subtitle} onChange={(e) => setArtForm({ ...artForm, subtitle: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </label>
                <label className="block">
                  <span className="font-semibold">دسته‌بندی *</span>
                  <select value={artForm.category} onChange={(e) => setArtForm({ ...artForm, category: e.target.value as CategoryId })} className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0E11]">
                    {ALL_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{CATEGORY_LABELS[cat]}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold">وضعیت انتشار</span>
                  <select value={artForm.status} onChange={(e) => setArtForm({ ...artForm, status: e.target.value as "published" | "draft" })} className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0E11]">
                    <option value="published">منتشرشده در سایت</option>
                    <option value="draft">پیش‌نویس (مخفی)</option>
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold">نویسنده</span>
                  <input value={artForm.author} onChange={(e) => setArtForm({ ...artForm, author: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </label>
                <label className="block">
                  <span className="font-semibold">زمان مطالعه</span>
                  <input value={artForm.readTime} onChange={(e) => setArtForm({ ...artForm, readTime: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </label>
                <div className="sm:col-span-2 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">تصویر شاخص (آپلود مستقیم به Supabase Storage یا URL)</span>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2DBDB6] text-[#14827C] dark:text-[#3BD1C9] font-semibold cursor-pointer hover:bg-[#2DBDB6]/10">
                      {uploadingField === "article-image" ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>{uploadingField === "article-image" ? "در حال آپلود..." : "آپلود تصویر"}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="hidden"
                        disabled={uploadingField !== null}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void uploadFileToServer(file, "images", "article-image");
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                  <input dir="ltr" placeholder="https://..." value={artForm.image} onChange={(e) => setArtForm({ ...artForm, image: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </div>
                <div className="sm:col-span-2 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">فایل PDF مقاله / فصلنامه (اختیاری — تا ۱۲ مگابایت)</span>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#B1005D] text-[#B1005D] dark:border-[#F07AB4] dark:text-[#F07AB4] font-semibold cursor-pointer hover:bg-[#B1005D]/10">
                      {uploadingField === "article-pdf" ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileDown className="w-3.5 h-3.5" />
                      )}
                      <span>{uploadingField === "article-pdf" ? "در حال آپلود PDF..." : "آپلود فایل PDF"}</span>
                      <input
                        type="file"
                        accept="application/pdf"
                        className="hidden"
                        disabled={uploadingField !== null}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void uploadFileToServer(file, "pdfs", "article-pdf");
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                  <input dir="ltr" placeholder="https://.../*.pdf" value={artForm.pdfUrl} onChange={(e) => setArtForm({ ...artForm, pdfUrl: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </div>
                <label className="block sm:col-span-2">
                  <span className="font-semibold">خلاصه کوتاه</span>
                  <textarea rows={2} value={artForm.summary} onChange={(e) => setArtForm({ ...artForm, summary: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </label>
                <label className="block sm:col-span-2">
                  <span className="font-semibold">نکات کلیدی (هر خط یک نکته)</span>
                  <textarea rows={3} value={artForm.keyTakeawaysText} onChange={(e) => setArtForm({ ...artForm, keyTakeawaysText: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </label>
                <label className="block sm:col-span-2">
                  <span className="font-semibold">متن کامل مطلب * (پاراگراف‌ها با یک خط خالی جدا شوند؛ برای تیتر با ## و برای نقل‌قول با &gt; شروع کنید)</span>
                  <textarea required rows={7} value={artForm.contentText} onChange={(e) => setArtForm({ ...artForm, contentText: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm leading-7 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </label>
              </div>
              <label className="flex items-center gap-2 font-semibold cursor-pointer">
                <input type="checkbox" checked={artForm.featured} onChange={(e) => setArtForm({ ...artForm, featured: e.target.checked })} className="w-4 h-4 accent-[#B1005D]" />
                <span>نمایش به عنوان مطلب ویژه</span>
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-200 dark:border-neutral-800">
                <button type="button" onClick={() => setArticleModalOpen(false)} className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 cursor-pointer">انصراف</button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-[#B1005D] hover:bg-[#8E004A] text-white font-bold cursor-pointer">ذخیره مطلب</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== PRODUCT EDITOR MODAL ==================== */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800 shadow-2xl">
            <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <h2 className="text-base font-bold">{editingProduct ? "ویرایش محصول" : "افزودن محصول جدید"}</h2>
              <button type="button" onClick={() => setProductModalOpen(false)} className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSaveProduct} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block sm:col-span-2">
                  <span className="font-semibold">نام کتاب یا محصول *</span>
                  <input required value={prdForm.title} onChange={(e) => setPrdForm({ ...prdForm, title: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </label>
                <label className="block sm:col-span-2">
                  <span className="font-semibold">نویسنده / سازنده / ناشر</span>
                  <input value={prdForm.authorOrMaker} onChange={(e) => setPrdForm({ ...prdForm, authorOrMaker: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </label>
                <label className="block">
                  <span className="font-semibold">گروه محصول</span>
                  <select
                    value={prdForm.category}
                    onChange={(e) => {
                      const val = e.target.value as Exclude<ProductCategoryId, "all">;
                      const opt = PRODUCT_CATEGORY_OPTIONS.find((o) => o.id === val);
                      setPrdForm({ ...prdForm, category: val, categoryLabel: opt?.label || prdForm.categoryLabel });
                    }}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0E11]"
                  >
                    {PRODUCT_CATEGORY_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>{o.label}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold">برچسب نمایش</span>
                  <input value={prdForm.categoryLabel} onChange={(e) => setPrdForm({ ...prdForm, categoryLabel: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </label>
                <label className="block">
                  <span className="font-semibold">قیمت (تومان) *</span>
                  <input required type="number" min={1000} value={prdForm.price} onChange={(e) => setPrdForm({ ...prdForm, price: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent tabular-nums" />
                </label>
                <label className="block">
                  <span className="font-semibold">قیمت قبلی (اختیاری)</span>
                  <input type="number" min={0} value={prdForm.oldPrice} onChange={(e) => setPrdForm({ ...prdForm, oldPrice: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent tabular-nums" />
                </label>
                <label className="block">
                  <span className="font-semibold">موجودی انبار *</span>
                  <input required type="number" min={0} value={prdForm.stock} onChange={(e) => setPrdForm({ ...prdForm, stock: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent tabular-nums" />
                </label>
                <div className="block sm:col-span-2 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">تصویر محصول (آپلود مستقیم یا URL)</span>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2DBDB6] text-[#14827C] dark:text-[#3BD1C9] font-semibold cursor-pointer hover:bg-[#2DBDB6]/10">
                      {uploadingField === "product-image" ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>{uploadingField === "product-image" ? "در حال آپلود..." : "آپلود تصویر"}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="hidden"
                        disabled={uploadingField !== null}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void uploadFileToServer(file, "images", "product-image");
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                  <input dir="ltr" placeholder="https://..." value={prdForm.image} onChange={(e) => setPrdForm({ ...prdForm, image: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </div>
                <label className="block sm:col-span-2">
                  <span className="font-semibold">معرفی محصول</span>
                  <textarea rows={3} value={prdForm.synopsis} onChange={(e) => setPrdForm({ ...prdForm, synopsis: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </label>
                <label className="block sm:col-span-2">
                  <span className="font-semibold">مشخصات فنی (هر خط: عنوان: مقدار)</span>
                  <textarea rows={3} value={prdForm.specsText} onChange={(e) => setPrdForm({ ...prdForm, specsText: e.target.value })} placeholder="تعداد صفحات: ۳۲۰ صفحه" className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </label>
              </div>
              <div className="flex items-center gap-6">
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={prdForm.active} onChange={(e) => setPrdForm({ ...prdForm, active: e.target.checked })} className="w-4 h-4 accent-[#B1005D]" />
                  <span>فعال در فروشگاه</span>
                </label>
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={prdForm.featured} onChange={(e) => setPrdForm({ ...prdForm, featured: e.target.checked })} className="w-4 h-4 accent-[#B1005D]" />
                  <span>محصول ویژه</span>
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-200 dark:border-neutral-800">
                <button type="button" onClick={() => setProductModalOpen(false)} className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 cursor-pointer">انصراف</button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-[#B1005D] hover:bg-[#8E004A] text-white font-bold cursor-pointer">ذخیره محصول</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== ORDER DETAIL MODAL ==================== */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#12161B] border border-neutral-200 dark:border-neutral-800 shadow-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800">
              <h2 className="text-base font-bold font-mono-tabular">سفارش {selectedOrder.orderId}</h2>
              <button type="button" onClick={() => setSelectedOrder(null)} className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-1.5 leading-6">
              <p><strong>گیرنده:</strong> {selectedOrder.customer.fullName}</p>
              <p><strong>شماره تماس:</strong> {selectedOrder.customer.phone}</p>
              <p><strong>شهر / کد پستی:</strong> {selectedOrder.customer.city} · {selectedOrder.customer.postalCode || "—"}</p>
              <p><strong>نشانی:</strong> {selectedOrder.customer.address}</p>
              <p><strong>کد مرجع:</strong> <span className="font-mono-tabular">{selectedOrder.refId}</span></p>
            </div>
            <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3 space-y-2">
              {selectedOrder.items.map((line) => (
                <div key={line.id} className="flex justify-between">
                  <span>{line.title} × {toPersianDigits(line.quantity)}</span>
                  <span className="font-bold tabular-nums">{formatToman(line.lineTotal)}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 border-t border-neutral-200 dark:border-neutral-800 text-sm font-extrabold">
                <span>مبلغ کل</span>
                <span className="tabular-nums">{formatToman(selectedOrder.totalAmount)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
