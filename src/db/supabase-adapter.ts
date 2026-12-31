import crypto from "crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { INITIAL_ARTICLES } from "../data/articles.ts";
import { PRODUCTS as INITIAL_PRODUCTS } from "../data/products.ts";
import { DEFAULT_AD_BANNERS } from "../data/defaultBanners.ts";
import type {
  AdBanner,
  AdminRole,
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
} from "../types.ts";

export interface UserRow {
  id: number;
  uid: string | null;
  name: string;
  email: string;
  role: string;
  active: boolean;
  passwordSalt: string;
  passwordHash: string;
  createdAt: Date;
  lastLoginAt: Date | null;
}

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

let cachedClient: SupabaseClient | null = null;
let supabaseSeedPromise: Promise<void> | null = null;

export function isSupabaseServerConfigured(): boolean {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  return Boolean(url && key);
}

function getClient(): SupabaseClient {
  if (!cachedClient) {
    const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
    const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
    cachedClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedClient;
}

function isMissingColumnError(error: unknown, column: string): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { code?: string; message?: string; details?: string };
  const msg = `${e.message || ""} ${e.details || ""}`.toLowerCase();
  return (e.code === "PGRST204" || e.code === "42703" || msg.includes("could not find")) && msg.includes(column.toLowerCase());
}

function wrapError(context: string, error: unknown): never {
  console.error(`Supabase error (${context}):`, error);
  const e = (error && typeof error === "object" ? error : {}) as { code?: string; message?: string };
  const code = String(e.code || "");
  if (code === "42P01" || code === "PGRST205") {
    throw new Error(
      "جدول مورد نظر در پایگاه داده Supabase هنوز ساخته نشده است. لطفاً فایل supabase/upgrade_v2.sql را در Supabase → SQL Editor اجرا کنید.",
      { cause: error }
    );
  }
  if (code === "42703" || code === "PGRST204") {
    throw new Error(
      "ساختار جدول در پایگاه داده Supabase به‌روز نیست (ستون جدید پیدا نشد). لطفاً فایل supabase/upgrade_v2.sql را در Supabase → SQL Editor اجرا کنید.",
      { cause: error }
    );
  }
  if (code === "23505") {
    throw new Error("این شناسه قبلاً در پایگاه داده ثبت شده است.", { cause: error });
  }
  const suffix = code ? ` (کد: ${code})` : "";
  throw new Error(`خطا در ارتباط با پایگاه داده Supabase${suffix}. لطفاً کمی بعد دوباره تلاش کنید.`, {
    cause: error,
  });
}

function toDate(val: unknown): Date {
  if (val instanceof Date) return val;
  if (typeof val === "string" || typeof val === "number") return new Date(val);
  return new Date();
}

function toNullableDate(val: unknown): Date | null {
  if (!val) return null;
  const d = new Date(String(val));
  return Number.isNaN(d.getTime()) ? null : d;
}

// ==================== MAPPERS ====================

function mapArticleRow(row: Record<string, unknown>): Article {
  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    subtitle: String(row.subtitle ?? ""),
    category: String(row.category) as CategoryId,
    author: String(row.author ?? ""),
    date: String(row.date ?? ""),
    readTime: String(row.read_time ?? "۵ دقیقه"),
    image: row.image ? String(row.image) : undefined,
    imageCaption: row.image_caption ? String(row.image_caption) : undefined,
    pdfUrl: row.pdf_url ? String(row.pdf_url) : undefined,
    accentTone: row.accent_tone ? String(row.accent_tone) : "teal",
    featured: Boolean(row.featured),
    status: row.status === "draft" ? "draft" : "published",
    summary: String(row.summary ?? ""),
    keyTakeaways: Array.isArray(row.key_takeaways) ? (row.key_takeaways as string[]) : [],
    content: Array.isArray(row.content) ? (row.content as ArticleBlock[]) : [],
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapProductRow(row: Record<string, unknown>): Product {
  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    authorOrMaker: String(row.author_or_maker ?? ""),
    category: String(row.category) as Exclude<ProductCategoryId, "all">,
    categoryLabel: String(row.category_label ?? ""),
    price: Number(row.price ?? 0),
    oldPrice: row.old_price !== null && row.old_price !== undefined ? Number(row.old_price) : undefined,
    stock: Number(row.stock ?? 0),
    stockLabel: String(row.stock_label ?? "ناموجود"),
    image: row.image ? String(row.image) : undefined,
    coverVariant: (row.cover_variant ? String(row.cover_variant) : "slate") as Product["coverVariant"],
    coverEdition: row.cover_edition ? String(row.cover_edition) : undefined,
    coverSubtitle: row.cover_subtitle ? String(row.cover_subtitle) : undefined,
    synopsis: String(row.synopsis ?? ""),
    specs: Array.isArray(row.specs) ? (row.specs as Array<{ label: string; value: string }>) : [],
    featured: Boolean(row.featured),
    active: row.active !== false,
  };
}

function mapOrderRow(row: Record<string, unknown>): OrderRecord {
  return {
    orderId: String(row.order_id),
    refId: String(row.ref_id ?? ""),
    gateway: String(row.gateway ?? "zarinpal") as OrderRecord["gateway"],
    subtotal: Number(row.subtotal ?? 0),
    discountCode: String(row.discount_code ?? ""),
    discountAmount: Number(row.discount_amount ?? 0),
    shippingCost: Number(row.shipping_cost ?? 0),
    shippingMethod: String(row.shipping_method ?? "express") as OrderRecord["shippingMethod"],
    totalAmount: Number(row.total_amount ?? 0),
    items: Array.isArray(row.items) ? (row.items as OrderRecord["items"]) : [],
    customer: row.customer as OrderRecord["customer"],
    paidAt: String(row.paid_at ?? ""),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    status: String(row.status ?? "awaiting_payment") as OrderStatus,
  };
}

function mapDiscountRow(row: Record<string, unknown>): DiscountCode {
  return {
    code: String(row.code),
    rate: Number(row.rate ?? 0.1),
    active: Boolean(row.active),
    description: String(row.description ?? ""),
    usedCount: Number(row.used_count ?? 0),
    createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
  };
}

function mapSubscriberRow(row: Record<string, unknown>): NewsletterSubscriber {
  return {
    email: String(row.email),
    subscribedAt: row.subscribed_at ? String(row.subscribed_at) : new Date().toISOString(),
  };
}

function mapSettingsRow(row: Record<string, unknown>): SiteSettings {
  return {
    siteTitle: String(row.site_title ?? DEFAULT_SETTINGS.siteTitle),
    tagline: String(row.tagline ?? DEFAULT_SETTINGS.tagline),
    announcement: String(row.announcement ?? ""),
    freeShippingThreshold: Number(row.free_shipping_threshold ?? DEFAULT_SETTINGS.freeShippingThreshold),
    expressShippingCost: Number(row.express_shipping_cost ?? DEFAULT_SETTINGS.expressShippingCost),
    courierShippingCost: Number(row.courier_shipping_cost ?? DEFAULT_SETTINGS.courierShippingCost),
    newsletterEnabled: row.newsletter_enabled !== false,
    contactEmail: String(row.contact_email ?? DEFAULT_SETTINGS.contactEmail),
    contactPhone: String(row.contact_phone ?? DEFAULT_SETTINGS.contactPhone),
    footerCopyright: String(row.footer_copyright ?? DEFAULT_SETTINGS.footerCopyright),
  };
}

function mapUserRow(row: Record<string, unknown>): UserRow {
  return {
    id: Number(row.id),
    uid: row.uid ? String(row.uid) : null,
    name: String(row.name ?? ""),
    email: String(row.email ?? ""),
    role: String(row.role ?? "editor"),
    active: Boolean(row.active),
    passwordSalt: String(row.password_salt ?? ""),
    passwordHash: String(row.password_hash ?? ""),
    createdAt: toDate(row.created_at),
    lastLoginAt: toNullableDate(row.last_login_at),
  };
}

function mapAuditRow(row: Record<string, unknown>): AuditEntry {
  return {
    id: String(row.id),
    actorName: String(row.actor_name ?? ""),
    actorEmail: String(row.actor_email ?? ""),
    actorRole: String(row.actor_role ?? "super_admin") as AdminRole,
    action: String(row.action ?? ""),
    target: String(row.target ?? ""),
    details: String(row.details ?? ""),
    createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
  };
}

// ==================== SEED ====================

export async function ensureSeeded(): Promise<void> {
  if (!supabaseSeedPromise) {
    supabaseSeedPromise = (async () => {
      try {
        const sb = getClient();

        const { data: settingsRow, error: sErr } = await sb
          .from("site_settings")
          .select("id")
          .eq("id", 1)
          .maybeSingle();
        if (sErr) throw sErr;
        if (!settingsRow) {
          await sb.from("site_settings").upsert(
            {
              id: 1,
              site_title: DEFAULT_SETTINGS.siteTitle,
              tagline: DEFAULT_SETTINGS.tagline,
              announcement: DEFAULT_SETTINGS.announcement,
              free_shipping_threshold: DEFAULT_SETTINGS.freeShippingThreshold,
              express_shipping_cost: DEFAULT_SETTINGS.expressShippingCost,
              courier_shipping_cost: DEFAULT_SETTINGS.courierShippingCost,
              newsletter_enabled: DEFAULT_SETTINGS.newsletterEnabled,
              contact_email: DEFAULT_SETTINGS.contactEmail,
              contact_phone: DEFAULT_SETTINGS.contactPhone,
              footer_copyright: DEFAULT_SETTINGS.footerCopyright,
            },
            { onConflict: "id", ignoreDuplicates: true }
          );
        }

        const { data: artRow, error: aErr } = await sb.from("articles").select("id").limit(1);
        if (aErr) throw aErr;
        if (!artRow || artRow.length === 0) {
          const { error: insErr } = await sb.from("articles").upsert(
            INITIAL_ARTICLES.map((a) => ({
              id: a.id,
              title: a.title,
              subtitle: a.subtitle,
              category: a.category,
              author: a.author,
              date: a.date,
              read_time: a.readTime,
              image: a.image ?? null,
              image_caption: a.imageCaption ?? null,
              accent_tone: a.accentTone ?? "teal",
              featured: Boolean(a.featured),
              status: a.status ?? "published",
              summary: a.summary,
              key_takeaways: a.keyTakeaways,
              content: a.content,
            })),
            { onConflict: "id", ignoreDuplicates: true }
          );
          if (insErr) throw insErr;
        }

        const { data: prodRow, error: pErr } = await sb.from("products").select("id").limit(1);
        if (pErr) throw pErr;
        if (!prodRow || prodRow.length === 0) {
          const { error: insErr } = await sb.from("products").upsert(
            INITIAL_PRODUCTS.map((p) => ({
              id: p.id,
              title: p.title,
              author_or_maker: p.authorOrMaker,
              category: p.category,
              category_label: p.categoryLabel,
              price: p.price,
              old_price: p.oldPrice ?? null,
              stock: p.stock,
              stock_label: p.stockLabel,
              image: p.image ?? null,
              cover_variant: p.coverVariant ?? "slate",
              cover_edition: p.coverEdition ?? null,
              cover_subtitle: p.coverSubtitle ?? null,
              synopsis: p.synopsis,
              specs: p.specs,
              featured: Boolean(p.featured),
              active: p.active ?? true,
            })),
            { onConflict: "id", ignoreDuplicates: true }
          );
          if (insErr) throw insErr;
        }

        const { data: discRow, error: dErr } = await sb.from("discount_codes").select("code").limit(1);
        if (dErr) throw dErr;
        if (!discRow || discRow.length === 0) {
          await sb.from("discount_codes").upsert(
            [
              {
                code: "VIRA10",
                rate: 0.1,
                active: true,
                description: "تخفیف ۱۰ درصدی خوانندگان ویراگستر",
                used_count: 0,
              },
              {
                code: "KETAB15",
                rate: 0.15,
                active: true,
                description: "تخفیف ۱۵ درصدی خرید کتاب",
                used_count: 0,
              },
            ],
            { onConflict: "code", ignoreDuplicates: true }
          );
        }
      } catch (err) {
        supabaseSeedPromise = null;
        wrapError("seed", err);
      }
    })();
  }
  await supabaseSeedPromise;
}

// ==================== SETTINGS ====================

export async function getSettings(): Promise<SiteSettings> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient().from("site_settings").select("*").eq("id", 1).maybeSingle();
    if (error) throw error;
    return data ? mapSettingsRow(data) : { ...DEFAULT_SETTINGS };
  } catch (err) {
    wrapError("getSettings", err);
  }
}

export async function updateSettings(next: SiteSettings): Promise<SiteSettings> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient()
      .from("site_settings")
      .upsert(
        {
          id: 1,
          site_title: next.siteTitle,
          tagline: next.tagline,
          announcement: next.announcement,
          free_shipping_threshold: next.freeShippingThreshold,
          express_shipping_cost: next.expressShippingCost,
          courier_shipping_cost: next.courierShippingCost,
          newsletter_enabled: next.newsletterEnabled,
          contact_email: next.contactEmail,
          contact_phone: next.contactPhone,
          footer_copyright: next.footerCopyright,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      )
      .select()
      .single();
    if (error) throw error;
    return mapSettingsRow(data);
  } catch (err) {
    wrapError("updateSettings", err);
  }
}

// ==================== ARTICLES ====================

export async function listArticles(publishedOnly = false): Promise<Article[]> {
  try {
    await ensureSeeded();
    let query = getClient().from("articles").select("*");
    if (publishedOnly) query = query.eq("status", "published").order("featured", { ascending: false });
    const { data, error } = await query.order("updated_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapArticleRow);
  } catch (err) {
    wrapError("listArticles", err);
  }
}

export async function getArticleById(id: string): Promise<Article | null> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient().from("articles").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return data ? mapArticleRow(data) : null;
  } catch (err) {
    wrapError("getArticleById", err);
  }
}

export async function createArticleRecord(article: Article): Promise<Article> {
  try {
    await ensureSeeded();
    const row: Record<string, unknown> = {
      id: article.id,
      title: article.title,
      subtitle: article.subtitle,
      category: article.category,
      author: article.author,
      date: article.date,
      read_time: article.readTime,
      image: article.image ?? null,
      image_caption: article.imageCaption ?? null,
      pdf_url: article.pdfUrl ?? null,
      accent_tone: article.accentTone ?? "teal",
      featured: Boolean(article.featured),
      status: article.status ?? "published",
      summary: article.summary,
      key_takeaways: article.keyTakeaways,
      content: article.content,
      updated_at: new Date().toISOString(),
    };
    let { data, error } = await getClient().from("articles").insert(row).select().single();
    if (error && isMissingColumnError(error, "pdf_url")) {
      const { pdf_url: _ignored, ...rowWithoutPdf } = row;
      void _ignored;
      const retry = await getClient().from("articles").insert(rowWithoutPdf).select().single();
      data = retry.data;
      error = retry.error;
    }
    if (error) throw error;
    return mapArticleRow(data);
  } catch (err) {
    wrapError("createArticle", err);
  }
}

export async function updateArticleRecord(id: string, article: Partial<Article>): Promise<Article | null> {
  try {
    await ensureSeeded();
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (article.title !== undefined) patch.title = article.title;
    if (article.subtitle !== undefined) patch.subtitle = article.subtitle;
    if (article.category !== undefined) patch.category = article.category;
    if (article.author !== undefined) patch.author = article.author;
    if (article.date !== undefined) patch.date = article.date;
    if (article.readTime !== undefined) patch.read_time = article.readTime;
    if (article.image !== undefined) patch.image = article.image || null;
    if (article.imageCaption !== undefined) patch.image_caption = article.imageCaption || null;
    if (article.pdfUrl !== undefined) patch.pdf_url = article.pdfUrl || null;
    if (article.accentTone !== undefined) patch.accent_tone = article.accentTone;
    if (article.featured !== undefined) patch.featured = article.featured;
    if (article.status !== undefined) patch.status = article.status;
    if (article.summary !== undefined) patch.summary = article.summary;
    if (article.keyTakeaways !== undefined) patch.key_takeaways = article.keyTakeaways;
    if (article.content !== undefined) patch.content = article.content;

    let { data, error } = await getClient().from("articles").update(patch).eq("id", id).select().maybeSingle();
    if (error && isMissingColumnError(error, "pdf_url")) {
      const { pdf_url: _ignored, ...patchWithoutPdf } = patch;
      void _ignored;
      const retry = await getClient().from("articles").update(patchWithoutPdf).eq("id", id).select().maybeSingle();
      data = retry.data;
      error = retry.error;
    }
    if (error) throw error;
    return data ? mapArticleRow(data) : null;
  } catch (err) {
    wrapError("updateArticle", err);
  }
}

export async function deleteArticleRecord(id: string): Promise<Article | null> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient().from("articles").delete().eq("id", id).select().maybeSingle();
    if (error) throw error;
    return data ? mapArticleRow(data) : null;
  } catch (err) {
    wrapError("deleteArticle", err);
  }
}

// ==================== PRODUCTS ====================

export async function listProducts(activeOnly = false): Promise<Product[]> {
  try {
    await ensureSeeded();
    let query = getClient().from("products").select("*");
    if (activeOnly) query = query.eq("active", true).order("featured", { ascending: false });
    const { data, error } = await query.order("updated_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapProductRow);
  } catch (err) {
    wrapError("listProducts", err);
  }
}

export async function getProductById(id: string): Promise<Product | null> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient().from("products").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return data ? mapProductRow(data) : null;
  } catch (err) {
    wrapError("getProductById", err);
  }
}

export async function createProductRecord(product: Product): Promise<Product> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient()
      .from("products")
      .insert({
        id: product.id,
        title: product.title,
        author_or_maker: product.authorOrMaker,
        category: product.category,
        category_label: product.categoryLabel,
        price: product.price,
        old_price: product.oldPrice ?? null,
        stock: product.stock,
        stock_label: product.stockLabel,
        image: product.image ?? null,
        cover_variant: product.coverVariant ?? "slate",
        cover_edition: product.coverEdition ?? null,
        cover_subtitle: product.coverSubtitle ?? null,
        synopsis: product.synopsis,
        specs: product.specs,
        featured: Boolean(product.featured),
        active: product.active ?? true,
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();
    if (error) throw error;
    return mapProductRow(data);
  } catch (err) {
    wrapError("createProduct", err);
  }
}

export async function updateProductRecord(id: string, product: Partial<Product>): Promise<Product | null> {
  try {
    await ensureSeeded();
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (product.title !== undefined) patch.title = product.title;
    if (product.authorOrMaker !== undefined) patch.author_or_maker = product.authorOrMaker;
    if (product.category !== undefined) patch.category = product.category;
    if (product.categoryLabel !== undefined) patch.category_label = product.categoryLabel;
    if (product.price !== undefined) patch.price = product.price;
    if (product.oldPrice !== undefined) patch.old_price = product.oldPrice ?? null;
    if (product.stock !== undefined) patch.stock = product.stock;
    if (product.stockLabel !== undefined) patch.stock_label = product.stockLabel;
    if (product.image !== undefined) patch.image = product.image || null;
    if (product.coverVariant !== undefined) patch.cover_variant = product.coverVariant;
    if (product.coverEdition !== undefined) patch.cover_edition = product.coverEdition || null;
    if (product.coverSubtitle !== undefined) patch.cover_subtitle = product.coverSubtitle || null;
    if (product.synopsis !== undefined) patch.synopsis = product.synopsis;
    if (product.specs !== undefined) patch.specs = product.specs;
    if (product.featured !== undefined) patch.featured = product.featured;
    if (product.active !== undefined) patch.active = product.active;

    const { data, error } = await getClient().from("products").update(patch).eq("id", id).select().maybeSingle();
    if (error) throw error;
    return data ? mapProductRow(data) : null;
  } catch (err) {
    wrapError("updateProduct", err);
  }
}

export async function deleteProductRecord(id: string): Promise<Product | null> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient().from("products").delete().eq("id", id).select().maybeSingle();
    if (error) throw error;
    return data ? mapProductRow(data) : null;
  } catch (err) {
    wrapError("deleteProduct", err);
  }
}

// ==================== DISCOUNTS ====================

export async function listDiscounts(): Promise<DiscountCode[]> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient().from("discount_codes").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapDiscountRow);
  } catch (err) {
    wrapError("listDiscounts", err);
  }
}

export async function getDiscountByCode(code: string): Promise<DiscountCode | null> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient().from("discount_codes").select("*").eq("code", code).maybeSingle();
    if (error) throw error;
    return data ? mapDiscountRow(data) : null;
  } catch (err) {
    wrapError("getDiscountByCode", err);
  }
}

export async function createDiscountRecord(d: {
  code: string;
  rate: number;
  active: boolean;
  description: string;
}): Promise<DiscountCode> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient()
      .from("discount_codes")
      .insert({
        code: d.code,
        rate: d.rate,
        active: d.active,
        description: d.description,
        used_count: 0,
      })
      .select()
      .single();
    if (error) throw error;
    return mapDiscountRow(data);
  } catch (err) {
    wrapError("createDiscount", err);
  }
}

export async function updateDiscountRecord(
  code: string,
  patch: Partial<{ active: boolean; rate: number; description: string }>
): Promise<DiscountCode | null> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient().from("discount_codes").update(patch).eq("code", code).select().maybeSingle();
    if (error) throw error;
    return data ? mapDiscountRow(data) : null;
  } catch (err) {
    wrapError("updateDiscount", err);
  }
}

export async function incrementDiscountUsage(code: string): Promise<void> {
  try {
    const existing = await getDiscountByCode(code);
    if (!existing) return;
    const { error } = await getClient()
      .from("discount_codes")
      .update({ used_count: existing.usedCount + 1 })
      .eq("code", code);
    if (error) throw error;
  } catch (err) {
    wrapError("incrementDiscountUsage", err);
  }
}

export async function deleteDiscountRecord(code: string): Promise<DiscountCode | null> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient().from("discount_codes").delete().eq("code", code).select().maybeSingle();
    if (error) throw error;
    return data ? mapDiscountRow(data) : null;
  } catch (err) {
    wrapError("deleteDiscount", err);
  }
}

// ==================== ORDERS ====================

export async function listOrders(): Promise<OrderRecord[]> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient().from("orders").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapOrderRow);
  } catch (err) {
    wrapError("listOrders", err);
  }
}

export async function getOrderById(orderId: string): Promise<OrderRecord | null> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient().from("orders").select("*").eq("order_id", orderId).maybeSingle();
    if (error) throw error;
    return data ? mapOrderRow(data) : null;
  } catch (err) {
    wrapError("getOrderById", err);
  }
}

export async function createOrderRecord(order: OrderRecord): Promise<OrderRecord> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient()
      .from("orders")
      .insert({
        order_id: order.orderId,
        ref_id: order.refId,
        gateway: order.gateway,
        subtotal: order.subtotal,
        discount_code: order.discountCode,
        discount_amount: order.discountAmount,
        shipping_cost: order.shippingCost,
        shipping_method: order.shippingMethod,
        total_amount: order.totalAmount,
        items: order.items,
        customer: order.customer,
        paid_at: order.paidAt,
        status: order.status,
      })
      .select()
      .single();
    if (error) throw error;
    return mapOrderRow(data);
  } catch (err) {
    wrapError("createOrder", err);
  }
}

export async function updateOrderRecord(
  orderId: string,
  patch: Partial<{ status: OrderStatus; refId: string; paidAt: string }>
): Promise<OrderRecord | null> {
  try {
    await ensureSeeded();
    const updateData: Record<string, unknown> = {};
    if (patch.status !== undefined) updateData.status = patch.status;
    if (patch.refId !== undefined) updateData.ref_id = patch.refId;
    if (patch.paidAt !== undefined) updateData.paid_at = patch.paidAt;
    const { data, error } = await getClient().from("orders").update(updateData).eq("order_id", orderId).select().maybeSingle();
    if (error) throw error;
    return data ? mapOrderRow(data) : null;
  } catch (err) {
    wrapError("updateOrder", err);
  }
}

export async function deleteOrderRecord(orderId: string): Promise<OrderRecord | null> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient().from("orders").delete().eq("order_id", orderId).select().maybeSingle();
    if (error) throw error;
    return data ? mapOrderRow(data) : null;
  } catch (err) {
    wrapError("deleteOrder", err);
  }
}

// ==================== NEWSLETTER ====================

export async function listSubscribers(): Promise<NewsletterSubscriber[]> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient()
      .from("newsletter_subscribers")
      .select("*")
      .order("subscribed_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapSubscriberRow);
  } catch (err) {
    wrapError("listSubscribers", err);
  }
}

export async function addSubscriber(email: string): Promise<boolean> {
  try {
    await ensureSeeded();
    const { data: existing, error: qErr } = await getClient()
      .from("newsletter_subscribers")
      .select("email")
      .eq("email", email)
      .maybeSingle();
    if (qErr) throw qErr;
    if (existing) return false;
    const { error } = await getClient().from("newsletter_subscribers").insert({ email });
    if (error) throw error;
    return true;
  } catch (err) {
    wrapError("addSubscriber", err);
  }
}

export async function deleteSubscriber(email: string): Promise<boolean> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient()
      .from("newsletter_subscribers")
      .delete()
      .eq("email", email)
      .select();
    if (error) throw error;
    return Boolean(data && data.length > 0);
  } catch (err) {
    wrapError("deleteSubscriber", err);
  }
}

// ==================== USERS & RBAC ====================

export async function listUsersRaw(): Promise<UserRow[]> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient().from("users").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapUserRow);
  } catch (err) {
    wrapError("listUsers", err);
  }
}

export async function getUserByIdRaw(id: number): Promise<UserRow | null> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient().from("users").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return data ? mapUserRow(data) : null;
  } catch (err) {
    wrapError("getUserById", err);
  }
}

export async function getUserByEmailRaw(email: string): Promise<UserRow | null> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient().from("users").select("*").eq("email", email).maybeSingle();
    if (error) throw error;
    return data ? mapUserRow(data) : null;
  } catch (err) {
    wrapError("getUserByEmail", err);
  }
}

export async function getUserByUidRaw(uid: string): Promise<UserRow | null> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient().from("users").select("*").eq("uid", uid).maybeSingle();
    if (error) throw error;
    return data ? mapUserRow(data) : null;
  } catch (err) {
    wrapError("getUserByUid", err);
  }
}

export async function countUsers(): Promise<number> {
  try {
    await ensureSeeded();
    const { count, error } = await getClient().from("users").select("*", { count: "exact", head: true });
    if (error) throw error;
    return count ?? 0;
  } catch (err) {
    wrapError("countUsers", err);
  }
}

export async function createUserRaw(input: {
  uid?: string | null;
  name: string;
  email: string;
  role: AdminRole;
  active?: boolean;
  passwordSalt?: string;
  passwordHash?: string;
  lastLoginAt?: Date | null;
}): Promise<UserRow> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient()
      .from("users")
      .insert({
        uid: input.uid ?? null,
        name: input.name,
        email: input.email,
        role: input.role,
        active: input.active ?? true,
        password_salt: input.passwordSalt ?? "",
        password_hash: input.passwordHash ?? "",
        last_login_at: input.lastLoginAt ? input.lastLoginAt.toISOString() : null,
      })
      .select()
      .single();
    if (error) throw error;
    return mapUserRow(data);
  } catch (err) {
    wrapError("createUser", err);
  }
}

export async function upsertFirebaseUser(
  uid: string,
  email: string,
  name: string
): Promise<{ user: UserRow | null; created: boolean }> {
  try {
    await ensureSeeded();
    const byUid = await getUserByUidRaw(uid);
    if (byUid) {
      const { data, error } = await getClient()
        .from("users")
        .update({ email, name: byUid.name || name, last_login_at: new Date().toISOString() })
        .eq("id", byUid.id)
        .select()
        .single();
      if (error) throw error;
      return { user: mapUserRow(data), created: false };
    }

    const byEmail = await getUserByEmailRaw(email);
    if (byEmail) {
      const { data, error } = await getClient()
        .from("users")
        .update({ uid, last_login_at: new Date().toISOString() })
        .eq("id", byEmail.id)
        .select()
        .single();
      if (error) throw error;
      return { user: mapUserRow(data), created: false };
    }

    const total = await countUsers();
    if (total === 0) {
      const { data, error } = await getClient()
        .from("users")
        .insert({
          uid,
          email,
          name: name || email.split("@")[0],
          role: "super_admin",
          active: true,
          last_login_at: new Date().toISOString(),
        })
        .select()
        .single();
      if (error) throw error;
      return { user: mapUserRow(data), created: true };
    }

    return { user: null, created: false };
  } catch (err) {
    wrapError("upsertFirebaseUser", err);
  }
}

export async function updateUserRaw(
  id: number,
  patch: Partial<{
    uid: string | null;
    name: string;
    role: AdminRole;
    active: boolean;
    passwordSalt: string;
    passwordHash: string;
    lastLoginAt: Date;
  }>
): Promise<UserRow | null> {
  try {
    await ensureSeeded();
    const updateData: Record<string, unknown> = {};
    if (patch.uid !== undefined) updateData.uid = patch.uid;
    if (patch.name !== undefined) updateData.name = patch.name;
    if (patch.role !== undefined) updateData.role = patch.role;
    if (patch.active !== undefined) updateData.active = patch.active;
    if (patch.passwordSalt !== undefined) updateData.password_salt = patch.passwordSalt;
    if (patch.passwordHash !== undefined) updateData.password_hash = patch.passwordHash;
    if (patch.lastLoginAt !== undefined) updateData.last_login_at = patch.lastLoginAt.toISOString();

    const { data, error } = await getClient().from("users").update(updateData).eq("id", id).select().maybeSingle();
    if (error) throw error;
    return data ? mapUserRow(data) : null;
  } catch (err) {
    wrapError("updateUser", err);
  }
}

export async function deleteUserRaw(id: number): Promise<UserRow | null> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient().from("users").delete().eq("id", id).select().maybeSingle();
    if (error) throw error;
    return data ? mapUserRow(data) : null;
  } catch (err) {
    wrapError("deleteUser", err);
  }
}

// ==================== AUDIT LOGS ====================

export async function recordAuditEntry(input: {
  actorName: string;
  actorEmail: string;
  actorRole: AdminRole;
  action: string;
  target: string;
  details: string;
}): Promise<void> {
  try {
    await ensureSeeded();
    await getClient().from("audit_logs").insert({
      id: `aud-${crypto.randomBytes(5).toString("hex")}`,
      actor_name: input.actorName,
      actor_email: input.actorEmail,
      actor_role: input.actorRole,
      action: input.action,
      target: input.target,
      details: input.details,
    });
  } catch (err) {
    console.error("Failed to record audit log in Supabase:", err);
  }
}

export async function listAuditEntries(limit = 250): Promise<AuditEntry[]> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient()
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []).map(mapAuditRow);
  } catch (err) {
    wrapError("listAuditEntries", err);
  }
}

// ==================== COMMENTS ====================

function mapCommentRow(row: Record<string, unknown>, includeEmail = false): ArticleComment {
  const statusRaw = String(row.status ?? "pending");
  return {
    id: String(row.id),
    articleId: String(row.article_id),
    authorName: String(row.author_name ?? ""),
    ...(includeEmail ? { authorEmail: String(row.author_email ?? "") } : {}),
    body: String(row.body ?? ""),
    status: (statusRaw === "approved" || statusRaw === "rejected" ? statusRaw : "pending") as CommentStatus,
    createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
  };
}

export async function listApprovedCommentsByArticle(articleId: string): Promise<ArticleComment[]> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient()
      .from("comments")
      .select("*")
      .eq("article_id", articleId)
      .eq("status", "approved")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r) => mapCommentRow(r, false));
  } catch (err) {
    wrapError("listApprovedCommentsByArticle", err);
  }
}

export async function listAllComments(): Promise<ArticleComment[]> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient()
      .from("comments")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r) => mapCommentRow(r, true));
  } catch (err) {
    wrapError("listAllComments", err);
  }
}

export async function createCommentRecord(input: {
  articleId: string;
  authorName: string;
  authorEmail: string;
  body: string;
}): Promise<ArticleComment> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient()
      .from("comments")
      .insert({
        id: `cmt-${crypto.randomBytes(5).toString("hex")}`,
        article_id: input.articleId,
        author_name: input.authorName,
        author_email: input.authorEmail,
        body: input.body,
        status: "pending",
      })
      .select()
      .single();
    if (error) throw error;
    return mapCommentRow(data, false);
  } catch (err) {
    wrapError("createComment", err);
  }
}

export async function updateCommentStatus(id: string, status: CommentStatus): Promise<ArticleComment | null> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient()
      .from("comments")
      .update({ status })
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) throw error;
    return data ? mapCommentRow(data, true) : null;
  } catch (err) {
    wrapError("updateCommentStatus", err);
  }
}

export async function deleteCommentRecord(id: string): Promise<ArticleComment | null> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient()
      .from("comments")
      .delete()
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) throw error;
    return data ? mapCommentRow(data, true) : null;
  } catch (err) {
    wrapError("deleteComment", err);
  }
}

// ==================== AD BANNERS ====================

function mapBannerRow(row: Record<string, unknown>): AdBanner {
  return {
    id: String(row.id ?? `banner-${row.slot}`),
    slot: row.slot === "mid-feed" ? "mid-feed" : "top-editorial",
    label: String(row.label ?? ""),
    title: String(row.title ?? ""),
    subtitle: String(row.subtitle ?? ""),
    ctaLabel: String(row.cta_label ?? "مشاهده"),
    linkUrl: String(row.link_url ?? "/contact"),
    image: row.image ? String(row.image) : undefined,
    active: row.active !== false,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export async function listAdBanners(): Promise<AdBanner[]> {
  try {
    const { data, error } = await getClient().from("ad_banners").select("*");
    if (error) throw error;
    const mapped = (data ?? []).map(mapBannerRow);
    if (mapped.length === 0) return DEFAULT_AD_BANNERS;
    return DEFAULT_AD_BANNERS.map(
      (def) => mapped.find((m) => m.slot === def.slot) ?? def
    );
  } catch (err) {
    console.warn("Supabase ad_banners fallback to defaults:", err);
    return DEFAULT_AD_BANNERS;
  }
}

export async function upsertAdBanner(banner: AdBanner): Promise<AdBanner> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient()
      .from("ad_banners")
      .upsert(
        {
          id: banner.id || `banner-${banner.slot}`,
          slot: banner.slot,
          label: banner.label,
          title: banner.title,
          subtitle: banner.subtitle,
          cta_label: banner.ctaLabel,
          link_url: banner.linkUrl,
          image: banner.image ?? null,
          active: banner.active,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "slot" }
      )
      .select()
      .single();
    if (error) throw error;
    return mapBannerRow(data);
  } catch (err) {
    wrapError("upsertAdBanner", err);
  }
}

// ==================== CONTACT MESSAGES ====================

function mapContactRow(row: Record<string, unknown>): ContactMessage {
  const statusRaw = String(row.status ?? "unread");
  const status: ContactMessageStatus =
    statusRaw === "read" || statusRaw === "replied" ? statusRaw : "unread";
  return {
    id: String(row.id),
    fullName: String(row.full_name ?? ""),
    email: String(row.email ?? ""),
    phone: row.phone ? String(row.phone) : undefined,
    subject: String(row.subject ?? ""),
    message: String(row.message ?? ""),
    status,
    createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
  };
}

export async function listContactMessages(): Promise<ContactMessage[]> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient()
      .from("contact_messages")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapContactRow);
  } catch (err) {
    wrapError("listContactMessages", err);
  }
}

export async function createContactMessageRecord(input: {
  fullName: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}): Promise<ContactMessage> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient()
      .from("contact_messages")
      .insert({
        id: `msg-${crypto.randomBytes(5).toString("hex")}`,
        full_name: input.fullName,
        email: input.email,
        phone: input.phone,
        subject: input.subject,
        message: input.message,
        status: "unread",
      })
      .select()
      .single();
    if (error) throw error;
    return mapContactRow(data);
  } catch (err) {
    wrapError("createContactMessage", err);
  }
}

export async function updateContactMessageStatus(
  id: string,
  status: ContactMessageStatus
): Promise<ContactMessage | null> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient()
      .from("contact_messages")
      .update({ status })
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) throw error;
    return data ? mapContactRow(data) : null;
  } catch (err) {
    wrapError("updateContactMessageStatus", err);
  }
}

export async function deleteContactMessageRecord(id: string): Promise<ContactMessage | null> {
  try {
    await ensureSeeded();
    const { data, error } = await getClient()
      .from("contact_messages")
      .delete()
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) throw error;
    return data ? mapContactRow(data) : null;
  } catch (err) {
    wrapError("deleteContactMessage", err);
  }
}

// ==================== SUPABASE STORAGE ====================

const STORAGE_BUCKET = "viragostar-media";

export async function uploadMediaToSupabase(input: {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  folder: "images" | "pdfs";
}): Promise<{ url: string; path: string }> {
  try {
    const sb = getClient();
    const { data: buckets } = await sb.storage.listBuckets();
    if (!buckets?.some((b) => b.id === STORAGE_BUCKET || b.name === STORAGE_BUCKET)) {
      await sb.storage.createBucket(STORAGE_BUCKET, {
        public: true,
        fileSizeLimit: 15 * 1024 * 1024,
      });
    }

    const safeExt = input.filename
      .toLowerCase()
      .replace(/[^a-z0-9.]/g, "")
      .split(".")
      .pop()
      ?.slice(0, 8);
    const defaultExt = input.folder === "pdfs" ? "pdf" : "png";
    const ext = safeExt && safeExt.length >= 2 ? safeExt : defaultExt;
    const objectPath = `${input.folder}/${Date.now()}-${crypto.randomBytes(5).toString("hex")}.${ext}`;

    const { error: uploadError } = await sb.storage
      .from(STORAGE_BUCKET)
      .upload(objectPath, input.buffer, {
        contentType: input.mimeType,
        upsert: false,
      });
    if (uploadError) throw uploadError;

    const { data: pubData } = sb.storage.from(STORAGE_BUCKET).getPublicUrl(objectPath);
    return { url: pubData.publicUrl, path: objectPath };
  } catch (err) {
    wrapError("uploadMedia", err);
  }
}
