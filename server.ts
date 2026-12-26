import express from "express";
import type { Request, Response, NextFunction } from "express";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { INITIAL_ARTICLES } from "./src/data/articles.ts";
import { PRODUCTS as INITIAL_PRODUCTS } from "./src/data/products.ts";
import type {
  AdminRole,
  AdminUserPublic,
  Article,
  ArticleBlock,
  AuditEntry,
  CategoryId,
  DiscountCode,
  NewsletterSubscriber,
  OrderRecord,
  OrderStatus,
  Product,
  ProductCategoryId,
  SiteSettings,
} from "./src/types.ts";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

let cachedAi: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY ?? "").trim();
  if (!apiKey) return null;
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  }
  return cachedAi;
}

// Runtime session secret (in-memory fallback so no hardcoded secret ever exists)
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

// Confined server-side JSON database path
const DATA_DIR = path.resolve(__dirname, "data");
const DB_FILE = path.resolve(DATA_DIR, "db.json");
const DB_TMP = path.resolve(DATA_DIR, "db.tmp.json");
if (!DB_FILE.startsWith(DATA_DIR + path.sep) || !DB_TMP.startsWith(DATA_DIR + path.sep)) {
  throw new Error("Invalid database path confinement");
}

const VALID_CATEGORIES = new Set<CategoryId>([
  "iran-tech",
  "world-tech",
  "datacenter-network",
  "management",
  "personal-growth",
  "caricature",
  "entertainment",
  "editorial",
  "quarterly-archive",
  "success-story",
]);

const VALID_PRODUCT_CATEGORIES = new Set<Exclude<ProductCategoryId, "all">>([
  "tech-books",
  "business-books",
  "growth-books",
  "cultural-goods",
]);

const VALID_ROLES = new Set<AdminRole>(["super_admin", "editor", "store_manager"]);

const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  "awaiting_payment",
  "paid",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "failed",
]);

const VALID_COVER_VARIANTS = new Set(["blue", "slate", "umber", "forest", "ink"]);

interface AdminUserRecord extends AdminUserPublic {
  passwordSalt: string;
  passwordHash: string;
}

interface DatabaseSchema {
  articles: Article[];
  products: Product[];
  orders: OrderRecord[];
  discounts: DiscountCode[];
  newsletter: NewsletterSubscriber[];
  settings: SiteSettings;
  users: AdminUserRecord[];
  audit: AuditEntry[];
}

interface SessionPayload {
  jti: string;
  sub: string;
  name: string;
  email: string;
  role: AdminRole;
  exp: number;
  isEnvAdmin?: boolean;
}

interface AuthedRequest extends Request {
  admin?: SessionPayload;
}

const revokedTokens = new Set<string>();
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

const DEFAULT_SETTINGS: SiteSettings = {
  siteTitle: "نشریه ویراگستر",
  tagline: "نشریه فناوری، مرکز داده، مدیریت و فرهنگ",
  announcement: "",
  freeShippingThreshold: 1200000,
  expressShippingCost: 55000,
  courierShippingCost: 85000,
  newsletterEnabled: true,
  contactEmail: "info@viragostar.ir",
  contactPhone: "021-88000000",
  footerCopyright: "© ۱۴۰۵ نشریه ویراگستر. تمامی حقوق مادی و معنوی برای تحریریه و انتشارات ویراگستر محفوظ است.",
};

function createSeedDatabase(): DatabaseSchema {
  const now = new Date().toISOString();
  return {
    articles: INITIAL_ARTICLES.map((a) => ({
      ...a,
      status: a.status ?? "published",
      updatedAt: now,
    })),
    products: INITIAL_PRODUCTS.map((p) => ({
      ...p,
      active: p.active ?? true,
    })),
    orders: [],
    discounts: [
      {
        code: "VIRA10",
        rate: 0.1,
        active: true,
        description: "تخفیف ۱۰ درصدی خوانندگان ویراگستر",
        usedCount: 0,
        createdAt: now,
      },
      {
        code: "KETAB15",
        rate: 0.15,
        active: true,
        description: "تخفیف ۱۵ درصدی خرید کتاب",
        usedCount: 0,
        createdAt: now,
      },
    ],
    newsletter: [],
    settings: { ...DEFAULT_SETTINGS },
    users: [],
    audit: [],
  };
}

function loadDatabase(): DatabaseSchema {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const seed = createSeedDatabase();
    saveDatabase(seed);
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const seed = createSeedDatabase();
    return {
      articles: Array.isArray(parsed.articles) ? parsed.articles : seed.articles,
      products: Array.isArray(parsed.products) ? parsed.products : seed.products,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      discounts: Array.isArray(parsed.discounts) ? parsed.discounts : seed.discounts,
      newsletter: Array.isArray(parsed.newsletter) ? parsed.newsletter : [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      users: Array.isArray(parsed.users) ? parsed.users : [],
      audit: Array.isArray(parsed.audit) ? parsed.audit : [],
    };
  } catch (err) {
    console.error("Failed to read data/db.json, initializing fresh database:", err);
    const seed = createSeedDatabase();
    saveDatabase(seed);
    return seed;
  }
}

function saveDatabase(data: DatabaseSchema): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_TMP, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(DB_TMP, DB_FILE);
}

const db: DatabaseSchema = loadDatabase();

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(storedHash, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE ?? "").trim();
}

function toBase64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(input: string): string {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4;
  return Buffer.from(pad ? normalized + "=".repeat(4 - pad) : normalized, "base64").toString("utf8");
}

function signToken(payload: Omit<SessionPayload, "jti" | "exp">): string {
  const fullPayload: SessionPayload = {
    ...payload,
    jti: crypto.randomUUID(),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const body = toBase64Url(JSON.stringify(fullPayload));
  const sig = toBase64Url(crypto.createHmac("sha256", SESSION_SECRET).update(body).digest());
  return `${body}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = toBase64Url(crypto.createHmac("sha256", SESSION_SECRET).update(body).digest());
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(fromBase64Url(body)) as SessionPayload;
    if (!parsed || typeof parsed.exp !== "number" || Date.now() > parsed.exp) return null;
    if (!parsed.jti || revokedTokens.has(parsed.jti)) return null;
    if (!VALID_ROLES.has(parsed.role)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function stripPassword(user: AdminUserRecord): AdminUserPublic {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    active: user.active,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
  };
}

function recordAudit(actor: SessionPayload, action: string, target: string, details: string): void {
  const entry: AuditEntry = {
    id: `aud-${crypto.randomBytes(6).toString("hex")}`,
    actorName: actor.name,
    actorEmail: actor.email,
    actorRole: actor.role,
    action,
    target,
    details: details.slice(0, 300),
    createdAt: new Date().toISOString(),
  };
  db.audit.unshift(entry);
  if (db.audit.length > 250) {
    db.audit = db.audit.slice(0, 250);
  }
}

function isSafeMediaUrl(raw?: string): boolean {
  if (!raw) return true;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/assets/") || trimmed.startsWith("/src/assets/")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function sanitizeId(raw: string, prefix: string): string {
  const cleaned = String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
  return cleaned || `${prefix}-${crypto.randomBytes(4).toString("hex")}`;
}

function safeJsonParse(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const withoutFences = trimmed
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(withoutFences);
  } catch {
    const start = withoutFences.indexOf("{");
    const end = withoutFences.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(withoutFences.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const record = loginAttempts.get(ip);
  if (!record || now > record.resetAt) return true;
  return record.count < 10;
}

function registerFailedLogin(ip: string): void {
  const now = Date.now();
  const record = loginAttempts.get(ip);
  if (!record || now > record.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    record.count += 1;
  }
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "برای دسترسی به کنترل‌پنل باید وارد حساب مدیریت شوید." });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: "نشست کاربری نامعتبر یا منقضی شده است. لطفاً دوباره وارد شوید." });
    return;
  }
  if (!payload.isEnvAdmin) {
    const user = db.users.find((u) => u.id === payload.sub);
    if (!user || !user.active) {
      res.status(403).json({ error: "حساب کاربری شما غیرفعال یا حذف شده است." });
      return;
    }
    payload.role = user.role;
    payload.name = user.name;
    payload.email = user.email;
  }
  req.admin = payload;
  next();
}

function requireRoles(...roles: AdminRole[]) {
  const allowed = new Set(roles);
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.admin || !allowed.has(req.admin.role)) {
      res.status(403).json({ error: "سطح دسترسی حساب شما برای انجام این عملیات کافی نیست." });
      return;
    }
    next();
  };
}

function stockLabelFor(stock: number): string {
  if (stock <= 0) return "ناموجود";
  if (stock <= 5) return "موجودی محدود";
  return "موجود در انبار";
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("403") || msg.includes("PERMISSION_DENIED") || msg.includes("API_KEY_INVALID")) {
    return {
      status: 502,
      message: "کلید اتصال هوش مصنوعی معتبر نیست یا تنظیم نشده است. لطفاً بخش Settings > Secrets را بررسی کنید.",
    };
  }
  if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "سقف درخواست سرویس هوش مصنوعی موقتاً تکمیل شده است. لطفاً کمی بعد دوباره تلاش کنید.",
    };
  }
  return {
    status: 500,
    message: "در ارتباط با سرویس هوشمند خطایی رخ داد. لطفاً کمی بعد دوباره تلاش کنید.",
  };
}

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "2mb" }));

// ==================== PUBLIC API ====================

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", service: "viragostar-api" });
});

app.get("/api/bootstrap", (_req: Request, res: Response) => {
  const publishedArticles = db.articles.filter((a) => (a.status ?? "published") === "published");
  const activeProducts = db.products.filter((p) => p.active !== false);
  res.json({
    articles: publishedArticles,
    products: activeProducts,
    settings: db.settings,
  });
});

app.get("/api/articles", (req: Request, res: Response) => {
  const category = String(req.query.category ?? "").trim();
  const q = String(req.query.q ?? "").trim().toLowerCase();
  const list = db.articles.filter((a) => {
    if ((a.status ?? "published") !== "published") return false;
    if (category && category !== "all" && a.category !== category) return false;
    if (q) {
      return (
        a.title.toLowerCase().includes(q) ||
        a.subtitle.toLowerCase().includes(q) ||
        a.author.toLowerCase().includes(q)
      );
    }
    return true;
  });
  res.json({ articles: list });
});

app.get("/api/products", (_req: Request, res: Response) => {
  res.json({ products: db.products.filter((p) => p.active !== false) });
});

app.post("/api/discounts/validate", (req: Request, res: Response) => {
  const code = String(req.body?.code ?? "").trim().toUpperCase();
  if (!code) {
    return res.json({ valid: false, rate: 0, code: "" });
  }
  const found = db.discounts.find((d) => d.code === code && d.active);
  if (!found) {
    return res.status(404).json({ valid: false, error: "کد تخفیف واردشده معتبر یا فعال نیست." });
  }
  return res.json({ valid: true, code: found.code, rate: found.rate, description: found.description ?? "" });
});

app.post("/api/newsletter", (req: Request, res: Response) => {
  if (!db.settings.newsletterEnabled) {
    return res.status(403).json({ error: "عضویت در خبرنامه در حال حاضر غیرفعال است." });
  }
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  if (!email || email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "لطفاً یک نشانی ایمیل معتبر وارد کنید." });
  }
  const exists = db.newsletter.some((s) => s.email === email);
  if (!exists) {
    db.newsletter.unshift({ email, subscribedAt: new Date().toISOString() });
    saveDatabase(db);
  }
  return res.json({
    ok: true,
    alreadySubscribed: exists,
    message: exists
      ? "این ایمیل پیش‌تر در خبرنامه ویراگستر ثبت شده است."
      : "ایمیل شما با موفقیت در خبرنامه هفتگی ویراگستر ثبت شد.",
  });
});

app.post("/api/orders/checkout", (req: Request, res: Response) => {
  const { items, discountCode = "", shippingMethod = "express", gateway = "zarinpal", customer } = req.body ?? {};

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "سبد خرید خالی است." });
  }

  const fullName = String(customer?.fullName ?? "").trim();
  const phone = String(customer?.phone ?? "").trim();
  const city = String(customer?.city ?? "").trim();
  const address = String(customer?.address ?? "").trim();
  const postalCode = String(customer?.postalCode ?? "").trim();

  if (fullName.length < 2 || phone.length < 10 || city.length < 2 || address.length < 8) {
    return res.status(400).json({ error: "لطفاً اطلاعات ارسال (نام، شماره تماس، شهر و نشانی دقیق) را کامل وارد کنید." });
  }

  let subtotal = 0;
  const verifiedItems: OrderRecord["items"] = [];

  for (const item of items) {
    const id = String(item?.id ?? "");
    const qty = Math.floor(Number(item?.quantity));
    const product = db.products.find((p) => p.id === id && p.active !== false);
    if (!product || !Number.isFinite(qty) || qty < 1 || qty > 25) {
      return res.status(400).json({ error: "یکی از کالاهای سبد خرید نامعتبر یا غیرفعال است." });
    }
    if (product.stock < qty) {
      return res.status(409).json({
        error: `موجودی کالای «${product.title}» کافی نیست (موجودی فعلی: ${product.stock}).`,
      });
    }
    const lineTotal = product.price * qty;
    subtotal += lineTotal;
    verifiedItems.push({
      id: product.id,
      title: product.title,
      unitPrice: product.price,
      quantity: qty,
      lineTotal,
    });
  }

  const cleanCode = String(discountCode).trim().toUpperCase();
  const foundDiscount = db.discounts.find((d) => d.code === cleanCode && d.active);
  const discountRate = foundDiscount ? foundDiscount.rate : 0;
  const discountAmount = Math.round(subtotal * discountRate);
  const shippingCost =
    subtotal - discountAmount >= db.settings.freeShippingThreshold
      ? 0
      : shippingMethod === "courier"
        ? db.settings.courierShippingCost
        : db.settings.expressShippingCost;
  const totalAmount = Math.max(0, subtotal - discountAmount + shippingCost);

  const allowedGateways = new Set(["zarinpal", "mellat", "saman"]);
  const selectedGateway = allowedGateways.has(String(gateway))
    ? (String(gateway) as "zarinpal" | "mellat" | "saman")
    : "zarinpal";

  const orderId = `VRG-${crypto.randomInt(100000, 999999)}`;
  const refId = `${crypto.randomInt(10000000, 99999999)}`;
  const nowIso = new Date().toISOString();

  const order: OrderRecord = {
    orderId,
    refId,
    gateway: selectedGateway,
    status: "awaiting_payment",
    subtotal,
    discountCode: foundDiscount ? foundDiscount.code : "",
    discountAmount,
    shippingCost,
    shippingMethod: shippingMethod === "courier" ? "courier" : "express",
    totalAmount,
    items: verifiedItems,
    customer: {
      fullName: fullName.slice(0, 100),
      phone: phone.slice(0, 20),
      city: city.slice(0, 60),
      address: address.slice(0, 300),
      postalCode: postalCode.slice(0, 20),
    },
    paidAt: new Date().toLocaleDateString("fa-IR"),
    createdAt: nowIso,
  };

  db.orders.unshift(order);
  saveDatabase(db);

  return res.json({ ...order, sandbox: true });
});

app.post("/api/orders/:orderId/confirm", (req: Request, res: Response) => {
  const orderId = String(req.params.orderId ?? "").trim();
  const outcome = req.body?.outcome === "failed" ? "failed" : "paid";
  const order = db.orders.find((o) => o.orderId === orderId);
  if (!order) {
    return res.status(404).json({ error: "سفارش مورد نظر یافت نشد." });
  }
  if (order.status !== "awaiting_payment") {
    return res.json({ order });
  }
  if (outcome === "paid") {
    // Decrement stock safely
    for (const line of order.items) {
      const product = db.products.find((p) => p.id === line.id);
      if (product) {
        product.stock = Math.max(0, product.stock - line.quantity);
        product.stockLabel = stockLabelFor(product.stock);
      }
    }
    if (order.discountCode) {
      const disc = db.discounts.find((d) => d.code === order.discountCode);
      if (disc) disc.usedCount += 1;
    }
    order.status = "paid";
    order.paidAt = new Date().toLocaleDateString("fa-IR");
  } else {
    order.status = "failed";
  }
  saveDatabase(db);
  return res.json({ order });
});

app.post("/api/ai/summarize", async (req: Request, res: Response) => {
  try {
    const { title = "", body = "" } = req.body ?? {};
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error: "کلید Gemini در محیط سرور پیکربندی نشده است.",
      });
    }
    const cleanTitle = String(title).trim().slice(0, 300);
    const cleanBody = String(body).trim().slice(0, 20000);
    if (cleanBody.length < 40) {
      return res.status(400).json({ error: "محتوای مقاله برای خلاصه‌سازی کافی نیست." });
    }

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: `تیتر: ${cleanTitle}\n\nمتن مقاله:\n${cleanBody}`,
      system_instruction:
        "شما دبیر تحریریه ویراگستر هستید. خلاصه اجرایی کوتاه و کاربردی این مقاله فارسی را در یک پاراگراف حداکثر سه جمله‌ای به همراه دقیقاً سه نکته کلیدی (در JSON) برگردانید.",
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            executiveSummary: { type: "string" },
            keyPoints: {
              type: "array",
              items: { type: "string" },
            },
          },
          required: ["executiveSummary", "keyPoints"],
        },
      },
      store: false,
    });

    const parsed = safeJsonParse(interaction.output_text ?? "");
    if (!parsed || typeof parsed.executiveSummary !== "string") {
      return res.status(502).json({ error: "خطا در دریافت خلاصه هوشمند مقاله." });
    }
    return res.json(parsed);
  } catch (err) {
    const mapped = mapGeminiError(err);
    console.error("Summarize API error:", err);
    return res.status(mapped.status).json({ error: mapped.message });
  }
});

// ==================== ADMIN AUTH API ====================

app.get("/api/admin/auth/status", (_req: Request, res: Response) => {
  const envPasscodeSet = Boolean(getEnvPasscode());
  const hasUsers = db.users.length > 0;
  res.json({
    envPasscodeConfigured: envPasscodeSet,
    hasAdminUsers: hasUsers,
    setupRequired: !envPasscodeSet && !hasUsers,
  });
});

app.post("/api/admin/auth/setup", (req: Request, res: Response) => {
  if (getEnvPasscode() || db.users.length > 0) {
    return res.status(409).json({
      error: "راه‌اندازی اولیه حساب مدیر قبلاً انجام شده یا رمز عبور در تنظیمات سرور ثبت شده است.",
    });
  }
  const name = String(req.body?.name ?? "").trim();
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const password = String(req.body?.password ?? "");

  if (name.length < 2) {
    return res.status(400).json({ error: "نام مدیر حداقل باید ۲ کاراکتر باشد." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "لطفاً یک ایمیل معتبر وارد کنید." });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: "رمز عبور مدیر حداقل باید ۸ کاراکتر باشد." });
  }

  const { salt, hash } = hashPassword(password);
  const now = new Date().toISOString();
  const superAdmin: AdminUserRecord = {
    id: `usr-${crypto.randomBytes(5).toString("hex")}`,
    name: name.slice(0, 80),
    email: email.slice(0, 120),
    role: "super_admin",
    active: true,
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: now,
    lastLoginAt: now,
  };
  db.users.push(superAdmin);

  const tokenPayload = {
    sub: superAdmin.id,
    name: superAdmin.name,
    email: superAdmin.email,
    role: superAdmin.role,
  };
  const token = signToken(tokenPayload);
  recordAudit({ ...tokenPayload, jti: "setup", exp: Date.now() }, "setup_super_admin", superAdmin.email, "ایجاد حساب مدیر ارشد اولیه");
  saveDatabase(db);

  return res.status(201).json({
    token,
    user: stripPassword(superAdmin),
  });
});

app.post("/api/admin/auth/login", (req: Request, res: Response) => {
  const clientIp = req.ip || req.socket.remoteAddress || "unknown";
  if (!checkLoginRateLimit(clientIp)) {
    return res.status(429).json({
      error: "تعداد تلاش‌های ناموفق زیاد بوده است. لطفاً ۱۵ دقیقه دیگر دوباره امتحان کنید.",
    });
  }

  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const password = String(req.body?.password ?? "");
  const envPasscode = getEnvPasscode();

  if (!password) {
    return res.status(400).json({ error: "لطفاً رمز عبور را وارد کنید." });
  }

  // Configured ADMIN_PASSCODE always takes precedence as super_admin
  if (envPasscode && timingSafeTextEqual(password, envPasscode)) {
    loginAttempts.delete(clientIp);
    const payload = {
      sub: "env-admin",
      name: "مدیر ارشد سیستم",
      email: email || "admin@viragostar.ir",
      role: "super_admin" as AdminRole,
      isEnvAdmin: true,
    };
    const token = signToken(payload);
    recordAudit({ ...payload, jti: "login", exp: Date.now() }, "login", payload.email, "ورود با رمز عبور سرور");
    saveDatabase(db);
    return res.json({
      token,
      user: {
        id: payload.sub,
        name: payload.name,
        email: payload.email,
        role: payload.role,
        active: true,
        createdAt: new Date().toISOString(),
      },
    });
  }

  const matchedUser = email ? db.users.find((u) => u.email === email) : undefined;
  if (matchedUser && matchedUser.active && verifyPassword(password, matchedUser.passwordSalt, matchedUser.passwordHash)) {
    loginAttempts.delete(clientIp);
    matchedUser.lastLoginAt = new Date().toISOString();
    const payload = {
      sub: matchedUser.id,
      name: matchedUser.name,
      email: matchedUser.email,
      role: matchedUser.role,
    };
    const token = signToken(payload);
    recordAudit({ ...payload, jti: "login", exp: Date.now() }, "login", matchedUser.email, "ورود به کنترل‌پنل");
    saveDatabase(db);
    return res.json({
      token,
      user: stripPassword(matchedUser),
    });
  }

  registerFailedLogin(clientIp);
  return res.status(401).json({ error: "ایمیل یا رمز عبور نادرست است." });
});

app.post("/api/admin/auth/logout", requireAuth, (req: AuthedRequest, res: Response) => {
  if (req.admin?.jti) {
    revokedTokens.add(req.admin.jti);
  }
  res.json({ ok: true });
});

app.get("/api/admin/auth/me", requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({
    user: {
      id: req.admin!.sub,
      name: req.admin!.name,
      email: req.admin!.email,
      role: req.admin!.role,
      active: true,
    },
  });
});

// ==================== PROTECTED ADMIN API ====================

app.get("/api/admin/overview", requireAuth, (_req: AuthedRequest, res: Response) => {
  const paidOrders = db.orders.filter((o) =>
    ["paid", "processing", "shipped", "delivered"].includes(o.status)
  );
  const totalRevenue = paidOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const pendingOrders = db.orders.filter((o) => o.status === "paid" || o.status === "processing").length;
  const lowStockProducts = db.products.filter((p) => p.active !== false && p.stock <= 5).length;
  const categoryBreakdown: Record<string, number> = {};
  for (const cat of VALID_CATEGORIES) categoryBreakdown[cat] = 0;
  for (const art of db.articles) {
    categoryBreakdown[art.category] = (categoryBreakdown[art.category] ?? 0) + 1;
  }

  res.json({
    metrics: {
      totalArticles: db.articles.length,
      publishedArticles: db.articles.filter((a) => (a.status ?? "published") === "published").length,
      draftArticles: db.articles.filter((a) => a.status === "draft").length,
      totalProducts: db.products.length,
      lowStockProducts,
      totalOrders: db.orders.length,
      pendingOrders,
      totalRevenue,
      newsletterCount: db.newsletter.length,
      activeDiscounts: db.discounts.filter((d) => d.active).length,
      adminUsersCount: db.users.length,
    },
    categoryBreakdown,
    recentOrders: db.orders.slice(0, 5),
    lowStockList: db.products.filter((p) => p.active !== false && p.stock <= 10).slice(0, 5),
  });
});

// ---- Articles CRUD ----
app.get("/api/admin/articles", requireAuth, requireRoles("super_admin", "editor"), (_req: AuthedRequest, res: Response) => {
  res.json({ articles: db.articles });
});

app.post("/api/admin/articles", requireAuth, requireRoles("super_admin", "editor"), (req: AuthedRequest, res: Response) => {
  const body = req.body ?? {};
  const title = String(body.title ?? "").trim();
  const category = String(body.category ?? "") as CategoryId;
  if (title.length < 4) {
    return res.status(400).json({ error: "تیتر مطلب حداقل باید ۴ کاراکتر باشد." });
  }
  if (!VALID_CATEGORIES.has(category)) {
    return res.status(400).json({ error: "دسته‌بندی انتخاب‌شده معتبر نیست." });
  }
  const image = String(body.image ?? "").trim();
  if (image && !isSafeMediaUrl(image)) {
    return res.status(400).json({ error: "نشانی تصویر باید با http/https یا مسیر داخلی مجاز شروع شود." });
  }
  const contentBlocks: ArticleBlock[] = Array.isArray(body.content)
    ? body.content
        .map((b: unknown) => {
          const obj = b as { type?: string; text?: string };
          const text = String(obj?.text ?? "").trim();
          const type = obj?.type === "heading" || obj?.type === "quote" ? obj.type : "paragraph";
          return text ? { type, text: text.slice(0, 4000) } : null;
        })
        .filter(Boolean) as ArticleBlock[]
    : [];

  if (contentBlocks.length === 0) {
    return res.status(400).json({ error: "متن مطلب نمی‌تواند خالی باشد." });
  }

  let id = sanitizeId(String(body.id ?? ""), "art");
  if (db.articles.some((a) => a.id === id)) {
    id = `${id}-${crypto.randomBytes(2).toString("hex")}`;
  }

  const article: Article = {
    id,
    title: title.slice(0, 220),
    subtitle: String(body.subtitle ?? "").trim().slice(0, 500),
    category,
    author: String(body.author ?? req.admin!.name).trim().slice(0, 80) || req.admin!.name,
    date: String(body.date ?? new Date().toLocaleDateString("fa-IR")).trim().slice(0, 40),
    readTime: String(body.readTime ?? "۵ دقیقه").trim().slice(0, 30),
    image: image || undefined,
    imageCaption: String(body.imageCaption ?? "").trim().slice(0, 220) || undefined,
    accentTone: ["teal", "magenta", "slate", "umber"].includes(String(body.accentTone))
      ? String(body.accentTone)
      : "teal",
    featured: Boolean(body.featured),
    status: body.status === "draft" ? "draft" : "published",
    summary: String(body.summary ?? "").trim().slice(0, 600) || String(body.subtitle ?? "").trim().slice(0, 300),
    keyTakeaways: Array.isArray(body.keyTakeaways)
      ? body.keyTakeaways.map((k: unknown) => String(k ?? "").trim()).filter(Boolean).slice(0, 8)
      : [],
    content: contentBlocks,
    updatedAt: new Date().toISOString(),
  };

  db.articles.unshift(article);
  recordAudit(req.admin!, "create_article", article.id, `ایجاد مطلب: ${article.title}`);
  saveDatabase(db);
  return res.status(201).json({ article });
});

app.put("/api/admin/articles/:id", requireAuth, requireRoles("super_admin", "editor"), (req: AuthedRequest, res: Response) => {
  const idx = db.articles.findIndex((a) => a.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "مطلب مورد نظر یافت نشد." });

  const existing = db.articles[idx];
  const body = req.body ?? {};
  const title = body.title !== undefined ? String(body.title).trim() : existing.title;
  const category = body.category !== undefined ? (String(body.category) as CategoryId) : existing.category;
  if (title.length < 4) return res.status(400).json({ error: "تیتر مطلب حداقل باید ۴ کاراکتر باشد." });
  if (!VALID_CATEGORIES.has(category)) return res.status(400).json({ error: "دسته‌بندی نامعتبر است." });

  const image = body.image !== undefined ? String(body.image).trim() : existing.image ?? "";
  if (image && !isSafeMediaUrl(image)) {
    return res.status(400).json({ error: "نشانی تصویر نامعتبر است." });
  }

  const updated: Article = {
    ...existing,
    title: title.slice(0, 220),
    subtitle: body.subtitle !== undefined ? String(body.subtitle).trim().slice(0, 500) : existing.subtitle,
    category,
    author: body.author !== undefined ? String(body.author).trim().slice(0, 80) : existing.author,
    date: body.date !== undefined ? String(body.date).trim().slice(0, 40) : existing.date,
    readTime: body.readTime !== undefined ? String(body.readTime).trim().slice(0, 30) : existing.readTime,
    image: image || undefined,
    imageCaption: body.imageCaption !== undefined ? String(body.imageCaption).trim().slice(0, 220) || undefined : existing.imageCaption,
    accentTone: body.accentTone && ["teal", "magenta", "slate", "umber"].includes(String(body.accentTone))
      ? String(body.accentTone)
      : existing.accentTone,
    featured: body.featured !== undefined ? Boolean(body.featured) : existing.featured,
    status: body.status === "draft" || body.status === "published" ? body.status : existing.status ?? "published",
    summary: body.summary !== undefined ? String(body.summary).trim().slice(0, 600) : existing.summary,
    keyTakeaways: Array.isArray(body.keyTakeaways)
      ? body.keyTakeaways.map((k: unknown) => String(k ?? "").trim()).filter(Boolean).slice(0, 8)
      : existing.keyTakeaways,
    content: Array.isArray(body.content)
      ? (body.content
          .map((b: unknown) => {
            const obj = b as { type?: string; text?: string };
            const text = String(obj?.text ?? "").trim();
            const type = obj?.type === "heading" || obj?.type === "quote" ? obj.type : "paragraph";
            return text ? { type, text: text.slice(0, 4000) } : null;
          })
          .filter(Boolean) as ArticleBlock[])
      : existing.content,
    updatedAt: new Date().toISOString(),
  };

  db.articles[idx] = updated;
  recordAudit(req.admin!, "update_article", updated.id, `ویرایش مطلب: ${updated.title}`);
  saveDatabase(db);
  return res.json({ article: updated });
});

app.delete("/api/admin/articles/:id", requireAuth, requireRoles("super_admin", "editor"), (req: AuthedRequest, res: Response) => {
  const idx = db.articles.findIndex((a) => a.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "مطلب مورد نظر یافت نشد." });
  const [removed] = db.articles.splice(idx, 1);
  recordAudit(req.admin!, "delete_article", removed.id, `حذف مطلب: ${removed.title}`);
  saveDatabase(db);
  return res.json({ ok: true });
});

// ---- Products CRUD ----
app.get("/api/admin/products", requireAuth, requireRoles("super_admin", "store_manager"), (_req: AuthedRequest, res: Response) => {
  res.json({ products: db.products });
});

app.post("/api/admin/products", requireAuth, requireRoles("super_admin", "store_manager"), (req: AuthedRequest, res: Response) => {
  const body = req.body ?? {};
  const title = String(body.title ?? "").trim();
  const category = String(body.category ?? "") as Exclude<ProductCategoryId, "all">;
  const price = Math.round(Number(body.price));
  const stock = Math.max(0, Math.floor(Number(body.stock ?? 0)));
  if (title.length < 3) return res.status(400).json({ error: "نام محصول حداقل باید ۳ کاراکتر باشد." });
  if (!VALID_PRODUCT_CATEGORIES.has(category)) return res.status(400).json({ error: "دسته محصول معتبر نیست." });
  if (!Number.isFinite(price) || price < 1000) return res.status(400).json({ error: "قیمت محصول معتبر نیست." });
  const image = String(body.image ?? "").trim();
  if (image && !isSafeMediaUrl(image)) return res.status(400).json({ error: "نشانی تصویر محصول معتبر نیست." });

  let id = sanitizeId(String(body.id ?? ""), "prd");
  if (db.products.some((p) => p.id === id)) id = `${id}-${crypto.randomBytes(2).toString("hex")}`;

  const oldPriceRaw = Number(body.oldPrice);
  const product: Product = {
    id,
    title: title.slice(0, 160),
    authorOrMaker: String(body.authorOrMaker ?? "").trim().slice(0, 140),
    category,
    categoryLabel: String(body.categoryLabel ?? "").trim().slice(0, 60) || "محصول فرهنگی",
    price,
    oldPrice: Number.isFinite(oldPriceRaw) && oldPriceRaw > price ? Math.round(oldPriceRaw) : undefined,
    stock,
    stockLabel: stockLabelFor(stock),
    image: image || undefined,
    coverVariant: VALID_COVER_VARIANTS.has(String(body.coverVariant))
      ? (String(body.coverVariant) as Product["coverVariant"])
      : "slate",
    coverEdition: String(body.coverEdition ?? "").trim().slice(0, 60) || undefined,
    coverSubtitle: String(body.coverSubtitle ?? "").trim().slice(0, 120) || undefined,
    synopsis: String(body.synopsis ?? "").trim().slice(0, 1500),
    specs: Array.isArray(body.specs)
      ? body.specs
          .map((s: unknown) => {
            const obj = s as { label?: string; value?: string };
            const label = String(obj?.label ?? "").trim();
            const value = String(obj?.value ?? "").trim();
            return label && value ? { label: label.slice(0, 60), value: value.slice(0, 160) } : null;
          })
          .filter(Boolean) as Array<{ label: string; value: string }>
      : [],
    featured: Boolean(body.featured),
    active: body.active !== false,
  };

  db.products.unshift(product);
  recordAudit(req.admin!, "create_product", product.id, `افزودن محصول: ${product.title}`);
  saveDatabase(db);
  return res.status(201).json({ product });
});

app.put("/api/admin/products/:id", requireAuth, requireRoles("super_admin", "store_manager"), (req: AuthedRequest, res: Response) => {
  const idx = db.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "محصول مورد نظر یافت نشد." });

  const existing = db.products[idx];
  const body = req.body ?? {};
  const title = body.title !== undefined ? String(body.title).trim() : existing.title;
  const price = body.price !== undefined ? Math.round(Number(body.price)) : existing.price;
  const stock = body.stock !== undefined ? Math.max(0, Math.floor(Number(body.stock))) : existing.stock;
  const category = body.category !== undefined ? (String(body.category) as Exclude<ProductCategoryId, "all">) : existing.category;
  const image = body.image !== undefined ? String(body.image).trim() : existing.image ?? "";

  if (title.length < 3) return res.status(400).json({ error: "نام محصول نامعتبر است." });
  if (!VALID_PRODUCT_CATEGORIES.has(category)) return res.status(400).json({ error: "دسته محصول نامعتبر است." });
  if (!Number.isFinite(price) || price < 1000) return res.status(400).json({ error: "قیمت محصول نامعتبر است." });
  if (image && !isSafeMediaUrl(image)) return res.status(400).json({ error: "نشانی تصویر نامعتبر است." });

  const oldPriceRaw = body.oldPrice !== undefined ? Number(body.oldPrice) : existing.oldPrice ?? 0;

  const updated: Product = {
    ...existing,
    title: title.slice(0, 160),
    authorOrMaker: body.authorOrMaker !== undefined ? String(body.authorOrMaker).trim().slice(0, 140) : existing.authorOrMaker,
    category,
    categoryLabel: body.categoryLabel !== undefined ? String(body.categoryLabel).trim().slice(0, 60) : existing.categoryLabel,
    price,
    oldPrice: Number.isFinite(oldPriceRaw) && oldPriceRaw > price ? Math.round(oldPriceRaw) : undefined,
    stock,
    stockLabel: stockLabelFor(stock),
    image: image || undefined,
    coverVariant: body.coverVariant && VALID_COVER_VARIANTS.has(String(body.coverVariant))
      ? (String(body.coverVariant) as Product["coverVariant"])
      : existing.coverVariant,
    coverEdition: body.coverEdition !== undefined ? String(body.coverEdition).trim().slice(0, 60) || undefined : existing.coverEdition,
    coverSubtitle: body.coverSubtitle !== undefined ? String(body.coverSubtitle).trim().slice(0, 120) || undefined : existing.coverSubtitle,
    synopsis: body.synopsis !== undefined ? String(body.synopsis).trim().slice(0, 1500) : existing.synopsis,
    specs: Array.isArray(body.specs)
      ? (body.specs
          .map((s: unknown) => {
            const obj = s as { label?: string; value?: string };
            const label = String(obj?.label ?? "").trim();
            const value = String(obj?.value ?? "").trim();
            return label && value ? { label: label.slice(0, 60), value: value.slice(0, 160) } : null;
          })
          .filter(Boolean) as Array<{ label: string; value: string }>)
      : existing.specs,
    featured: body.featured !== undefined ? Boolean(body.featured) : existing.featured,
    active: body.active !== undefined ? Boolean(body.active) : existing.active ?? true,
  };

  db.products[idx] = updated;
  recordAudit(req.admin!, "update_product", updated.id, `ویرایش محصول: ${updated.title}`);
  saveDatabase(db);
  return res.json({ product: updated });
});

app.delete("/api/admin/products/:id", requireAuth, requireRoles("super_admin", "store_manager"), (req: AuthedRequest, res: Response) => {
  const idx = db.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "محصول مورد نظر یافت نشد." });
  const [removed] = db.products.splice(idx, 1);
  recordAudit(req.admin!, "delete_product", removed.id, `حذف محصول: ${removed.title}`);
  saveDatabase(db);
  return res.json({ ok: true });
});

// ---- Orders ----
app.get("/api/admin/orders", requireAuth, requireRoles("super_admin", "store_manager"), (_req: AuthedRequest, res: Response) => {
  res.json({ orders: db.orders });
});

app.patch("/api/admin/orders/:orderId/status", requireAuth, requireRoles("super_admin", "store_manager"), (req: AuthedRequest, res: Response) => {
  const order = db.orders.find((o) => o.orderId === req.params.orderId);
  if (!order) return res.status(404).json({ error: "سفارش مورد نظر یافت نشد." });
  const nextStatus = String(req.body?.status ?? "") as OrderStatus;
  if (!VALID_ORDER_STATUSES.has(nextStatus)) {
    return res.status(400).json({ error: "وضعیت سفارش نامعتبر است." });
  }
  const prevStatus = order.status;
  // Restore stock if cancelling a paid/processing order
  if (nextStatus === "cancelled" && ["paid", "processing", "shipped"].includes(prevStatus)) {
    for (const line of order.items) {
      const product = db.products.find((p) => p.id === line.id);
      if (product) {
        product.stock += line.quantity;
        product.stockLabel = stockLabelFor(product.stock);
      }
    }
  }
  order.status = nextStatus;
  recordAudit(req.admin!, "update_order_status", order.orderId, `تغییر وضعیت از ${prevStatus} به ${nextStatus}`);
  saveDatabase(db);
  return res.json({ order });
});

app.delete("/api/admin/orders/:orderId", requireAuth, requireRoles("super_admin"), (req: AuthedRequest, res: Response) => {
  const idx = db.orders.findIndex((o) => o.orderId === req.params.orderId);
  if (idx === -1) return res.status(404).json({ error: "سفارش مورد نظر یافت نشد." });
  const [removed] = db.orders.splice(idx, 1);
  recordAudit(req.admin!, "delete_order", removed.orderId, `حذف سفارش ${removed.orderId}`);
  saveDatabase(db);
  return res.json({ ok: true });
});

// ---- Discounts ----
app.get("/api/admin/discounts", requireAuth, requireRoles("super_admin", "store_manager"), (_req: AuthedRequest, res: Response) => {
  res.json({ discounts: db.discounts });
});

app.post("/api/admin/discounts", requireAuth, requireRoles("super_admin", "store_manager"), (req: AuthedRequest, res: Response) => {
  const code = String(req.body?.code ?? "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  const percent = Number(req.body?.percent ?? 0);
  if (code.length < 3 || code.length > 24) {
    return res.status(400).json({ error: "کد تخفیف باید بین ۳ تا ۲۴ حرف انگلیسی یا عدد باشد." });
  }
  if (!Number.isFinite(percent) || percent < 1 || percent > 90) {
    return res.status(400).json({ error: "درصد تخفیف باید بین ۱ تا ۹۰ باشد." });
  }
  if (db.discounts.some((d) => d.code === code)) {
    return res.status(409).json({ error: "این کد تخفیف قبلاً ثبت شده است." });
  }
  const discount: DiscountCode = {
    code,
    rate: Math.round(percent) / 100,
    active: true,
    description: String(req.body?.description ?? "").trim().slice(0, 120),
    usedCount: 0,
    createdAt: new Date().toISOString(),
  };
  db.discounts.unshift(discount);
  recordAudit(req.admin!, "create_discount", code, `ایجاد کد تخفیف ${percent}%`);
  saveDatabase(db);
  return res.status(201).json({ discount });
});

app.patch("/api/admin/discounts/:code", requireAuth, requireRoles("super_admin", "store_manager"), (req: AuthedRequest, res: Response) => {
  const code = String(req.params.code ?? "").toUpperCase();
  const discount = db.discounts.find((d) => d.code === code);
  if (!discount) return res.status(404).json({ error: "کد تخفیف یافت نشد." });
  if (typeof req.body?.active === "boolean") discount.active = req.body.active;
  if (req.body?.percent !== undefined) {
    const pct = Number(req.body.percent);
    if (Number.isFinite(pct) && pct >= 1 && pct <= 90) discount.rate = Math.round(pct) / 100;
  }
  recordAudit(req.admin!, "update_discount", code, `به‌روزرسانی وضعیت کد تخفیف: ${discount.active ? "فعال" : "غیرفعال"}`);
  saveDatabase(db);
  return res.json({ discount });
});

app.delete("/api/admin/discounts/:code", requireAuth, requireRoles("super_admin", "store_manager"), (req: AuthedRequest, res: Response) => {
  const code = String(req.params.code ?? "").toUpperCase();
  const idx = db.discounts.findIndex((d) => d.code === code);
  if (idx === -1) return res.status(404).json({ error: "کد تخفیف یافت نشد." });
  db.discounts.splice(idx, 1);
  recordAudit(req.admin!, "delete_discount", code, `حذف کد تخفیف ${code}`);
  saveDatabase(db);
  return res.json({ ok: true });
});

// ---- Newsletter ----
app.get("/api/admin/newsletter", requireAuth, requireRoles("super_admin", "editor"), (_req: AuthedRequest, res: Response) => {
  res.json({ subscribers: db.newsletter });
});

app.delete("/api/admin/newsletter/:email", requireAuth, requireRoles("super_admin", "editor"), (req: AuthedRequest, res: Response) => {
  const email = decodeURIComponent(String(req.params.email ?? "")).toLowerCase();
  const idx = db.newsletter.findIndex((s) => s.email === email);
  if (idx === -1) return res.status(404).json({ error: "مشترک یافت نشد." });
  db.newsletter.splice(idx, 1);
  recordAudit(req.admin!, "delete_subscriber", email, "حذف ایمیل از خبرنامه");
  saveDatabase(db);
  return res.json({ ok: true });
});

// ---- Settings ----
app.get("/api/admin/settings", requireAuth, requireRoles("super_admin"), (_req: AuthedRequest, res: Response) => {
  res.json({ settings: db.settings });
});

app.put("/api/admin/settings", requireAuth, requireRoles("super_admin"), (req: AuthedRequest, res: Response) => {
  const b = req.body ?? {};
  const threshold = Number(b.freeShippingThreshold);
  const expressCost = Number(b.expressShippingCost);
  const courierCost = Number(b.courierShippingCost);

  db.settings = {
    siteTitle: String(b.siteTitle ?? db.settings.siteTitle).trim().slice(0, 80) || db.settings.siteTitle,
    tagline: String(b.tagline ?? db.settings.tagline).trim().slice(0, 140),
    announcement: String(b.announcement ?? "").trim().slice(0, 220),
    freeShippingThreshold: Number.isFinite(threshold) && threshold >= 0 ? Math.round(threshold) : db.settings.freeShippingThreshold,
    expressShippingCost: Number.isFinite(expressCost) && expressCost >= 0 ? Math.round(expressCost) : db.settings.expressShippingCost,
    courierShippingCost: Number.isFinite(courierCost) && courierCost >= 0 ? Math.round(courierCost) : db.settings.courierShippingCost,
    newsletterEnabled: typeof b.newsletterEnabled === "boolean" ? b.newsletterEnabled : db.settings.newsletterEnabled,
    contactEmail: String(b.contactEmail ?? db.settings.contactEmail).trim().slice(0, 120),
    contactPhone: String(b.contactPhone ?? db.settings.contactPhone).trim().slice(0, 40),
    footerCopyright: String(b.footerCopyright ?? db.settings.footerCopyright).trim().slice(0, 200),
  };
  recordAudit(req.admin!, "update_settings", "site_settings", "به‌روزرسانی تنظیمات عمومی سایت");
  saveDatabase(db);
  return res.json({ settings: db.settings });
});

// ---- Admin Users & Permissions (RBAC) ----
app.get("/api/admin/users", requireAuth, requireRoles("super_admin"), (_req: AuthedRequest, res: Response) => {
  res.json({ users: db.users.map(stripPassword) });
});

app.post("/api/admin/users", requireAuth, requireRoles("super_admin"), (req: AuthedRequest, res: Response) => {
  const name = String(req.body?.name ?? "").trim();
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const role = String(req.body?.role ?? "editor") as AdminRole;
  const password = String(req.body?.password ?? "");

  if (name.length < 2) return res.status(400).json({ error: "نام کاربر حداقل باید ۲ کاراکتر باشد." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "ایمیل معتبر نیست." });
  if (!VALID_ROLES.has(role)) return res.status(400).json({ error: "نقش کاربری معتبر نیست." });
  if (password.length < 8) return res.status(400).json({ error: "رمز عبور حداقل باید ۸ کاراکتر باشد." });
  if (db.users.some((u) => u.email === email)) return res.status(409).json({ error: "کاربری با این ایمیل قبلاً ثبت شده است." });

  const { salt, hash } = hashPassword(password);
  const newUser: AdminUserRecord = {
    id: `usr-${crypto.randomBytes(5).toString("hex")}`,
    name: name.slice(0, 80),
    email: email.slice(0, 120),
    role,
    active: true,
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
  };
  db.users.push(newUser);
  recordAudit(req.admin!, "create_user", newUser.email, `تعریف کاربر با نقش ${role}`);
  saveDatabase(db);
  return res.status(201).json({ user: stripPassword(newUser) });
});

app.patch("/api/admin/users/:id", requireAuth, requireRoles("super_admin"), (req: AuthedRequest, res: Response) => {
  const user = db.users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: "کاربر مورد نظر یافت نشد." });

  if (typeof req.body?.name === "string" && req.body.name.trim().length >= 2) {
    user.name = req.body.name.trim().slice(0, 80);
  }
  if (req.body?.role && VALID_ROLES.has(String(req.body.role) as AdminRole)) {
    const nextRole = String(req.body.role) as AdminRole;
    if (user.role === "super_admin" && nextRole !== "super_admin") {
      const activeSuperCount = db.users.filter((u) => u.role === "super_admin" && u.active).length;
      if (activeSuperCount <= 1 && !getEnvPasscode()) {
        return res.status(400).json({ error: "نمی‌توانید نقش آخرین مدیر ارشد فعال را کاهش دهید." });
      }
    }
    user.role = nextRole;
  }
  if (typeof req.body?.active === "boolean") {
    if (!req.body.active && user.id === req.admin!.sub) {
      return res.status(400).json({ error: "نمی‌توانید حساب خودتان را غیرفعال کنید." });
    }
    user.active = req.body.active;
  }
  if (typeof req.body?.password === "string" && req.body.password.length >= 8) {
    const { salt, hash } = hashPassword(req.body.password);
    user.passwordSalt = salt;
    user.passwordHash = hash;
  }

  recordAudit(req.admin!, "update_user", user.email, `ویرایش دسترسی/وضعیت (${user.role} · ${user.active ? "فعال" : "غیرفعال"})`);
  saveDatabase(db);
  return res.json({ user: stripPassword(user) });
});

app.delete("/api/admin/users/:id", requireAuth, requireRoles("super_admin"), (req: AuthedRequest, res: Response) => {
  const idx = db.users.findIndex((u) => u.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "کاربر مورد نظر یافت نشد." });
  const target = db.users[idx];
  if (target.id === req.admin!.sub) {
    return res.status(400).json({ error: "نمی‌توانید حساب کاربری فعلی خودتان را حذف کنید." });
  }
  if (target.role === "super_admin" && db.users.filter((u) => u.role === "super_admin" && u.active).length <= 1 && !getEnvPasscode()) {
    return res.status(400).json({ error: "حذف آخرین مدیر ارشد مجاز نیست." });
  }
  db.users.splice(idx, 1);
  recordAudit(req.admin!, "delete_user", target.email, `حذف حساب کاربری ${target.email}`);
  saveDatabase(db);
  return res.json({ ok: true });
});

// ---- Audit Log ----
app.get("/api/admin/audit", requireAuth, requireRoles("super_admin"), (_req: AuthedRequest, res: Response) => {
  res.json({ entries: db.audit });
});

// ==================== SERVER START ====================

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Viragostar server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
