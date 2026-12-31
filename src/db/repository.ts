import crypto from "crypto";
import { desc, eq, and, sql } from "drizzle-orm";
import { db } from "./index.ts";
import {
  adBanners,
  articles,
  auditLogs,
  comments,
  contactMessages,
  discountCodes,
  newsletterSubscribers,
  orders,
  products,
  siteSettings,
  users,
} from "./schema.ts";
import { INITIAL_ARTICLES } from "../data/articles.ts";
import { PRODUCTS as INITIAL_PRODUCTS } from "../data/products.ts";
import { DEFAULT_AD_BANNERS } from "../data/defaultBanners.ts";
import type {
  AdBanner,
  AdminRole,
  AdminUserPublic,
  Article,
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

export const DEFAULT_SETTINGS: SiteSettings = {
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

let seedPromise: Promise<void> | null = null;

function wrapDbError(context: string, error: unknown): never {
  console.error(`Database error (${context}):`, error);
  throw new Error("خطا در ارتباط با پایگاه داده. لطفاً کمی بعد دوباره تلاش کنید.", { cause: error });
}

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const existingSettings = await db
          .select({ id: siteSettings.id })
          .from(siteSettings)
          .where(eq(siteSettings.id, 1))
          .limit(1);

        if (existingSettings.length === 0) {
          await db
            .insert(siteSettings)
            .values({
              id: 1,
              ...DEFAULT_SETTINGS,
            })
            .onConflictDoNothing();
        }

        const existingArticle = await db.select({ id: articles.id }).from(articles).limit(1);
        if (existingArticle.length === 0) {
          await db
            .insert(articles)
            .values(
              INITIAL_ARTICLES.map((a) => ({
                id: a.id,
                title: a.title,
                subtitle: a.subtitle,
                category: a.category,
                author: a.author,
                date: a.date,
                readTime: a.readTime,
                image: a.image ?? null,
                imageCaption: a.imageCaption ?? null,
                accentTone: a.accentTone ?? "teal",
                featured: Boolean(a.featured),
                status: a.status ?? "published",
                summary: a.summary,
                keyTakeaways: a.keyTakeaways,
                content: a.content,
              }))
            )
            .onConflictDoNothing();
        }

        const existingProduct = await db.select({ id: products.id }).from(products).limit(1);
        if (existingProduct.length === 0) {
          await db
            .insert(products)
            .values(
              INITIAL_PRODUCTS.map((p) => ({
                id: p.id,
                title: p.title,
                authorOrMaker: p.authorOrMaker,
                category: p.category,
                categoryLabel: p.categoryLabel,
                price: p.price,
                oldPrice: p.oldPrice ?? null,
                stock: p.stock,
                stockLabel: p.stockLabel,
                image: p.image ?? null,
                coverVariant: p.coverVariant ?? "slate",
                coverEdition: p.coverEdition ?? null,
                coverSubtitle: p.coverSubtitle ?? null,
                synopsis: p.synopsis,
                specs: p.specs,
                featured: Boolean(p.featured),
                active: p.active ?? true,
              }))
            )
            .onConflictDoNothing();
        }

        const existingDiscount = await db.select({ code: discountCodes.code }).from(discountCodes).limit(1);
        if (existingDiscount.length === 0) {
          await db
            .insert(discountCodes)
            .values([
              {
                code: "VIRA10",
                rate: 0.1,
                active: true,
                description: "تخفیف ۱۰ درصدی خوانندگان ویراگستر",
                usedCount: 0,
              },
              {
                code: "KETAB15",
                rate: 0.15,
                active: true,
                description: "تخفیف ۱۵ درصدی خرید کتاب",
                usedCount: 0,
              },
            ])
            .onConflictDoNothing();
        }

        try {
          const existingBanner = await db.select({ id: adBanners.id }).from(adBanners).limit(1);
          if (existingBanner.length === 0) {
            await db
              .insert(adBanners)
              .values(
                DEFAULT_AD_BANNERS.map((b) => ({
                  id: b.id,
                  slot: b.slot,
                  label: b.label,
                  title: b.title,
                  subtitle: b.subtitle,
                  ctaLabel: b.ctaLabel,
                  linkUrl: b.linkUrl,
                  image: b.image ?? null,
                  active: b.active,
                }))
              )
              .onConflictDoNothing();
          }
        } catch {
          // ad_banners may not exist yet in fallback PostgreSQL DB; listAdBanners serves defaults.
        }
      } catch (err) {
        seedPromise = null;
        wrapDbError("seed", err);
      }
    })();
  }
  await seedPromise;
}

// ==================== MAPPERS ====================

function mapArticle(row: typeof articles.$inferSelect): Article {
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle,
    category: row.category as CategoryId,
    author: row.author,
    date: row.date,
    readTime: row.readTime,
    image: row.image ?? undefined,
    imageCaption: row.imageCaption ?? undefined,
    pdfUrl: row.pdfUrl ?? undefined,
    accentTone: row.accentTone ?? "teal",
    featured: row.featured,
    status: row.status === "draft" ? "draft" : "published",
    summary: row.summary,
    keyTakeaways: Array.isArray(row.keyTakeaways) ? row.keyTakeaways : [],
    content: Array.isArray(row.content) ? row.content : [],
    updatedAt: row.updatedAt ? row.updatedAt.toISOString() : undefined,
  };
}

function mapProduct(row: typeof products.$inferSelect): Product {
  return {
    id: row.id,
    title: row.title,
    authorOrMaker: row.authorOrMaker,
    category: row.category as Exclude<ProductCategoryId, "all">,
    categoryLabel: row.categoryLabel,
    price: row.price,
    oldPrice: row.oldPrice ?? undefined,
    stock: row.stock,
    stockLabel: row.stockLabel,
    image: row.image ?? undefined,
    coverVariant: (row.coverVariant ?? "slate") as Product["coverVariant"],
    coverEdition: row.coverEdition ?? undefined,
    coverSubtitle: row.coverSubtitle ?? undefined,
    synopsis: row.synopsis,
    specs: Array.isArray(row.specs) ? row.specs : [],
    featured: row.featured,
    active: row.active,
  };
}

function mapOrder(row: typeof orders.$inferSelect): OrderRecord {
  return {
    orderId: row.orderId,
    refId: row.refId,
    gateway: row.gateway as OrderRecord["gateway"],
    subtotal: row.subtotal,
    discountCode: row.discountCode,
    discountAmount: row.discountAmount,
    shippingCost: row.shippingCost,
    shippingMethod: row.shippingMethod as OrderRecord["shippingMethod"],
    totalAmount: row.totalAmount,
    items: Array.isArray(row.items) ? row.items : [],
    customer: row.customer,
    paidAt: row.paidAt,
    createdAt: row.createdAt ? row.createdAt.toISOString() : undefined,
    status: row.status as OrderStatus,
  };
}

function mapDiscount(row: typeof discountCodes.$inferSelect): DiscountCode {
  return {
    code: row.code,
    rate: Number(row.rate),
    active: row.active,
    description: row.description,
    usedCount: row.usedCount,
    createdAt: row.createdAt ? row.createdAt.toISOString() : new Date().toISOString(),
  };
}

function mapSubscriber(row: typeof newsletterSubscribers.$inferSelect): NewsletterSubscriber {
  return {
    email: row.email,
    subscribedAt: row.subscribedAt ? row.subscribedAt.toISOString() : new Date().toISOString(),
  };
}

function mapSettings(row: typeof siteSettings.$inferSelect): SiteSettings {
  return {
    siteTitle: row.siteTitle,
    tagline: row.tagline,
    announcement: row.announcement,
    freeShippingThreshold: row.freeShippingThreshold,
    expressShippingCost: row.expressShippingCost,
    courierShippingCost: row.courierShippingCost,
    newsletterEnabled: row.newsletterEnabled,
    contactEmail: row.contactEmail,
    contactPhone: row.contactPhone,
    footerCopyright: row.footerCopyright,
  };
}

export function mapUserPublic(row: typeof users.$inferSelect): AdminUserPublic {
  return {
    id: String(row.id),
    name: row.name,
    email: row.email,
    role: row.role as AdminRole,
    active: row.active,
    createdAt: row.createdAt ? row.createdAt.toISOString() : new Date().toISOString(),
    lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : undefined,
  };
}

function mapAudit(row: typeof auditLogs.$inferSelect): AuditEntry {
  return {
    id: row.id,
    actorName: row.actorName,
    actorEmail: row.actorEmail,
    actorRole: row.actorRole as AdminRole,
    action: row.action,
    target: row.target,
    details: row.details,
    createdAt: row.createdAt ? row.createdAt.toISOString() : new Date().toISOString(),
  };
}

// ==================== SETTINGS ====================

export async function getSettings(): Promise<SiteSettings> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(siteSettings).where(eq(siteSettings.id, 1)).limit(1);
    return rows.length ? mapSettings(rows[0]) : { ...DEFAULT_SETTINGS };
  } catch (err) {
    wrapDbError("getSettings", err);
  }
}

export async function updateSettings(next: SiteSettings): Promise<SiteSettings> {
  try {
    await ensureSeeded();
    const rows = await db
      .insert(siteSettings)
      .values({ id: 1, ...next, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: siteSettings.id,
        set: { ...next, updatedAt: new Date() },
      })
      .returning();
    return mapSettings(rows[0]);
  } catch (err) {
    wrapDbError("updateSettings", err);
  }
}

// ==================== ARTICLES ====================

export async function listArticles(publishedOnly = false): Promise<Article[]> {
  try {
    await ensureSeeded();
    const rows = publishedOnly
      ? await db
          .select()
          .from(articles)
          .where(eq(articles.status, "published"))
          .orderBy(desc(articles.featured), desc(articles.updatedAt))
      : await db.select().from(articles).orderBy(desc(articles.updatedAt));
    return rows.map(mapArticle);
  } catch (err) {
    wrapDbError("listArticles", err);
  }
}

export async function getArticleById(id: string): Promise<Article | null> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(articles).where(eq(articles.id, id)).limit(1);
    return rows.length ? mapArticle(rows[0]) : null;
  } catch (err) {
    wrapDbError("getArticleById", err);
  }
}

export async function createArticleRecord(article: Article): Promise<Article> {
  try {
    await ensureSeeded();
    const rows = await db
      .insert(articles)
      .values({
        id: article.id,
        title: article.title,
        subtitle: article.subtitle,
        category: article.category,
        author: article.author,
        date: article.date,
        readTime: article.readTime,
        image: article.image ?? null,
        imageCaption: article.imageCaption ?? null,
        pdfUrl: article.pdfUrl ?? null,
        accentTone: article.accentTone ?? "teal",
        featured: Boolean(article.featured),
        status: article.status ?? "published",
        summary: article.summary,
        keyTakeaways: article.keyTakeaways,
        content: article.content,
        updatedAt: new Date(),
      })
      .returning();
    return mapArticle(rows[0]);
  } catch (err) {
    wrapDbError("createArticle", err);
  }
}

export async function updateArticleRecord(id: string, article: Partial<Article>): Promise<Article | null> {
  try {
    await ensureSeeded();
    const rows = await db
      .update(articles)
      .set({
        ...(article.title !== undefined ? { title: article.title } : {}),
        ...(article.subtitle !== undefined ? { subtitle: article.subtitle } : {}),
        ...(article.category !== undefined ? { category: article.category } : {}),
        ...(article.author !== undefined ? { author: article.author } : {}),
        ...(article.date !== undefined ? { date: article.date } : {}),
        ...(article.readTime !== undefined ? { readTime: article.readTime } : {}),
        ...(article.image !== undefined ? { image: article.image || null } : {}),
        ...(article.imageCaption !== undefined ? { imageCaption: article.imageCaption || null } : {}),
        ...(article.pdfUrl !== undefined ? { pdfUrl: article.pdfUrl || null } : {}),
        ...(article.accentTone !== undefined ? { accentTone: article.accentTone } : {}),
        ...(article.featured !== undefined ? { featured: article.featured } : {}),
        ...(article.status !== undefined ? { status: article.status } : {}),
        ...(article.summary !== undefined ? { summary: article.summary } : {}),
        ...(article.keyTakeaways !== undefined ? { keyTakeaways: article.keyTakeaways } : {}),
        ...(article.content !== undefined ? { content: article.content } : {}),
        updatedAt: new Date(),
      })
      .where(eq(articles.id, id))
      .returning();
    return rows.length ? mapArticle(rows[0]) : null;
  } catch (err) {
    wrapDbError("updateArticle", err);
  }
}

export async function deleteArticleRecord(id: string): Promise<Article | null> {
  try {
    await ensureSeeded();
    const rows = await db.delete(articles).where(eq(articles.id, id)).returning();
    return rows.length ? mapArticle(rows[0]) : null;
  } catch (err) {
    wrapDbError("deleteArticle", err);
  }
}

// ==================== PRODUCTS ====================

export async function listProducts(activeOnly = false): Promise<Product[]> {
  try {
    await ensureSeeded();
    const rows = activeOnly
      ? await db.select().from(products).where(eq(products.active, true)).orderBy(desc(products.featured), desc(products.updatedAt))
      : await db.select().from(products).orderBy(desc(products.updatedAt));
    return rows.map(mapProduct);
  } catch (err) {
    wrapDbError("listProducts", err);
  }
}

export async function getProductById(id: string): Promise<Product | null> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(products).where(eq(products.id, id)).limit(1);
    return rows.length ? mapProduct(rows[0]) : null;
  } catch (err) {
    wrapDbError("getProductById", err);
  }
}

export async function createProductRecord(product: Product): Promise<Product> {
  try {
    await ensureSeeded();
    const rows = await db
      .insert(products)
      .values({
        id: product.id,
        title: product.title,
        authorOrMaker: product.authorOrMaker,
        category: product.category,
        categoryLabel: product.categoryLabel,
        price: product.price,
        oldPrice: product.oldPrice ?? null,
        stock: product.stock,
        stockLabel: product.stockLabel,
        image: product.image ?? null,
        coverVariant: product.coverVariant ?? "slate",
        coverEdition: product.coverEdition ?? null,
        coverSubtitle: product.coverSubtitle ?? null,
        synopsis: product.synopsis,
        specs: product.specs,
        featured: Boolean(product.featured),
        active: product.active ?? true,
        updatedAt: new Date(),
      })
      .returning();
    return mapProduct(rows[0]);
  } catch (err) {
    wrapDbError("createProduct", err);
  }
}

export async function updateProductRecord(id: string, product: Partial<Product>): Promise<Product | null> {
  try {
    await ensureSeeded();
    const rows = await db
      .update(products)
      .set({
        ...(product.title !== undefined ? { title: product.title } : {}),
        ...(product.authorOrMaker !== undefined ? { authorOrMaker: product.authorOrMaker } : {}),
        ...(product.category !== undefined ? { category: product.category } : {}),
        ...(product.categoryLabel !== undefined ? { categoryLabel: product.categoryLabel } : {}),
        ...(product.price !== undefined ? { price: product.price } : {}),
        ...(product.oldPrice !== undefined ? { oldPrice: product.oldPrice ?? null } : {}),
        ...(product.stock !== undefined ? { stock: product.stock } : {}),
        ...(product.stockLabel !== undefined ? { stockLabel: product.stockLabel } : {}),
        ...(product.image !== undefined ? { image: product.image || null } : {}),
        ...(product.coverVariant !== undefined ? { coverVariant: product.coverVariant } : {}),
        ...(product.coverEdition !== undefined ? { coverEdition: product.coverEdition || null } : {}),
        ...(product.coverSubtitle !== undefined ? { coverSubtitle: product.coverSubtitle || null } : {}),
        ...(product.synopsis !== undefined ? { synopsis: product.synopsis } : {}),
        ...(product.specs !== undefined ? { specs: product.specs } : {}),
        ...(product.featured !== undefined ? { featured: product.featured } : {}),
        ...(product.active !== undefined ? { active: product.active } : {}),
        updatedAt: new Date(),
      })
      .where(eq(products.id, id))
      .returning();
    return rows.length ? mapProduct(rows[0]) : null;
  } catch (err) {
    wrapDbError("updateProduct", err);
  }
}

export async function deleteProductRecord(id: string): Promise<Product | null> {
  try {
    await ensureSeeded();
    const rows = await db.delete(products).where(eq(products.id, id)).returning();
    return rows.length ? mapProduct(rows[0]) : null;
  } catch (err) {
    wrapDbError("deleteProduct", err);
  }
}

// ==================== DISCOUNTS ====================

export async function listDiscounts(): Promise<DiscountCode[]> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(discountCodes).orderBy(desc(discountCodes.createdAt));
    return rows.map(mapDiscount);
  } catch (err) {
    wrapDbError("listDiscounts", err);
  }
}

export async function getDiscountByCode(code: string): Promise<DiscountCode | null> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(discountCodes).where(eq(discountCodes.code, code)).limit(1);
    return rows.length ? mapDiscount(rows[0]) : null;
  } catch (err) {
    wrapDbError("getDiscountByCode", err);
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
    const rows = await db
      .insert(discountCodes)
      .values({
        code: d.code,
        rate: d.rate,
        active: d.active,
        description: d.description,
        usedCount: 0,
      })
      .returning();
    return mapDiscount(rows[0]);
  } catch (err) {
    wrapDbError("createDiscount", err);
  }
}

export async function updateDiscountRecord(
  code: string,
  patch: Partial<{ active: boolean; rate: number; description: string }>
): Promise<DiscountCode | null> {
  try {
    await ensureSeeded();
    const rows = await db
      .update(discountCodes)
      .set(patch)
      .where(eq(discountCodes.code, code))
      .returning();
    return rows.length ? mapDiscount(rows[0]) : null;
  } catch (err) {
    wrapDbError("updateDiscount", err);
  }
}

export async function incrementDiscountUsage(code: string): Promise<void> {
  try {
    await db
      .update(discountCodes)
      .set({ usedCount: sql`${discountCodes.usedCount} + 1` })
      .where(eq(discountCodes.code, code));
  } catch (err) {
    wrapDbError("incrementDiscountUsage", err);
  }
}

export async function deleteDiscountRecord(code: string): Promise<DiscountCode | null> {
  try {
    await ensureSeeded();
    const rows = await db.delete(discountCodes).where(eq(discountCodes.code, code)).returning();
    return rows.length ? mapDiscount(rows[0]) : null;
  } catch (err) {
    wrapDbError("deleteDiscount", err);
  }
}

// ==================== ORDERS ====================

export async function listOrders(): Promise<OrderRecord[]> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(orders).orderBy(desc(orders.createdAt));
    return rows.map(mapOrder);
  } catch (err) {
    wrapDbError("listOrders", err);
  }
}

export async function getOrderById(orderId: string): Promise<OrderRecord | null> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(orders).where(eq(orders.orderId, orderId)).limit(1);
    return rows.length ? mapOrder(rows[0]) : null;
  } catch (err) {
    wrapDbError("getOrderById", err);
  }
}

export async function createOrderRecord(order: OrderRecord): Promise<OrderRecord> {
  try {
    await ensureSeeded();
    const rows = await db
      .insert(orders)
      .values({
        orderId: order.orderId,
        refId: order.refId,
        gateway: order.gateway,
        subtotal: order.subtotal,
        discountCode: order.discountCode,
        discountAmount: order.discountAmount,
        shippingCost: order.shippingCost,
        shippingMethod: order.shippingMethod,
        totalAmount: order.totalAmount,
        items: order.items,
        customer: order.customer,
        paidAt: order.paidAt,
        status: order.status,
      })
      .returning();
    return mapOrder(rows[0]);
  } catch (err) {
    wrapDbError("createOrder", err);
  }
}

export async function updateOrderRecord(
  orderId: string,
  patch: Partial<{ status: OrderStatus; refId: string; paidAt: string }>
): Promise<OrderRecord | null> {
  try {
    await ensureSeeded();
    const rows = await db.update(orders).set(patch).where(eq(orders.orderId, orderId)).returning();
    return rows.length ? mapOrder(rows[0]) : null;
  } catch (err) {
    wrapDbError("updateOrder", err);
  }
}

export async function deleteOrderRecord(orderId: string): Promise<OrderRecord | null> {
  try {
    await ensureSeeded();
    const rows = await db.delete(orders).where(eq(orders.orderId, orderId)).returning();
    return rows.length ? mapOrder(rows[0]) : null;
  } catch (err) {
    wrapDbError("deleteOrder", err);
  }
}

// ==================== NEWSLETTER ====================

export async function listSubscribers(): Promise<NewsletterSubscriber[]> {
  try {
    await ensureSeeded();
    const rows = await db
      .select()
      .from(newsletterSubscribers)
      .orderBy(desc(newsletterSubscribers.subscribedAt));
    return rows.map(mapSubscriber);
  } catch (err) {
    wrapDbError("listSubscribers", err);
  }
}

export async function addSubscriber(email: string): Promise<boolean> {
  try {
    await ensureSeeded();
    const inserted = await db
      .insert(newsletterSubscribers)
      .values({ email })
      .onConflictDoNothing()
      .returning();
    return inserted.length > 0;
  } catch (err) {
    wrapDbError("addSubscriber", err);
  }
}

export async function deleteSubscriber(email: string): Promise<boolean> {
  try {
    await ensureSeeded();
    const rows = await db
      .delete(newsletterSubscribers)
      .where(eq(newsletterSubscribers.email, email))
      .returning();
    return rows.length > 0;
  } catch (err) {
    wrapDbError("deleteSubscriber", err);
  }
}

// ==================== USERS & RBAC ====================

export async function listUsersRaw() {
  try {
    await ensureSeeded();
    return await db.select().from(users).orderBy(desc(users.createdAt));
  } catch (err) {
    wrapDbError("listUsers", err);
  }
}

export async function getUserByIdRaw(id: number) {
  try {
    await ensureSeeded();
    const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return rows[0] ?? null;
  } catch (err) {
    wrapDbError("getUserById", err);
  }
}

export async function getUserByEmailRaw(email: string) {
  try {
    await ensureSeeded();
    const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return rows[0] ?? null;
  } catch (err) {
    wrapDbError("getUserByEmail", err);
  }
}

export async function getUserByUidRaw(uid: string) {
  try {
    await ensureSeeded();
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return rows[0] ?? null;
  } catch (err) {
    wrapDbError("getUserByUid", err);
  }
}

export async function countUsers(): Promise<number> {
  try {
    await ensureSeeded();
    const rows = await db.select({ count: sql<number>`count(*)::int` }).from(users);
    return rows[0]?.count ?? 0;
  } catch (err) {
    wrapDbError("countUsers", err);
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
}) {
  try {
    await ensureSeeded();
    const rows = await db
      .insert(users)
      .values({
        uid: input.uid ?? null,
        name: input.name,
        email: input.email,
        role: input.role,
        active: input.active ?? true,
        passwordSalt: input.passwordSalt ?? "",
        passwordHash: input.passwordHash ?? "",
        lastLoginAt: input.lastLoginAt ?? null,
      })
      .returning();
    return rows[0];
  } catch (err) {
    wrapDbError("createUser", err);
  }
}

export async function upsertFirebaseUser(uid: string, email: string, name: string) {
  try {
    await ensureSeeded();
    const byUid = await getUserByUidRaw(uid);
    if (byUid) {
      const updated = await db
        .update(users)
        .set({ email, name: byUid.name || name, lastLoginAt: new Date() })
        .where(eq(users.id, byUid.id))
        .returning();
      return { user: updated[0], created: false };
    }

    const byEmail = await getUserByEmailRaw(email);
    if (byEmail) {
      const updated = await db
        .update(users)
        .set({ uid, lastLoginAt: new Date() })
        .where(eq(users.id, byEmail.id))
        .returning();
      return { user: updated[0], created: false };
    }

    const total = await countUsers();
    if (total === 0) {
      const inserted = await db
        .insert(users)
        .values({
          uid,
          email,
          name: name || email.split("@")[0],
          role: "super_admin",
          active: true,
          lastLoginAt: new Date(),
        })
        .onConflictDoUpdate({
          target: users.email,
          set: { uid, lastLoginAt: new Date() },
        })
        .returning();
      return { user: inserted[0], created: true };
    }

    return { user: null, created: false };
  } catch (err) {
    wrapDbError("upsertFirebaseUser", err);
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
) {
  try {
    await ensureSeeded();
    const rows = await db.update(users).set(patch).where(eq(users.id, id)).returning();
    return rows[0] ?? null;
  } catch (err) {
    wrapDbError("updateUser", err);
  }
}

export async function deleteUserRaw(id: number) {
  try {
    await ensureSeeded();
    const rows = await db.delete(users).where(eq(users.id, id)).returning();
    return rows[0] ?? null;
  } catch (err) {
    wrapDbError("deleteUser", err);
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
    await db.insert(auditLogs).values({
      id: `aud-${crypto.randomBytes(5).toString("hex")}`,
      actorName: input.actorName,
      actorEmail: input.actorEmail,
      actorRole: input.actorRole,
      action: input.action,
      target: input.target,
      details: input.details,
    });
  } catch (err) {
    console.error("Failed to record audit log:", err);
  }
}

export async function listAuditEntries(limit = 250): Promise<AuditEntry[]> {
  try {
    await ensureSeeded();
    const rows = await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit);
    return rows.map(mapAudit);
  } catch (err) {
    wrapDbError("listAuditEntries", err);
  }
}

// ==================== COMMENTS ====================

function mapComment(row: typeof comments.$inferSelect, includeEmail = false): ArticleComment {
  return {
    id: row.id,
    articleId: row.articleId,
    authorName: row.authorName,
    ...(includeEmail ? { authorEmail: row.authorEmail } : {}),
    body: row.body,
    status: (row.status === "approved" || row.status === "rejected" ? row.status : "pending") as CommentStatus,
    createdAt: row.createdAt ? row.createdAt.toISOString() : new Date().toISOString(),
  };
}

export async function listApprovedCommentsByArticle(articleId: string): Promise<ArticleComment[]> {
  try {
    await ensureSeeded();
    const rows = await db
      .select()
      .from(comments)
      .where(and(eq(comments.articleId, articleId), eq(comments.status, "approved")))
      .orderBy(desc(comments.createdAt));
    return rows.map((r) => mapComment(r, false));
  } catch (err) {
    wrapDbError("listApprovedCommentsByArticle", err);
  }
}

export async function listAllComments(): Promise<ArticleComment[]> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(comments).orderBy(desc(comments.createdAt));
    return rows.map((r) => mapComment(r, true));
  } catch (err) {
    wrapDbError("listAllComments", err);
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
    const rows = await db
      .insert(comments)
      .values({
        id: `cmt-${crypto.randomBytes(5).toString("hex")}`,
        articleId: input.articleId,
        authorName: input.authorName,
        authorEmail: input.authorEmail,
        body: input.body,
        status: "pending",
      })
      .returning();
    return mapComment(rows[0], false);
  } catch (err) {
    wrapDbError("createComment", err);
  }
}

export async function updateCommentStatus(id: string, status: CommentStatus): Promise<ArticleComment | null> {
  try {
    await ensureSeeded();
    const rows = await db.update(comments).set({ status }).where(eq(comments.id, id)).returning();
    return rows.length ? mapComment(rows[0], true) : null;
  } catch (err) {
    wrapDbError("updateCommentStatus", err);
  }
}

export async function deleteCommentRecord(id: string): Promise<ArticleComment | null> {
  try {
    await ensureSeeded();
    const rows = await db.delete(comments).where(eq(comments.id, id)).returning();
    return rows.length ? mapComment(rows[0], true) : null;
  } catch (err) {
    wrapDbError("deleteComment", err);
  }
}

// ==================== AD BANNERS ====================

function mapBanner(row: typeof adBanners.$inferSelect): AdBanner {
  return {
    id: row.id,
    slot: row.slot === "mid-feed" ? "mid-feed" : "top-editorial",
    label: row.label,
    title: row.title,
    subtitle: row.subtitle,
    ctaLabel: row.ctaLabel,
    linkUrl: row.linkUrl,
    image: row.image ?? undefined,
    active: row.active,
    updatedAt: row.updatedAt ? row.updatedAt.toISOString() : undefined,
  };
}

export async function listAdBanners(): Promise<AdBanner[]> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(adBanners);
    if (rows.length === 0) return DEFAULT_AD_BANNERS;
    const mapped = rows.map(mapBanner);
    return DEFAULT_AD_BANNERS.map(
      (def) => mapped.find((m) => m.slot === def.slot) ?? def
    );
  } catch (err) {
    console.warn("listAdBanners fallback to defaults:", err);
    return DEFAULT_AD_BANNERS;
  }
}

export async function upsertAdBanner(banner: AdBanner): Promise<AdBanner> {
  try {
    await ensureSeeded();
    const rows = await db
      .insert(adBanners)
      .values({
        id: banner.id || `banner-${banner.slot}`,
        slot: banner.slot,
        label: banner.label,
        title: banner.title,
        subtitle: banner.subtitle,
        ctaLabel: banner.ctaLabel,
        linkUrl: banner.linkUrl,
        image: banner.image ?? null,
        active: banner.active,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: adBanners.slot,
        set: {
          label: banner.label,
          title: banner.title,
          subtitle: banner.subtitle,
          ctaLabel: banner.ctaLabel,
          linkUrl: banner.linkUrl,
          image: banner.image ?? null,
          active: banner.active,
          updatedAt: new Date(),
        },
      })
      .returning();
    return mapBanner(rows[0]);
  } catch (err) {
    wrapDbError("upsertAdBanner", err);
  }
}

// ==================== CONTACT MESSAGES ====================

function mapContactMessage(row: typeof contactMessages.$inferSelect): ContactMessage {
  const status: ContactMessageStatus =
    row.status === "read" || row.status === "replied" ? row.status : "unread";
  return {
    id: row.id,
    fullName: row.fullName,
    email: row.email,
    phone: row.phone || undefined,
    subject: row.subject,
    message: row.message,
    status,
    createdAt: row.createdAt ? row.createdAt.toISOString() : new Date().toISOString(),
  };
}

export async function listContactMessages(): Promise<ContactMessage[]> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt));
    return rows.map(mapContactMessage);
  } catch (err) {
    wrapDbError("listContactMessages", err);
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
    const rows = await db
      .insert(contactMessages)
      .values({
        id: `msg-${crypto.randomBytes(5).toString("hex")}`,
        fullName: input.fullName,
        email: input.email,
        phone: input.phone,
        subject: input.subject,
        message: input.message,
        status: "unread",
      })
      .returning();
    return mapContactMessage(rows[0]);
  } catch (err) {
    wrapDbError("createContactMessage", err);
  }
}

export async function updateContactMessageStatus(
  id: string,
  status: ContactMessageStatus
): Promise<ContactMessage | null> {
  try {
    await ensureSeeded();
    const rows = await db
      .update(contactMessages)
      .set({ status })
      .where(eq(contactMessages.id, id))
      .returning();
    return rows.length ? mapContactMessage(rows[0]) : null;
  } catch (err) {
    wrapDbError("updateContactMessageStatus", err);
  }
}

export async function deleteContactMessageRecord(id: string): Promise<ContactMessage | null> {
  try {
    await ensureSeeded();
    const rows = await db
      .delete(contactMessages)
      .where(eq(contactMessages.id, id))
      .returning();
    return rows.length ? mapContactMessage(rows[0]) : null;
  } catch (err) {
    wrapDbError("deleteContactMessage", err);
  }
}
