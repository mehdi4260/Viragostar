import express from "express";
import type { Request, Response, NextFunction } from "express";
import dotenv from "dotenv";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { verifyFirebaseToken } from "./src/middleware/auth.ts";
import {
  addSubscriber,
  countUsers,
  createArticleRecord,
  createCommentRecord,
  createDiscountRecord,
  createOrderRecord,
  createProductRecord,
  createUserRaw,
  deleteArticleRecord,
  deleteCommentRecord,
  deleteDiscountRecord,
  deleteOrderRecord,
  deleteProductRecord,
  deleteSubscriber,
  deleteUserRaw,
  getArticleById,
  getDiscountByCode,
  getOrderById,
  getProductById,
  getSettings,
  getUserByEmailRaw,
  getUserByIdRaw,
  getUserByUidRaw,
  incrementDiscountUsage,
  isSupabaseServerConfigured,
  isSupabaseStorageAvailable,
  listAllComments,
  listApprovedCommentsByArticle,
  listArticles,
  listAuditEntries,
  createContactMessageRecord,
  deleteContactMessageRecord,
  listAdBanners,
  listContactMessages,
  listDiscounts,
  listOrders,
  listProducts,
  listSubscribers,
  listUsersRaw,
  mapUserPublic,
  recordAuditEntry,
  updateArticleRecord,
  updateCommentStatus,
  updateContactMessageStatus,
  updateDiscountRecord,
  updateOrderRecord,
  updateProductRecord,
  updateSettings,
  updateUserRaw,
  uploadMediaFile,
  upsertAdBanner,
  upsertFirebaseUser,
} from "./src/db/store.ts";
import type {
  AdBanner,
  AdminRole,
  Article,
  ArticleBlock,
  CategoryId,
  CommentStatus,
  ContactMessageStatus,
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

let cachedAi: import("@google/genai").GoogleGenAI | null = null;
async function getAiClient(): Promise<import("@google/genai").GoogleGenAI | null> {
  const apiKey = (process.env.GEMINI_API_KEY ?? "").trim();
  if (!apiKey) return null;
  if (!cachedAi) {
    const { GoogleGenAI } = await import("@google/genai");
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  }
  return cachedAi;
}

const SESSION_SECRET =
  (process.env.SESSION_SECRET || "").trim() ||
  (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.ADMIN_PASSCODE
    ? crypto
        .createHash("sha256")
        .update(
          `viragostar-session:${process.env.SUPABASE_SERVICE_ROLE_KEY || ""}:${process.env.ADMIN_PASSCODE || ""}`
        )
        .digest("hex")
    : crypto.randomBytes(32).toString("hex"));
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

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

interface SessionPayload {
  jti: string;
  sub: string;
  name: string;
  email: string;
  role: AdminRole;
  exp: number;
  isEnvAdmin?: boolean;
  isFirebase?: boolean;
}

interface AuthedRequest extends Request {
  admin?: SessionPayload;
}

const revokedTokens = new Set<string>();
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  if (!salt || !storedHash) return false;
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

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = toBase64Url(crypto.createHmac("sha256", SESSION_SECRET).update(body).digest());
  if (!timingSafeTextEqual(sig, expectedSig)) return null;
  try {
    const payload = JSON.parse(fromBase64Url(body)) as SessionPayload;
    if (!payload.jti || revokedTokens.has(payload.jti)) return null;
    if (typeof payload.exp !== "number" || Date.now() > payload.exp) return null;
    if (!VALID_ROLES.has(payload.role)) return null;
    return payload;
  } catch {
    return null;
  }
}

async function audit(actor: SessionPayload, action: string, target: string, details: string) {
  await recordAuditEntry({
    actorName: actor.name,
    actorEmail: actor.email,
    actorRole: actor.role,
    action,
    target,
    details,
  });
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

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      res.status(401).json({ error: "برای دسترسی به کنترل‌پنل باید وارد حساب مدیریت شوید." });
      return;
    }
    const token = authHeader.slice(7).trim();

    // 1. Check HMAC session token first
    const payload = verifySessionToken(token);
    if (payload) {
      if (!payload.isEnvAdmin) {
        const numericId = Number(payload.sub);
        if (!Number.isInteger(numericId)) {
          res.status(401).json({ error: "نشست کاربری نامعتبر است." });
          return;
        }
        const user = await getUserByIdRaw(numericId);
        if (!user || !user.active) {
          res.status(403).json({ error: "حساب کاربری شما غیرفعال یا حذف شده است." });
          return;
        }
        payload.role = user.role as AdminRole;
        payload.name = user.name;
        payload.email = user.email;
      }
      req.admin = payload;
      next();
      return;
    }

    // 2. Fallback: verify Firebase ID token directly
    const decoded = await verifyFirebaseToken(token);
    if (decoded && decoded.uid) {
      const user =
        (await getUserByUidRaw(decoded.uid)) ||
        (decoded.email ? await getUserByEmailRaw(decoded.email.toLowerCase()) : null);
      if (!user || !user.active) {
        res.status(403).json({ error: "این حساب گوگل مجوز دسترسی به کنترل‌پنل را ندارد." });
        return;
      }
      req.admin = {
        jti: decoded.uid,
        sub: String(user.id),
        name: user.name,
        email: user.email,
        role: user.role as AdminRole,
        exp: (decoded.exp ?? 0) * 1000,
        isFirebase: true,
      };
      next();
      return;
    }

    res.status(401).json({ error: "نشست کاربری نامعتبر یا منقضی شده است. لطفاً دوباره وارد شوید." });
  } catch (err) {
    console.error("Auth check failed:", err);
    res.status(500).json({ error: "خطا در بررسی اعتبار نشست کاربری." });
  }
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
      message: "سهمیه درخواست هوش مصنوعی موقتاً پر شده است. لطفاً لحظاتی دیگر تلاش کنید.",
    };
  }
  return {
    status: 500,
    message: "در ارتباط با سرویس هوشمند خطایی رخ داد. لطفاً کمی بعد دوباره تلاش کنید.",
  };
}

function errorMessage(err: unknown, fallback = "خطای سرور رخ داد."): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "2mb" }));

// ==================== PUBLIC API ====================

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", service: "viragostar-api" });
});

app.get("/api/bootstrap", async (_req: Request, res: Response) => {
  try {
    const [publishedArticles, activeProducts, settings, banners] = await Promise.all([
      listArticles(true),
      listProducts(true),
      getSettings(),
      listAdBanners().catch(() => []),
    ]);
    res.json({ articles: publishedArticles, products: activeProducts, settings, banners });
  } catch (err) {
    res.status(500).json({ error: errorMessage(err) });
  }
});

app.get("/api/articles", async (req: Request, res: Response) => {
  try {
    const category = String(req.query.category ?? "").trim();
    const query = String(req.query.q ?? "").trim().toLowerCase();
    let list = await listArticles(true);
    if (category && category !== "all") {
      list = list.filter((a) => a.category === category);
    }
    if (query) {
      list = list.filter(
        (a) =>
          a.title.toLowerCase().includes(query) ||
          a.subtitle.toLowerCase().includes(query) ||
          a.author.toLowerCase().includes(query)
      );
    }
    res.json({ articles: list });
  } catch (err) {
    res.status(500).json({ error: errorMessage(err) });
  }
});

app.get("/api/products", async (_req: Request, res: Response) => {
  try {
    const list = await listProducts(true);
    res.json({ products: list });
  } catch (err) {
    res.status(500).json({ error: errorMessage(err) });
  }
});

app.post("/api/discounts/validate", async (req: Request, res: Response) => {
  try {
    const code = String(req.body?.code ?? "").trim().toUpperCase();
    if (!code) {
      return res.status(400).json({ valid: false, error: "لطفاً کد تخفیف را وارد کنید." });
    }
    const found = await getDiscountByCode(code);
    if (!found || !found.active) {
      return res.status(404).json({ valid: false, error: "کد تخفیف معتبر یا فعال نیست." });
    }
    return res.json({
      valid: true,
      code: found.code,
      rate: found.rate,
      description: found.description,
    });
  } catch (err) {
    return res.status(500).json({ valid: false, error: errorMessage(err) });
  }
});

app.post("/api/newsletter", async (req: Request, res: Response) => {
  try {
    const settings = await getSettings();
    if (!settings.newsletterEnabled) {
      return res.status(403).json({ error: "عضویت در خبرنامه موقتاً غیرفعال شده است." });
    }
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
      return res.status(400).json({ error: "لطفاً یک نشانی ایمیل معتبر وارد کنید." });
    }
    const inserted = await addSubscriber(email);
    if (!inserted) {
      return res.json({ ok: true, alreadySubscribed: true, message: "این ایمیل قبلاً در خبرنامه ثبت شده است." });
    }
    return res.status(201).json({ ok: true, message: "عضویت شما در خبرنامه ویراگستر با موفقیت ثبت شد." });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

app.post("/api/orders/checkout", async (req: Request, res: Response) => {
  try {
    const { items = [], customer = {}, gateway = "zarinpal", discountCode = "", shippingMethod = "express" } =
      req.body ?? {};

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: "سبد خرید خالی است." });
    }

    const fullName = String(customer.fullName ?? "").trim();
    const phone = String(customer.phone ?? "").trim();
    const city = String(customer.city ?? "").trim();
    const address = String(customer.address ?? "").trim();
    const postalCode = String(customer.postalCode ?? "").trim();

    if (!fullName || !phone || !city || !address) {
      return res.status(400).json({ error: "لطفاً نام، شماره تماس، شهر و نشانی دقیق را وارد کنید." });
    }

    let subtotal = 0;
    const normalizedItems: OrderRecord["items"] = [];

    for (const item of items) {
      const productId = String(item?.id ?? "").trim();
      const quantity = Math.max(1, Math.min(20, Math.floor(Number(item?.quantity ?? 1))));
      const product = await getProductById(productId);
      if (!product || product.active === false) {
        return res.status(404).json({ error: "یکی از کالاهای انتخاب‌شده در فروشگاه موجود نیست." });
      }
      if (product.stock < quantity) {
        return res.status(409).json({
          error: `موجودی «${product.title}» کافی نیست (موجودی فعلی: ${product.stock}).`,
        });
      }
      const lineTotal = product.price * quantity;
      subtotal += lineTotal;
      normalizedItems.push({
        id: product.id,
        title: product.title,
        unitPrice: product.price,
        quantity,
        lineTotal,
      });
    }

    const cleanCode = String(discountCode ?? "").trim().toUpperCase();
    const activeDiscount = cleanCode ? await getDiscountByCode(cleanCode) : null;
    const discountRate = activeDiscount && activeDiscount.active ? activeDiscount.rate : 0;
    const discountAmount = Math.round(subtotal * discountRate);

    const settings = await getSettings();
    const shippingCost =
      subtotal >= settings.freeShippingThreshold
        ? 0
        : shippingMethod === "courier"
        ? settings.courierShippingCost
        : settings.expressShippingCost;

    const totalAmount = Math.max(0, subtotal - discountAmount + shippingCost);
    const validGateway = gateway === "mellat" || gateway === "saman" ? gateway : "zarinpal";
    const orderId = `VG-${Math.floor(100000 + Math.random() * 900000)}`;
    const refId = `REF-${Date.now().toString().slice(-8)}`;

    const order: OrderRecord = {
      orderId,
      refId,
      gateway: validGateway,
      subtotal,
      discountCode: discountRate > 0 ? cleanCode : "",
      discountAmount,
      shippingCost,
      shippingMethod: shippingMethod === "courier" ? "courier" : "express",
      totalAmount,
      items: normalizedItems,
      customer: {
        fullName: fullName.slice(0, 120),
        phone: phone.slice(0, 30),
        city: city.slice(0, 80),
        address: address.slice(0, 400),
        postalCode: postalCode.slice(0, 20),
      },
      paidAt: new Date().toISOString(),
      status: "awaiting_payment",
    };

    const saved = await createOrderRecord(order);
    return res.status(201).json({ order: saved });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

app.post("/api/orders/:orderId/confirm", async (req: Request, res: Response) => {
  try {
    const order = await getOrderById(req.params.orderId);
    if (!order) {
      return res.status(404).json({ error: "سفارش مورد نظر یافت نشد." });
    }
    const outcome = req.body?.outcome === "failed" ? "failed" : "paid";
    if (order.status === "paid" || order.status === "processing" || order.status === "shipped" || order.status === "delivered") {
      return res.json({ order });
    }

    if (outcome === "paid") {
      for (const line of order.items) {
        const prod = await getProductById(line.id);
        if (prod) {
          const nextStock = Math.max(0, prod.stock - line.quantity);
          await updateProductRecord(prod.id, {
            stock: nextStock,
            stockLabel: stockLabelFor(nextStock),
          });
        }
      }
      if (order.discountCode) {
        await incrementDiscountUsage(order.discountCode);
      }
    }

    const updated = await updateOrderRecord(order.orderId, {
      status: outcome,
      paidAt: new Date().toISOString(),
    });
    return res.json({ order: updated });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

app.post("/api/ai/summarize", async (req: Request, res: Response) => {
  try {
    const { title = "", body = "" } = req.body ?? {};
    const ai = await getAiClient();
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
    });

    const parsed = safeJsonParse(interaction.output_text || "");
    if (!parsed) {
      return res.json({
        executiveSummary: (interaction.output_text || "").trim(),
        keyPoints: [],
      });
    }

    return res.json({
      executiveSummary: String(parsed.executiveSummary ?? "").trim(),
      keyPoints: Array.isArray(parsed.keyPoints)
        ? parsed.keyPoints.map((x) => String(x)).slice(0, 4)
        : [],
    });
  } catch (err) {
    console.error("Summarize error:", err);
    const mapped = mapGeminiError(err);
    return res.status(mapped.status).json({ error: mapped.message });
  }
});

// ==================== ADMIN AUTH API ====================

app.get("/api/admin/auth/status", async (_req: Request, res: Response) => {
  try {
    if (!isSupabaseServerConfigured() && !process.env.SQL_HOST) {
      return res.status(503).json({
        error:
          "متغیرهای اتصال دیتابیس روی سرور تنظیم نشده‌اند. لطفاً VITE_SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY را در تنظیمات Environment Variables پروژه Vercel اضافه و دوباره Deploy کنید.",
      });
    }
    const envPasscodeSet = Boolean(getEnvPasscode());
    const userCount = await countUsers();
    const hasUsers = userCount > 0;
    res.json({
      envPasscodeConfigured: envPasscodeSet,
      hasAdminUsers: hasUsers,
      setupRequired: !envPasscodeSet && !hasUsers,
    });
  } catch (err) {
    res.status(500).json({ error: errorMessage(err) });
  }
});

app.post("/api/admin/auth/setup", async (req: Request, res: Response) => {
  try {
    const existingCount = await countUsers();
    if (getEnvPasscode() || existingCount > 0) {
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
    const superAdmin = await createUserRaw({
      name: name.slice(0, 80),
      email: email.slice(0, 120),
      role: "super_admin",
      active: true,
      passwordSalt: salt,
      passwordHash: hash,
      lastLoginAt: new Date(),
    });

    const tokenPayload = {
      sub: String(superAdmin.id),
      name: superAdmin.name,
      email: superAdmin.email,
      role: superAdmin.role as AdminRole,
    };
    const token = signToken(tokenPayload);
    await audit({ ...tokenPayload, jti: "setup", exp: Date.now() }, "setup_super_admin", superAdmin.email, "ایجاد حساب مدیر ارشد اولیه");

    return res.status(201).json({
      token,
      user: mapUserPublic(superAdmin),
    });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

app.post("/api/admin/auth/firebase", async (req: Request, res: Response) => {
  try {
    const authHeader = req.headers.authorization ?? "";
    const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : String(req.body?.idToken ?? "").trim();
    if (!idToken) {
      return res.status(400).json({ error: "توکن احراز هویت گوگل ارسال نشده است." });
    }
    const decoded = await verifyFirebaseToken(idToken);
    if (!decoded || !decoded.email) {
      return res.status(401).json({ error: "توکن گوگل نامعتبر یا منقضی شده است." });
    }
    const email = decoded.email.toLowerCase();
    const displayName = decoded.name || email.split("@")[0];
    const { user, created } = await upsertFirebaseUser(decoded.uid, email, displayName);

    if (!user) {
      return res.status(403).json({
        error: "این حساب گوگل در فهرست مدیران مجاز ثبت نشده است. از مدیر ارشد بخواهید ایمیل شما را اضافه کند.",
      });
    }
    if (!user.active) {
      return res.status(403).json({ error: "حساب کاربری شما غیرفعال شده است." });
    }

    const tokenPayload = {
      sub: String(user.id),
      name: user.name,
      email: user.email,
      role: user.role as AdminRole,
      isFirebase: true,
    };
    const token = signToken(tokenPayload);
    await audit(
      { ...tokenPayload, jti: "firebase-login", exp: Date.now() },
      created ? "setup_super_admin" : "login_google",
      user.email,
      created ? "ایجاد مدیر ارشد با حساب گوگل" : "ورود با حساب گوگل"
    );

    return res.json({
      token,
      user: mapUserPublic(user),
    });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

app.post("/api/admin/auth/login", async (req: Request, res: Response) => {
  try {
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
      await audit({ ...payload, jti: "login", exp: Date.now() }, "login", payload.email, "ورود با رمز عبور سرور");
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

    const matchedUser = email ? await getUserByEmailRaw(email) : null;
    if (matchedUser && matchedUser.active && verifyPassword(password, matchedUser.passwordSalt, matchedUser.passwordHash)) {
      loginAttempts.delete(clientIp);
      await updateUserRaw(matchedUser.id, { lastLoginAt: new Date() });
      const payload = {
        sub: String(matchedUser.id),
        name: matchedUser.name,
        email: matchedUser.email,
        role: matchedUser.role as AdminRole,
      };
      const token = signToken(payload);
      await audit({ ...payload, jti: "login", exp: Date.now() }, "login", matchedUser.email, "ورود به کنترل‌پنل");
      return res.json({
        token,
        user: mapUserPublic({ ...matchedUser, lastLoginAt: new Date() }),
      });
    }

    registerFailedLogin(clientIp);
    return res.status(401).json({ error: "ایمیل یا رمز عبور اشتباه است." });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

app.post("/api/admin/auth/logout", requireAuth, async (req: AuthedRequest, res: Response) => {
  if (req.admin?.jti && !req.admin.isFirebase) {
    revokedTokens.add(req.admin.jti);
  }
  return res.json({ ok: true });
});

app.get("/api/admin/auth/me", requireAuth, (req: AuthedRequest, res: Response) => {
  const admin = req.admin!;
  res.json({
    user: {
      id: admin.sub,
      name: admin.name,
      email: admin.email,
      role: admin.role,
      active: true,
      createdAt: new Date().toISOString(),
    },
  });
});

// ==================== ADMIN OVERVIEW ====================

app.get("/api/admin/overview", requireAuth, async (_req: AuthedRequest, res: Response) => {
  try {
    const [allArticles, allProducts, allOrders, allDiscounts, allSubscribers, allUsers, allAudit, allComments, allMessages] = await Promise.all([
      listArticles(false),
      listProducts(false),
      listOrders(),
      listDiscounts(),
      listSubscribers(),
      listUsersRaw(),
      listAuditEntries(8),
      listAllComments().catch(() => []),
      listContactMessages().catch(() => []),
    ]);

    const publishedArticles = allArticles.filter((a) => (a.status ?? "published") === "published").length;
    const draftArticles = allArticles.length - publishedArticles;
    const lowStockProducts = allProducts.filter((p) => p.active !== false && p.stock <= 5);
    const paidOrders = allOrders.filter((o) =>
      o.status === "paid" || o.status === "processing" || o.status === "shipped" || o.status === "delivered"
    );
    const totalRevenue = paidOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const pendingOrders = allOrders.filter((o) => o.status === "awaiting_payment" || o.status === "processing").length;
    const pendingComments = allComments.filter((c) => c.status === "pending").length;
    const unreadMessages = allMessages.filter((m) => m.status === "unread").length;

    const categoryCounts: Record<string, number> = {};
    for (const art of allArticles) {
      categoryCounts[art.category] = (categoryCounts[art.category] ?? 0) + 1;
    }

    res.json({
      metrics: {
        totalArticles: allArticles.length,
        publishedArticles,
        draftArticles,
        totalProducts: allProducts.length,
        lowStockProducts: lowStockProducts.length,
        totalOrders: allOrders.length,
        paidOrdersCount: paidOrders.length,
        pendingOrders,
        pendingComments,
        unreadMessages,
        totalRevenue,
        newsletterCount: allSubscribers.length,
        activeDiscounts: allDiscounts.filter((d) => d.active).length,
        adminUsersCount: allUsers.length,
      },
      categoryBreakdown: categoryCounts,
      recentOrders: allOrders.slice(0, 5),
      lowStockList: lowStockProducts.slice(0, 5),
      recentAudit: allAudit,
    });
  } catch (err) {
    res.status(500).json({ error: errorMessage(err) });
  }
});

// ==================== ADMIN ARTICLES CRUD ====================

app.get("/api/admin/articles", requireAuth, requireRoles("super_admin", "editor"), async (_req: AuthedRequest, res: Response) => {
  try {
    res.json({ articles: await listArticles(false) });
  } catch (err) {
    res.status(500).json({ error: errorMessage(err) });
  }
});

app.post("/api/admin/articles", requireAuth, requireRoles("super_admin", "editor"), async (req: AuthedRequest, res: Response) => {
  try {
    const body = req.body ?? {};
    const title = String(body.title ?? "").trim();
    const category = String(body.category ?? "").trim() as CategoryId;

    if (!title || title.length < 3) {
      return res.status(400).json({ error: "تیتر مقاله حداقل باید ۳ کاراکتر باشد." });
    }
    if (!VALID_CATEGORIES.has(category)) {
      return res.status(400).json({ error: "دسته‌بندی انتخاب‌شده معتبر نیست." });
    }
    const image = String(body.image ?? "").trim();
    if (!isSafeMediaUrl(image)) {
      return res.status(400).json({ error: "نشانی تصویر مقاله معتبر نیست." });
    }
    const pdfUrl = String(body.pdfUrl ?? "").trim();
    if (!isSafeMediaUrl(pdfUrl)) {
      return res.status(400).json({ error: "نشانی فایل PDF معتبر نیست." });
    }

    const baseId = sanitizeId(body.id || "", "article");
    const existing = await getArticleById(baseId);
    const id = existing ? `${baseId}-${crypto.randomBytes(2).toString("hex")}` : baseId;

    const blocks: ArticleBlock[] = Array.isArray(body.content)
      ? body.content
          .map((b: Record<string, unknown>) => ({
            type: b?.type === "heading" || b?.type === "quote" ? b.type : "paragraph",
            text: String(b?.text ?? "").trim(),
          }))
          .filter((b: ArticleBlock) => b.text.length > 0)
      : [];

    const keyTakeaways = Array.isArray(body.keyTakeaways)
      ? body.keyTakeaways.map((k: unknown) => String(k).trim()).filter(Boolean).slice(0, 6)
      : [];

    const article: Article = {
      id,
      title: title.slice(0, 220),
      subtitle: String(body.subtitle ?? "").trim().slice(0, 420),
      category,
      author: String(body.author ?? req.admin!.name).trim().slice(0, 100),
      date: String(body.date ?? "به‌تازگی").trim().slice(0, 40),
      readTime: String(body.readTime ?? "۵ دقیقه").trim().slice(0, 40),
      image: image || undefined,
      imageCaption: String(body.imageCaption ?? "").trim().slice(0, 240) || undefined,
      pdfUrl: pdfUrl || undefined,
      accentTone: String(body.accentTone ?? "teal").trim().slice(0, 24),
      featured: Boolean(body.featured),
      status: body.status === "draft" ? "draft" : "published",
      summary: String(body.summary ?? "").trim().slice(0, 800),
      keyTakeaways,
      content: blocks.length ? blocks : [{ type: "paragraph", text: String(body.summary ?? title).trim() }],
      updatedAt: new Date().toISOString(),
    };

    const saved = await createArticleRecord(article);
    await audit(req.admin!, "create_article", saved.id, `ایجاد مطلب «${saved.title}»`);
    return res.status(201).json({ article: saved });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

app.put("/api/admin/articles/:id", requireAuth, requireRoles("super_admin", "editor"), async (req: AuthedRequest, res: Response) => {
  try {
    const existing = await getArticleById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: "مقاله مورد نظر یافت نشد." });
    }
    const body = req.body ?? {};
    const title = body.title !== undefined ? String(body.title).trim() : existing.title;
    const category = (body.category !== undefined ? String(body.category).trim() : existing.category) as CategoryId;

    if (!title || title.length < 3) {
      return res.status(400).json({ error: "تیتر مقاله حداقل باید ۳ کاراکتر باشد." });
    }
    if (!VALID_CATEGORIES.has(category)) {
      return res.status(400).json({ error: "دسته‌بندی انتخاب‌شده معتبر نیست." });
    }
    const image = body.image !== undefined ? String(body.image).trim() : existing.image ?? "";
    if (!isSafeMediaUrl(image)) {
      return res.status(400).json({ error: "نشانی تصویر مقاله معتبر نیست." });
    }
    const pdfUrl = body.pdfUrl !== undefined ? String(body.pdfUrl).trim() : existing.pdfUrl ?? "";
    if (!isSafeMediaUrl(pdfUrl)) {
      return res.status(400).json({ error: "نشانی فایل PDF معتبر نیست." });
    }

    const blocks: ArticleBlock[] = Array.isArray(body.content)
      ? body.content
          .map((b: Record<string, unknown>) => ({
            type: b?.type === "heading" || b?.type === "quote" ? b.type : "paragraph",
            text: String(b?.text ?? "").trim(),
          }))
          .filter((b: ArticleBlock) => b.text.length > 0)
      : existing.content;

    const keyTakeaways = Array.isArray(body.keyTakeaways)
      ? body.keyTakeaways.map((k: unknown) => String(k).trim()).filter(Boolean).slice(0, 6)
      : existing.keyTakeaways;

    const updated = await updateArticleRecord(req.params.id, {
      title: title.slice(0, 220),
      subtitle: body.subtitle !== undefined ? String(body.subtitle).trim().slice(0, 420) : existing.subtitle,
      category,
      author: body.author !== undefined ? String(body.author).trim().slice(0, 100) : existing.author,
      date: body.date !== undefined ? String(body.date).trim().slice(0, 40) : existing.date,
      readTime: body.readTime !== undefined ? String(body.readTime).trim().slice(0, 40) : existing.readTime,
      image: image || undefined,
      imageCaption: body.imageCaption !== undefined ? String(body.imageCaption).trim().slice(0, 240) || undefined : existing.imageCaption,
      pdfUrl: pdfUrl || undefined,
      accentTone: body.accentTone !== undefined ? String(body.accentTone).trim().slice(0, 24) : existing.accentTone,
      featured: body.featured !== undefined ? Boolean(body.featured) : existing.featured,
      status: body.status === "draft" ? "draft" : body.status === "published" ? "published" : existing.status ?? "published",
      summary: body.summary !== undefined ? String(body.summary).trim().slice(0, 800) : existing.summary,
      keyTakeaways,
      content: blocks.length ? blocks : existing.content,
    });

    await audit(req.admin!, "update_article", updated!.id, `ویرایش مطلب «${updated!.title}»`);
    return res.json({ article: updated });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

app.delete("/api/admin/articles/:id", requireAuth, requireRoles("super_admin", "editor"), async (req: AuthedRequest, res: Response) => {
  try {
    const removed = await deleteArticleRecord(req.params.id);
    if (!removed) {
      return res.status(404).json({ error: "مقاله مورد نظر یافت نشد." });
    }
    await audit(req.admin!, "delete_article", removed.id, `حذف مطلب «${removed.title}»`);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

// ==================== ADMIN PRODUCTS CRUD ====================

app.get("/api/admin/products", requireAuth, requireRoles("super_admin", "store_manager"), async (_req: AuthedRequest, res: Response) => {
  try {
    res.json({ products: await listProducts(false) });
  } catch (err) {
    res.status(500).json({ error: errorMessage(err) });
  }
});

app.post("/api/admin/products", requireAuth, requireRoles("super_admin", "store_manager"), async (req: AuthedRequest, res: Response) => {
  try {
    const body = req.body ?? {};
    const title = String(body.title ?? "").trim();
    const category = String(body.category ?? "").trim() as Exclude<ProductCategoryId, "all">;
    if (!title || title.length < 2) {
      return res.status(400).json({ error: "نام محصول حداقل باید ۲ کاراکتر باشد." });
    }
    if (!VALID_PRODUCT_CATEGORIES.has(category)) {
      return res.status(400).json({ error: "دسته‌بندی محصول معتبر نیست." });
    }
    const image = String(body.image ?? "").trim();
    if (!isSafeMediaUrl(image)) {
      return res.status(400).json({ error: "نشانی تصویر محصول معتبر نیست." });
    }
    const price = Math.max(0, Math.round(Number(body.price ?? 0)));
    const oldPriceRaw = body.oldPrice !== undefined && body.oldPrice !== "" ? Math.round(Number(body.oldPrice)) : undefined;
    const stock = Math.max(0, Math.round(Number(body.stock ?? 0)));

    const baseId = sanitizeId(body.id || "", "product");
    const existing = await getProductById(baseId);
    const id = existing ? `${baseId}-${crypto.randomBytes(2).toString("hex")}` : baseId;

    const specs = Array.isArray(body.specs)
      ? body.specs
          .map((s: Record<string, unknown>) => ({
            label: String(s?.label ?? "").trim(),
            value: String(s?.value ?? "").trim(),
          }))
          .filter((s: { label: string; value: string }) => s.label && s.value)
          .slice(0, 12)
      : [];

    const product: Product = {
      id,
      title: title.slice(0, 180),
      authorOrMaker: String(body.authorOrMaker ?? "").trim().slice(0, 120),
      category,
      categoryLabel: String(body.categoryLabel ?? "").trim().slice(0, 80) || "انتشارات ویراگستر",
      price,
      oldPrice: oldPriceRaw && oldPriceRaw > price ? oldPriceRaw : undefined,
      stock,
      stockLabel: stockLabelFor(stock),
      image: image || undefined,
      coverVariant: VALID_COVER_VARIANTS.has(String(body.coverVariant)) ? body.coverVariant : "slate",
      coverEdition: String(body.coverEdition ?? "").trim().slice(0, 60) || undefined,
      coverSubtitle: String(body.coverSubtitle ?? "").trim().slice(0, 120) || undefined,
      synopsis: String(body.synopsis ?? "").trim().slice(0, 1000),
      specs,
      featured: Boolean(body.featured),
      active: body.active !== false,
    };

    const saved = await createProductRecord(product);
    await audit(req.admin!, "create_product", saved.id, `افزودن محصول «${saved.title}»`);
    return res.status(201).json({ product: saved });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

app.put("/api/admin/products/:id", requireAuth, requireRoles("super_admin", "store_manager"), async (req: AuthedRequest, res: Response) => {
  try {
    const existing = await getProductById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: "محصول مورد نظر یافت نشد." });
    }
    const body = req.body ?? {};
    const title = body.title !== undefined ? String(body.title).trim() : existing.title;
    const category = (body.category !== undefined ? String(body.category).trim() : existing.category) as Exclude<ProductCategoryId, "all">;
    if (!title || title.length < 2) {
      return res.status(400).json({ error: "نام محصول حداقل باید ۲ کاراکتر باشد." });
    }
    if (!VALID_PRODUCT_CATEGORIES.has(category)) {
      return res.status(400).json({ error: "دسته‌بندی محصول معتبر نیست." });
    }
    const image = body.image !== undefined ? String(body.image).trim() : existing.image ?? "";
    if (!isSafeMediaUrl(image)) {
      return res.status(400).json({ error: "نشانی تصویر محصول معتبر نیست." });
    }
    const price = body.price !== undefined ? Math.max(0, Math.round(Number(body.price))) : existing.price;
    const oldPriceRaw =
      body.oldPrice !== undefined
        ? body.oldPrice === "" || body.oldPrice === null
          ? undefined
          : Math.round(Number(body.oldPrice))
        : existing.oldPrice;
    const stock = body.stock !== undefined ? Math.max(0, Math.round(Number(body.stock))) : existing.stock;

    const specs = Array.isArray(body.specs)
      ? body.specs
          .map((s: Record<string, unknown>) => ({
            label: String(s?.label ?? "").trim(),
            value: String(s?.value ?? "").trim(),
          }))
          .filter((s: { label: string; value: string }) => s.label && s.value)
          .slice(0, 12)
      : existing.specs;

    const updated = await updateProductRecord(req.params.id, {
      title: title.slice(0, 180),
      authorOrMaker: body.authorOrMaker !== undefined ? String(body.authorOrMaker).trim().slice(0, 120) : existing.authorOrMaker,
      category,
      categoryLabel: body.categoryLabel !== undefined ? String(body.categoryLabel).trim().slice(0, 80) : existing.categoryLabel,
      price,
      oldPrice: oldPriceRaw && oldPriceRaw > price ? oldPriceRaw : undefined,
      stock,
      stockLabel: stockLabelFor(stock),
      image: image || undefined,
      coverVariant:
        body.coverVariant !== undefined && VALID_COVER_VARIANTS.has(String(body.coverVariant))
          ? body.coverVariant
          : existing.coverVariant,
      coverEdition: body.coverEdition !== undefined ? String(body.coverEdition).trim().slice(0, 60) || undefined : existing.coverEdition,
      coverSubtitle: body.coverSubtitle !== undefined ? String(body.coverSubtitle).trim().slice(0, 120) || undefined : existing.coverSubtitle,
      synopsis: body.synopsis !== undefined ? String(body.synopsis).trim().slice(0, 1000) : existing.synopsis,
      specs,
      featured: body.featured !== undefined ? Boolean(body.featured) : existing.featured,
      active: body.active !== undefined ? Boolean(body.active) : existing.active ?? true,
    });

    await audit(req.admin!, "update_product", updated!.id, `ویرایش محصول «${updated!.title}»`);
    return res.json({ product: updated });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

app.delete("/api/admin/products/:id", requireAuth, requireRoles("super_admin", "store_manager"), async (req: AuthedRequest, res: Response) => {
  try {
    const removed = await deleteProductRecord(req.params.id);
    if (!removed) {
      return res.status(404).json({ error: "محصول مورد نظر یافت نشد." });
    }
    await audit(req.admin!, "delete_product", removed.id, `حذف محصول «${removed.title}»`);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

// ==================== ADMIN ORDERS ====================

app.get("/api/admin/orders", requireAuth, requireRoles("super_admin", "store_manager"), async (_req: AuthedRequest, res: Response) => {
  try {
    res.json({ orders: await listOrders() });
  } catch (err) {
    res.status(500).json({ error: errorMessage(err) });
  }
});

app.patch("/api/admin/orders/:orderId/status", requireAuth, requireRoles("super_admin", "store_manager"), async (req: AuthedRequest, res: Response) => {
  try {
    const order = await getOrderById(req.params.orderId);
    if (!order) return res.status(404).json({ error: "سفارش مورد نظر یافت نشد." });
    const status = String(req.body?.status ?? "").trim() as OrderStatus;
    if (!VALID_ORDER_STATUSES.has(status)) {
      return res.status(400).json({ error: "وضعیت سفارش نامعتبر است." });
    }

    const prevStatus = order.status;
    if (status === "cancelled" && (prevStatus === "paid" || prevStatus === "processing")) {
      for (const line of order.items) {
        const prod = await getProductById(line.id);
        if (prod) {
          const nextStock = prod.stock + line.quantity;
          await updateProductRecord(prod.id, { stock: nextStock, stockLabel: stockLabelFor(nextStock) });
        }
      }
    }

    const updated = await updateOrderRecord(order.orderId, { status });
    await audit(req.admin!, "update_order_status", order.orderId, `تغییر وضعیت سفارش از ${prevStatus} به ${status}`);
    return res.json({ order: updated });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

app.delete("/api/admin/orders/:orderId", requireAuth, requireRoles("super_admin"), async (req: AuthedRequest, res: Response) => {
  try {
    const removed = await deleteOrderRecord(req.params.orderId);
    if (!removed) return res.status(404).json({ error: "سفارش مورد نظر یافت نشد." });
    await audit(req.admin!, "delete_order", removed.orderId, `حذف سفارش ${removed.orderId}`);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

// ==================== ADMIN DISCOUNTS ====================

app.get("/api/admin/discounts", requireAuth, requireRoles("super_admin", "store_manager"), async (_req: AuthedRequest, res: Response) => {
  try {
    res.json({ discounts: await listDiscounts() });
  } catch (err) {
    res.status(500).json({ error: errorMessage(err) });
  }
});

app.post("/api/admin/discounts", requireAuth, requireRoles("super_admin", "store_manager"), async (req: AuthedRequest, res: Response) => {
  try {
    const code = String(req.body?.code ?? "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    const percent = Number(req.body?.percent ?? 0);
    if (code.length < 3 || code.length > 24) {
      return res.status(400).json({ error: "کد تخفیف باید بین ۳ تا ۲۴ کاراکتر انگلیسی یا عدد باشد." });
    }
    if (!Number.isFinite(percent) || percent < 1 || percent > 90) {
      return res.status(400).json({ error: "درصد تخفیف باید بین ۱ تا ۹۰ باشد." });
    }
    if (await getDiscountByCode(code)) {
      return res.status(409).json({ error: "این کد تخفیف قبلاً ثبت شده است." });
    }
    const discount = await createDiscountRecord({
      code,
      rate: Math.round(percent) / 100,
      active: req.body?.active !== false,
      description: String(req.body?.description ?? "").trim().slice(0, 140),
    });
    await audit(req.admin!, "create_discount", code, `ایجاد کد تخفیف ${percent}%`);
    return res.status(201).json({ discount });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

app.patch("/api/admin/discounts/:code", requireAuth, requireRoles("super_admin", "store_manager"), async (req: AuthedRequest, res: Response) => {
  try {
    const code = req.params.code.toUpperCase();
    const existing = await getDiscountByCode(code);
    if (!existing) return res.status(404).json({ error: "کد تخفیف یافت نشد." });

    const patch: Partial<{ active: boolean; rate: number; description: string }> = {};
    if (req.body?.active !== undefined) patch.active = Boolean(req.body.active);
    if (req.body?.percent !== undefined) {
      const p = Number(req.body.percent);
      if (Number.isFinite(p) && p >= 1 && p <= 90) patch.rate = Math.round(p) / 100;
    }
    if (req.body?.description !== undefined) {
      patch.description = String(req.body.description).trim().slice(0, 140);
    }
    const updated = await updateDiscountRecord(code, patch);
    await audit(req.admin!, "update_discount", code, `تغییر وضعیت کد تخفیف (${updated!.active ? "فعال" : "غیرفعال"})`);
    return res.json({ discount: updated });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

app.delete("/api/admin/discounts/:code", requireAuth, requireRoles("super_admin", "store_manager"), async (req: AuthedRequest, res: Response) => {
  try {
    const code = req.params.code.toUpperCase();
    const removed = await deleteDiscountRecord(code);
    if (!removed) return res.status(404).json({ error: "کد تخفیف یافت نشد." });
    await audit(req.admin!, "delete_discount", code, `حذف کد تخفیف ${code}`);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

// ==================== ADMIN NEWSLETTER ====================

app.get("/api/admin/newsletter", requireAuth, requireRoles("super_admin", "editor"), async (_req: AuthedRequest, res: Response) => {
  try {
    res.json({ subscribers: await listSubscribers() });
  } catch (err) {
    res.status(500).json({ error: errorMessage(err) });
  }
});

app.delete("/api/admin/newsletter/:email", requireAuth, requireRoles("super_admin", "editor"), async (req: AuthedRequest, res: Response) => {
  try {
    const email = decodeURIComponent(req.params.email).toLowerCase();
    const removed = await deleteSubscriber(email);
    if (!removed) return res.status(404).json({ error: "ایمیل مورد نظر در خبرنامه یافت نشد." });
    await audit(req.admin!, "delete_subscriber", email, `حذف عضو خبرنامه ${email}`);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

// ==================== ADMIN SETTINGS ====================

app.get("/api/admin/settings", requireAuth, requireRoles("super_admin"), async (_req: AuthedRequest, res: Response) => {
  try {
    res.json({ settings: await getSettings() });
  } catch (err) {
    res.status(500).json({ error: errorMessage(err) });
  }
});

app.put("/api/admin/settings", requireAuth, requireRoles("super_admin"), async (req: AuthedRequest, res: Response) => {
  try {
    const current = await getSettings();
    const body = req.body ?? {};
    const next: SiteSettings = {
      siteTitle: String(body.siteTitle ?? current.siteTitle).trim().slice(0, 80) || current.siteTitle,
      tagline: String(body.tagline ?? current.tagline).trim().slice(0, 160),
      announcement: String(body.announcement ?? current.announcement).trim().slice(0, 220),
      freeShippingThreshold: Math.max(0, Math.round(Number(body.freeShippingThreshold ?? current.freeShippingThreshold))),
      expressShippingCost: Math.max(0, Math.round(Number(body.expressShippingCost ?? current.expressShippingCost))),
      courierShippingCost: Math.max(0, Math.round(Number(body.courierShippingCost ?? current.courierShippingCost))),
      newsletterEnabled: body.newsletterEnabled !== undefined ? Boolean(body.newsletterEnabled) : current.newsletterEnabled,
      contactEmail: String(body.contactEmail ?? current.contactEmail).trim().slice(0, 120),
      contactPhone: String(body.contactPhone ?? current.contactPhone).trim().slice(0, 40),
      footerCopyright: String(body.footerCopyright ?? current.footerCopyright).trim().slice(0, 240),
    };
    const saved = await updateSettings(next);
    await audit(req.admin!, "update_settings", "site", "به‌روزرسانی تنظیمات عمومی سایت");
    return res.json({ settings: saved });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

// ==================== ADMIN USERS / RBAC ====================

app.get("/api/admin/users", requireAuth, requireRoles("super_admin"), async (_req: AuthedRequest, res: Response) => {
  try {
    const all = await listUsersRaw();
    res.json({ users: all.map(mapUserPublic) });
  } catch (err) {
    res.status(500).json({ error: errorMessage(err) });
  }
});

app.post("/api/admin/users", requireAuth, requireRoles("super_admin"), async (req: AuthedRequest, res: Response) => {
  try {
    const name = String(req.body?.name ?? "").trim();
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const role = String(req.body?.role ?? "editor").trim() as AdminRole;
    const password = String(req.body?.password ?? "");

    if (name.length < 2) return res.status(400).json({ error: "نام کاربر حداقل باید ۲ کاراکتر باشد." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "ایمیل معتبر نیست." });
    if (!VALID_ROLES.has(role)) return res.status(400).json({ error: "نقش کاربری معتبر نیست." });
    if (password.length < 8) return res.status(400).json({ error: "رمز عبور حداقل باید ۸ کاراکتر باشد." });
    if (await getUserByEmailRaw(email)) return res.status(409).json({ error: "کاربری با این ایمیل قبلاً ثبت شده است." });

    const { salt, hash } = hashPassword(password);
    const created = await createUserRaw({
      name: name.slice(0, 80),
      email: email.slice(0, 120),
      role,
      active: true,
      passwordSalt: salt,
      passwordHash: hash,
    });
    await audit(req.admin!, "create_user", created.email, `تعریف کاربر جدید با نقش ${created.role}`);
    return res.status(201).json({ user: mapUserPublic(created) });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

app.patch("/api/admin/users/:id", requireAuth, requireRoles("super_admin"), async (req: AuthedRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: "شناسه کاربر نامعتبر است." });
    const user = await getUserByIdRaw(id);
    if (!user) return res.status(404).json({ error: "کاربر مورد نظر یافت نشد." });

    const patch: Partial<{
      name: string;
      role: AdminRole;
      active: boolean;
      passwordSalt: string;
      passwordHash: string;
    }> = {};

    if (req.body?.role !== undefined) {
      const nextRole = String(req.body.role) as AdminRole;
      if (!VALID_ROLES.has(nextRole)) return res.status(400).json({ error: "نقش نامعتبر است." });
      if (String(user.id) === req.admin!.sub && nextRole !== "super_admin") {
        return res.status(400).json({ error: "نمی‌توانید سطح دسترسی مدیر ارشد خودتان را کاهش دهید." });
      }
      patch.role = nextRole;
    }
    if (req.body?.active !== undefined) {
      const nextActive = Boolean(req.body.active);
      if (String(user.id) === req.admin!.sub && !nextActive) {
        return res.status(400).json({ error: "نمی‌توانید حساب کاربری فعلی خودتان را غیرفعال کنید." });
      }
      patch.active = nextActive;
    }
    if (req.body?.name !== undefined) {
      const nextName = String(req.body.name).trim();
      if (nextName.length >= 2) patch.name = nextName.slice(0, 80);
    }
    if (typeof req.body?.password === "string" && req.body.password.length >= 8) {
      const { salt, hash } = hashPassword(req.body.password);
      patch.passwordSalt = salt;
      patch.passwordHash = hash;
    }

    const updated = await updateUserRaw(id, patch);
    await audit(req.admin!, "update_user", updated!.email, `ویرایش دسترسی/وضعیت (${updated!.role} · ${updated!.active ? "فعال" : "غیرفعال"})`);
    return res.json({ user: mapUserPublic(updated!) });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

app.delete("/api/admin/users/:id", requireAuth, requireRoles("super_admin"), async (req: AuthedRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: "شناسه کاربر نامعتبر است." });
    const target = await getUserByIdRaw(id);
    if (!target) return res.status(404).json({ error: "کاربر مورد نظر یافت نشد." });
    if (String(target.id) === req.admin!.sub) {
      return res.status(400).json({ error: "نمی‌توانید حساب کاربری فعلی خودتان را حذف کنید." });
    }
    const allUsers = await listUsersRaw();
    if (
      target.role === "super_admin" &&
      allUsers.filter((u) => u.role === "super_admin" && u.active).length <= 1 &&
      !getEnvPasscode()
    ) {
      return res.status(400).json({ error: "حذف آخرین مدیر ارشد مجاز نیست." });
    }
    await deleteUserRaw(id);
    await audit(req.admin!, "delete_user", target.email, `حذف حساب کاربری ${target.email}`);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

// ---- Audit Log ----
app.get("/api/admin/audit", requireAuth, requireRoles("super_admin"), async (_req: AuthedRequest, res: Response) => {
  try {
    res.json({ entries: await listAuditEntries(250) });
  } catch (err) {
    res.status(500).json({ error: errorMessage(err) });
  }
});

// ==================== PUBLIC COMMENTS & ORDER TRACKING ====================

const commentRateLimits = new Map<string, { count: number; resetAt: number }>();

function checkCommentRateLimit(ip: string): boolean {
  const now = Date.now();
  const rec = commentRateLimits.get(ip);
  if (!rec || now > rec.resetAt) {
    commentRateLimits.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (rec.count >= 6) return false;
  rec.count += 1;
  return true;
}

function normalizePhoneDigits(raw: string): string {
  const persianMap = "۰۱۲۳۴۵۶۷۸۹";
  const arabicMap = "٠١٢٣٤٥٦٧٨٩";
  return String(raw || "")
    .replace(/[۰-۹]/g, (d) => String(persianMap.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(arabicMap.indexOf(d)))
    .replace(/\D/g, "");
}

app.get("/api/articles/:id/comments", async (req: Request, res: Response) => {
  try {
    const comments = await listApprovedCommentsByArticle(req.params.id);
    res.json({ comments });
  } catch (err) {
    res.status(500).json({ error: errorMessage(err) });
  }
});

app.post("/api/articles/:id/comments", async (req: Request, res: Response) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || "unknown";
    if (!checkCommentRateLimit(clientIp)) {
      return res.status(429).json({
        error: "تعداد دیدگاه‌های ارسالی زیاد بوده است. لطفاً چند دقیقه دیگر دوباره تلاش کنید.",
      });
    }
    const article = await getArticleById(req.params.id);
    if (!article || (article.status ?? "published") !== "published") {
      return res.status(404).json({ error: "مقاله مورد نظر یافت نشد." });
    }
    const authorName = String(req.body?.authorName ?? "").trim();
    const authorEmail = String(req.body?.authorEmail ?? "").trim().toLowerCase();
    const body = String(req.body?.body ?? "").trim();

    if (authorName.length < 2 || authorName.length > 80) {
      return res.status(400).json({ error: "لطفاً نام خود را (بین ۲ تا ۸۰ کاراکتر) وارد کنید." });
    }
    if (authorEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(authorEmail)) {
      return res.status(400).json({ error: "نشانی ایمیل واردشده معتبر نیست." });
    }
    if (body.length < 5 || body.length > 1500) {
      return res.status(400).json({ error: "متن دیدگاه باید بین ۵ تا ۱۵۰۰ کاراکتر باشد." });
    }

    const comment = await createCommentRecord({
      articleId: article.id,
      authorName,
      authorEmail,
      body,
    });
    return res.status(201).json({
      comment,
      message: "دیدگاه شما با موفقیت ثبت شد و پس از تأیید تحریریه نمایش داده می‌شود.",
    });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

app.post("/api/orders/track", async (req: Request, res: Response) => {
  try {
    const orderId = String(req.body?.orderId ?? "").trim().toUpperCase();
    const phoneDigits = normalizePhoneDigits(String(req.body?.phone ?? ""));
    if (!orderId || phoneDigits.length < 7) {
      return res.status(400).json({ error: "لطفاً کد پیگیری سفارش و شماره تماس ثبت‌شده را کامل وارد کنید." });
    }
    const order = await getOrderById(orderId);
    if (!order) {
      return res.status(404).json({ error: "سفارشی با این کد پیگیری یافت نشد." });
    }
    const storedPhone = normalizePhoneDigits(order.customer?.phone || "");
    if (!storedPhone || (storedPhone !== phoneDigits && !storedPhone.endsWith(phoneDigits.slice(-7)))) {
      return res.status(404).json({ error: "سفارشی با این مشخصات یافت نشد." });
    }
    return res.json({
      order: {
        orderId: order.orderId,
        refId: order.refId,
        status: order.status,
        gateway: order.gateway,
        subtotal: order.subtotal,
        discountCode: order.discountCode,
        discountAmount: order.discountAmount,
        shippingCost: order.shippingCost,
        shippingMethod: order.shippingMethod,
        totalAmount: order.totalAmount,
        items: order.items,
        customerName: order.customer.fullName,
        city: order.customer.city,
        paidAt: order.paidAt,
        createdAt: order.createdAt,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

// ==================== ADMIN COMMENTS & STORAGE UPLOAD ====================

const VALID_COMMENT_STATUSES = new Set<CommentStatus>(["pending", "approved", "rejected"]);

app.get("/api/admin/comments", requireAuth, requireRoles("super_admin", "editor"), async (_req: AuthedRequest, res: Response) => {
  try {
    const [allComments, allArticles] = await Promise.all([listAllComments(), listArticles(false)]);
    const titleMap = new Map(allArticles.map((a) => [a.id, a.title]));
    res.json({
      comments: allComments.map((c) => ({
        ...c,
        articleTitle: titleMap.get(c.articleId) ?? c.articleId,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: errorMessage(err) });
  }
});

app.patch("/api/admin/comments/:id", requireAuth, requireRoles("super_admin", "editor"), async (req: AuthedRequest, res: Response) => {
  try {
    const status = String(req.body?.status ?? "").trim() as CommentStatus;
    if (!VALID_COMMENT_STATUSES.has(status)) {
      return res.status(400).json({ error: "وضعیت دیدگاه نامعتبر است." });
    }
    const updated = await updateCommentStatus(req.params.id, status);
    if (!updated) return res.status(404).json({ error: "دیدگاه یافت نشد." });
    await audit(req.admin!, "moderate_comment", updated.id, `تغییر وضعیت دیدگاه به ${status}`);
    return res.json({ comment: updated });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

app.delete("/api/admin/comments/:id", requireAuth, requireRoles("super_admin", "editor"), async (req: AuthedRequest, res: Response) => {
  try {
    const removed = await deleteCommentRecord(req.params.id);
    if (!removed) return res.status(404).json({ error: "دیدگاه یافت نشد." });
    await audit(req.admin!, "delete_comment", removed.id, `حذف دیدگاه ${removed.authorName}`);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

const ALLOWED_IMAGE_MIMES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
const ALLOWED_PDF_MIMES = new Set(["application/pdf"]);

app.post(
  "/api/admin/upload",
  express.json({ limit: "18mb" }),
  requireAuth,
  requireRoles("super_admin", "editor", "store_manager"),
  async (req: AuthedRequest, res: Response) => {
    try {
      if (!isSupabaseStorageAvailable()) {
        return res.status(503).json({
          error: "برای آپلود مستقیم فایل باید متغیرهای Supabase Storage روی سرور فعال باشند.",
        });
      }
      const filename = String(req.body?.filename ?? "file").trim();
      const mimeType = String(req.body?.mimeType ?? "").trim().toLowerCase();
      const folder = req.body?.folder === "pdfs" ? "pdfs" : "images";
      const dataBase64Raw = String(req.body?.dataBase64 ?? "").trim();

      if (!dataBase64Raw) {
        return res.status(400).json({ error: "محتوای فایل ارسال نشده است." });
      }
      if (folder === "images" && !ALLOWED_IMAGE_MIMES.has(mimeType)) {
        return res.status(400).json({ error: "فرمت تصویر باید PNG، JPG، WebP یا GIF باشد." });
      }
      if (folder === "pdfs" && !ALLOWED_PDF_MIMES.has(mimeType)) {
        return res.status(400).json({ error: "فقط فایل با فرمت PDF مجاز است." });
      }

      const cleanedB64 = dataBase64Raw.includes(",") ? dataBase64Raw.split(",").pop() || "" : dataBase64Raw;
      const buffer = Buffer.from(cleanedB64, "base64");
      const maxBytes = folder === "pdfs" ? 12 * 1024 * 1024 : 5 * 1024 * 1024;
      if (buffer.length === 0 || buffer.length > maxBytes) {
        return res.status(400).json({
          error: folder === "pdfs" ? "حجم فایل PDF باید کمتر از ۱۲ مگابایت باشد." : "حجم تصویر باید کمتر از ۵ مگابایت باشد.",
        });
      }
      if (folder === "pdfs" && buffer.subarray(0, 4).toString("ascii") !== "%PDF") {
        return res.status(400).json({ error: "فایل انتخاب‌شده یک PDF معتبر نیست." });
      }

      const uploaded = await uploadMediaFile({ buffer, filename, mimeType, folder });
      await audit(req.admin!, "upload_media", uploaded.path, `آپلود فایل (${folder}) به Supabase Storage`);
      return res.status(201).json({
        url: uploaded.url,
        path: uploaded.path,
        mimeType,
        size: buffer.length,
      });
    } catch (err) {
      return res.status(500).json({ error: errorMessage(err) });
    }
  }
);

function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    });
}

function cleanBlockText(html: string): string {
  const withoutTags = html.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "");
  return decodeHtmlEntities(withoutTags).replace(/\s+/g, " ").trim();
}

function formatPersianReadTime(wordCount: number): string {
  const minutes = Math.max(1, Math.round(wordCount / 180));
  const faDigits = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  const numStr = String(minutes).replace(/\d/g, (d) => faDigits[Number(d)] || d);
  return `${numStr} دقیقه`;
}

app.post(
  "/api/admin/articles/import-docx",
  express.json({ limit: "15mb" }),
  requireAuth,
  requireRoles("super_admin", "editor"),
  async (req: AuthedRequest, res: Response) => {
    try {
      const filename = String(req.body?.filename ?? "document.docx").trim();
      const dataBase64Raw = String(req.body?.dataBase64 ?? "").trim();
      const saveAsDraft = req.body?.saveAsDraft === true;
      const requestedCategory = String(req.body?.category ?? "iran-tech").trim() as CategoryId;
      const category: CategoryId = VALID_CATEGORIES.has(requestedCategory) ? requestedCategory : "iran-tech";

      if (!dataBase64Raw) {
        return res.status(400).json({ error: "محتوای فایل Word ارسال نشده است." });
      }
      if (!/\.docx$/i.test(filename)) {
        return res.status(400).json({ error: "لطفاً فقط فایل Word با پسوند ‎.docx‎ انتخاب کنید. فایل‌های قدیمی ‎.doc‎ را در Word با Save As به ‎.docx‎ تبدیل کنید." });
      }

      const cleanedB64 = dataBase64Raw.includes(",") ? dataBase64Raw.split(",").pop() || "" : dataBase64Raw;
      const buffer = Buffer.from(cleanedB64, "base64");
      if (buffer.length < 4 || buffer.length > 10 * 1024 * 1024) {
        return res.status(400).json({ error: "حجم فایل Word باید کمتر از ۱۰ مگابایت باشد." });
      }
      if (buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
        return res.status(400).json({ error: "فایل انتخاب‌شده یک فایل معتبر ‎.docx‎ نیست." });
      }

      let embeddedImagesCount = 0;
      let featuredImageUrl = "";

      const mammothModule = await import("mammoth");
      const mammoth = mammothModule.default || mammothModule;

      const result = await mammoth.convertToHtml(
        { buffer },
        {
          convertImage: mammoth.images.imgElement(async (image) => {
            embeddedImagesCount += 1;
            if (!featuredImageUrl && isSupabaseStorageAvailable()) {
              const mimeType = (image.contentType || "").toLowerCase();
              if (ALLOWED_IMAGE_MIMES.has(mimeType)) {
                try {
                  const imgBuffer = await image.readAsBuffer();
                  if (imgBuffer.length > 0 && imgBuffer.length <= 5 * 1024 * 1024) {
                    const ext = mimeType.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
                    const uploaded = await uploadMediaFile({
                      buffer: imgBuffer,
                      filename: `docx-cover-${Date.now()}.${ext}`,
                      mimeType,
                      folder: "images",
                    });
                    featuredImageUrl = uploaded.url;
                  }
                } catch {
                  // Ignore optional cover extraction failure
                }
              }
            }
            return { src: "" };
          }),
        }
      );

      const html = result.value || "";
      const tokenRegex = /<(h[1-4]|blockquote|p|li)[^>]*>([\s\S]*?)<\/\1>/gi;
      const rawItems: Array<{ tag: string; text: string }> = [];
      let match: RegExpExecArray | null;
      while ((match = tokenRegex.exec(html)) !== null) {
        const tag = match[1].toLowerCase();
        const text = cleanBlockText(match[2]);
        if (text) {
          rawItems.push({ tag, text });
        }
      }

      const fallbackTitle = filename
        .replace(/\.docx$/i, "")
        .replace(/[_-]+/g, " ")
        .trim()
        .slice(0, 180) || "مقاله جدید از فایل Word";

      let title = fallbackTitle;
      let startIndex = 0;
      if (rawItems.length > 0) {
        const first = rawItems[0];
        if (first.tag.startsWith("h") || first.text.length <= 140) {
          title = first.text.slice(0, 220);
          startIndex = 1;
        }
      }

      const bodyItems = rawItems.slice(startIndex);
      let subtitle = "";
      let contentStart = 0;
      if (bodyItems.length > 0 && bodyItems[0].tag === "p" && bodyItems[0].text.length <= 280 && bodyItems.length > 1) {
        subtitle = bodyItems[0].text.slice(0, 420);
        contentStart = 1;
      }

      const blocks: ArticleBlock[] = [];
      const textParts: string[] = [];
      let totalWords = 0;

      for (const item of bodyItems.slice(contentStart)) {
        totalWords += item.text.split(/\s+/).filter(Boolean).length;
        if (item.tag.startsWith("h")) {
          blocks.push({ type: "heading", text: item.text });
          textParts.push(`## ${item.text}`);
        } else if (item.tag === "blockquote") {
          blocks.push({ type: "quote", text: item.text });
          textParts.push(`> ${item.text}`);
        } else if (item.tag === "li") {
          const bullet = `• ${item.text}`;
          blocks.push({ type: "paragraph", text: bullet });
          textParts.push(bullet);
        } else {
          blocks.push({ type: "paragraph", text: item.text });
          textParts.push(item.text);
        }
      }

      // If document only had title + 1 short paragraph, keep that paragraph in body too
      if (blocks.length === 0 && subtitle) {
        blocks.push({ type: "paragraph", text: subtitle });
        textParts.push(subtitle);
        totalWords += subtitle.split(/\s+/).filter(Boolean).length;
      }

      if (blocks.length === 0) {
        return res.status(400).json({ error: "متن قابل خواندن در فایل Word یافت نشد." });
      }

      const summarySource = subtitle || blocks.find((b) => b.type === "paragraph")?.text || title;
      const summary = summarySource.length > 220 ? `${summarySource.slice(0, 217).trim()}...` : summarySource;
      const readTime = formatPersianReadTime(totalWords);
      const contentText = textParts.join("\n\n");

      const preview = {
        title,
        subtitle,
        summary,
        readTime,
        contentText,
        image: featuredImageUrl,
        embeddedImagesCount,
      };

      if (!saveAsDraft) {
        await audit(req.admin!, "import_docx_preview", filename, `استخراج پیش‌نمایش مقاله از فایل Word: ${title}`).catch(() => undefined);
        return res.json({ preview });
      }

      const baseId = sanitizeId(filename.replace(/\.docx$/i, ""), "article");
      const existing = await getArticleById(baseId);
      const id = existing ? `${baseId}-${crypto.randomBytes(2).toString("hex")}` : baseId;

      const article: Article = {
        id,
        title,
        subtitle,
        category,
        author: req.admin!.name || "تحریریه ویراگستر",
        date: new Date().toLocaleDateString("fa-IR"),
        readTime,
        image: featuredImageUrl || undefined,
        accentTone: "teal",
        featured: false,
        status: "draft",
        summary,
        keyTakeaways: [],
        content: blocks,
      };

      const created = await createArticleRecord(article);
      await audit(req.admin!, "import_docx_draft", created.id, `ورود گروهی مقاله به عنوان پیش‌نویس از فایل Word: ${created.title}`).catch(() => undefined);
      return res.status(201).json({ article: created, preview });
    } catch (err) {
      return res.status(500).json({ error: errorMessage(err) });
    }
  }
);

// ==================== AD BANNERS & CONTACT MESSAGES ====================

const contactRateLimitMap = new Map<string, { count: number; resetAt: number }>();

function isValidBannerLink(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

app.get("/api/banners", async (_req: Request, res: Response) => {
  try {
    const banners = await listAdBanners();
    res.json({ banners });
  } catch (err) {
    res.status(500).json({ error: errorMessage(err) });
  }
});

app.get("/api/admin/banners", requireAuth, requireRoles("super_admin", "editor"), async (_req: AuthedRequest, res: Response) => {
  try {
    const banners = await listAdBanners();
    res.json({ banners });
  } catch (err) {
    res.status(500).json({ error: errorMessage(err) });
  }
});

app.put("/api/admin/banners/:slot", requireAuth, requireRoles("super_admin", "editor"), async (req: AuthedRequest, res: Response) => {
  try {
    const slot = req.params.slot === "mid-feed" ? "mid-feed" : req.params.slot === "top-editorial" ? "top-editorial" : null;
    if (!slot) {
      return res.status(400).json({ error: "شناسه جایگاه بنر نامعتبر است." });
    }
    const title = String(req.body?.title ?? "").trim().slice(0, 140);
    const subtitle = String(req.body?.subtitle ?? "").trim().slice(0, 260);
    const label = String(req.body?.label ?? "").trim().slice(0, 60);
    const ctaLabel = String(req.body?.ctaLabel ?? "مشاهده").trim().slice(0, 60);
    const linkUrl = String(req.body?.linkUrl ?? "/contact").trim();
    const image = String(req.body?.image ?? "").trim();
    const active = req.body?.active !== false;

    if (!title) {
      return res.status(400).json({ error: "عنوان بنر نمی‌تواند خالی باشد." });
    }
    if (!isValidBannerLink(linkUrl)) {
      return res.status(400).json({ error: "لینک بنر باید یک مسیر داخلی (مثل /contact) یا نشانی http/https معتبر باشد." });
    }
    if (image && !isValidBannerLink(image)) {
      return res.status(400).json({ error: "نشانی تصویر بنر معتبر نیست." });
    }

    const banner: AdBanner = {
      id: `banner-${slot}`,
      slot,
      label,
      title,
      subtitle,
      ctaLabel,
      linkUrl,
      image: image || undefined,
      active,
    };
    const saved = await upsertAdBanner(banner);
    await audit(req.admin!, "update_banner", slot, `به‌روزرسانی بنر تبلیغاتی (${slot})`);
    return res.json({ banner: saved });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

app.post("/api/contact", async (req: Request, res: Response) => {
  try {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    const entry = contactRateLimitMap.get(ip);
    if (entry && now < entry.resetAt) {
      if (entry.count >= 5) {
        return res.status(429).json({ error: "تعداد درخواست‌های شما زیاد است. لطفاً چند دقیقه بعد دوباره تلاش کنید." });
      }
      entry.count += 1;
    } else {
      contactRateLimitMap.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    }

    const fullName = String(req.body?.fullName ?? "").trim().slice(0, 100);
    const email = String(req.body?.email ?? "").trim().slice(0, 160);
    const phone = String(req.body?.phone ?? "").trim().slice(0, 30);
    const subject = String(req.body?.subject ?? "").trim().slice(0, 120);
    const message = String(req.body?.message ?? "").trim().slice(0, 3000);

    if (fullName.length < 2) {
      return res.status(400).json({ error: "لطفاً نام و نام خانوادگی خود را وارد کنید." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "لطفاً یک نشانی ایمیل معتبر وارد کنید." });
    }
    if (subject.length < 2) {
      return res.status(400).json({ error: "لطفاً موضوع پیام را انتخاب کنید." });
    }
    if (message.length < 10) {
      return res.status(400).json({ error: "متن پیام باید حداقل ۱۰ کاراکتر باشد." });
    }

    await createContactMessageRecord({ fullName, email, phone, subject, message });
    return res.status(201).json({
      ok: true,
      message: "پیام شما با موفقیت ثبت شد. تحریریه و پشتیبانی ویراگستر در کوتاه‌ترین زمان با شما تماس می‌گیرند.",
    });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

const VALID_MSG_STATUSES = new Set<ContactMessageStatus>(["unread", "read", "replied"]);

app.get("/api/admin/messages", requireAuth, requireRoles("super_admin", "editor"), async (_req: AuthedRequest, res: Response) => {
  try {
    const messages = await listContactMessages();
    res.json({ messages });
  } catch (err) {
    res.status(500).json({ error: errorMessage(err) });
  }
});

app.patch("/api/admin/messages/:id", requireAuth, requireRoles("super_admin", "editor"), async (req: AuthedRequest, res: Response) => {
  try {
    const status = String(req.body?.status ?? "").trim() as ContactMessageStatus;
    if (!VALID_MSG_STATUSES.has(status)) {
      return res.status(400).json({ error: "وضعیت پیام نامعتبر است." });
    }
    const updated = await updateContactMessageStatus(req.params.id, status);
    if (!updated) return res.status(404).json({ error: "پیام یافت نشد." });
    await audit(req.admin!, "update_message_status", updated.id, `تغییر وضعیت پیام تماس به ${status}`);
    return res.json({ message: updated });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

app.delete("/api/admin/messages/:id", requireAuth, requireRoles("super_admin", "editor"), async (req: AuthedRequest, res: Response) => {
  try {
    const removed = await deleteContactMessageRecord(req.params.id);
    if (!removed) return res.status(404).json({ error: "پیام یافت نشد." });
    await audit(req.admin!, "delete_message", removed.id, `حذف پیام تماس ${removed.fullName}`);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: errorMessage(err) });
  }
});

// ==================== SERVER START ====================

async function startServer() {
  if (process.env.NODE_ENV !== "production" && !process.env.VERCEL) {
    const { createServer: createViteServer } = await import("vite");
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

const isVercel = Boolean(process.env.VERCEL);
const isDirectRun =
  typeof process.argv[1] === "string" &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (!isVercel && isDirectRun) {
  startServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}

export { app };
export default app;
