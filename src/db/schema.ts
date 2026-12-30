import {
  boolean,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import type { ArticleBlock } from "../types.ts";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").unique(), // Firebase Auth UID when linked via Google Sign-In
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  role: text("role").notNull().default("editor"), // super_admin | editor | store_manager
  active: boolean("active").notNull().default(true),
  passwordSalt: text("password_salt").notNull().default(""),
  passwordHash: text("password_hash").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  lastLoginAt: timestamp("last_login_at"),
});

export const articles = pgTable("articles", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull().default(""),
  category: text("category").notNull(),
  author: text("author").notNull().default(""),
  date: text("date").notNull().default(""),
  readTime: text("read_time").notNull().default("۵ دقیقه"),
  image: text("image"),
  imageCaption: text("image_caption"),
  pdfUrl: text("pdf_url"),
  accentTone: text("accent_tone").default("teal"),
  featured: boolean("featured").notNull().default(false),
  status: text("status").notNull().default("published"), // published | draft
  summary: text("summary").notNull().default(""),
  keyTakeaways: jsonb("key_takeaways").$type<string[]>().notNull().default([]),
  content: jsonb("content").$type<ArticleBlock[]>().notNull().default([]),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const products = pgTable("products", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  authorOrMaker: text("author_or_maker").notNull().default(""),
  category: text("category").notNull(),
  categoryLabel: text("category_label").notNull().default(""),
  price: integer("price").notNull().default(0),
  oldPrice: integer("old_price"),
  stock: integer("stock").notNull().default(0),
  stockLabel: text("stock_label").notNull().default("ناموجود"),
  image: text("image"),
  coverVariant: text("cover_variant").default("slate"),
  coverEdition: text("cover_edition"),
  coverSubtitle: text("cover_subtitle"),
  synopsis: text("synopsis").notNull().default(""),
  specs: jsonb("specs").$type<Array<{ label: string; value: string }>>().notNull().default([]),
  featured: boolean("featured").notNull().default(false),
  active: boolean("active").notNull().default(true),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const orders = pgTable("orders", {
  orderId: text("order_id").primaryKey(),
  refId: text("ref_id").notNull().default(""),
  gateway: text("gateway").notNull().default("zarinpal"),
  subtotal: integer("subtotal").notNull().default(0),
  discountCode: text("discount_code").notNull().default(""),
  discountAmount: integer("discount_amount").notNull().default(0),
  shippingCost: integer("shipping_cost").notNull().default(0),
  shippingMethod: text("shipping_method").notNull().default("express"),
  totalAmount: integer("total_amount").notNull().default(0),
  items: jsonb("items")
    .$type<
      Array<{
        id: string;
        title: string;
        unitPrice: number;
        quantity: number;
        lineTotal: number;
      }>
    >()
    .notNull()
    .default([]),
  customer: jsonb("customer")
    .$type<{
      fullName: string;
      phone: string;
      city: string;
      address: string;
      postalCode: string;
    }>()
    .notNull(),
  paidAt: text("paid_at").notNull().default(""),
  status: text("status").notNull().default("awaiting_payment"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const discountCodes = pgTable("discount_codes", {
  code: text("code").primaryKey(),
  rate: real("rate").notNull().default(0.1),
  active: boolean("active").notNull().default(true),
  description: text("description").notNull().default(""),
  usedCount: integer("used_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const newsletterSubscribers = pgTable("newsletter_subscribers", {
  email: text("email").primaryKey(),
  subscribedAt: timestamp("subscribed_at").notNull().defaultNow(),
});

export const siteSettings = pgTable("site_settings", {
  id: integer("id").primaryKey(),
  siteTitle: text("site_title").notNull(),
  tagline: text("tagline").notNull(),
  announcement: text("announcement").notNull().default(""),
  freeShippingThreshold: integer("free_shipping_threshold").notNull().default(1500000),
  expressShippingCost: integer("express_shipping_cost").notNull().default(65000),
  courierShippingCost: integer("courier_shipping_cost").notNull().default(95000),
  newsletterEnabled: boolean("newsletter_enabled").notNull().default(true),
  contactEmail: text("contact_email").notNull().default("info@viragostar.ir"),
  contactPhone: text("contact_phone").notNull().default("۰۲۱-۸۸۵۰۴۱۲۰"),
  footerCopyright: text("footer_copyright").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const auditLogs = pgTable("audit_logs", {
  id: text("id").primaryKey(),
  actorName: text("actor_name").notNull(),
  actorEmail: text("actor_email").notNull(),
  actorRole: text("actor_role").notNull(),
  action: text("action").notNull(),
  target: text("target").notNull().default(""),
  details: text("details").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const comments = pgTable("comments", {
  id: text("id").primaryKey(),
  articleId: text("article_id").notNull(),
  authorName: text("author_name").notNull(),
  authorEmail: text("author_email").notNull().default(""),
  body: text("body").notNull(),
  status: text("status").notNull().default("pending"), // pending | approved | rejected
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const adBanners = pgTable("ad_banners", {
  id: text("id").primaryKey(),
  slot: text("slot").notNull().unique(), // top-editorial | mid-feed
  label: text("label").notNull().default(""),
  title: text("title").notNull().default(""),
  subtitle: text("subtitle").notNull().default(""),
  ctaLabel: text("cta_label").notNull().default("مشاهده"),
  linkUrl: text("link_url").notNull().default("/contact"),
  image: text("image"),
  active: boolean("active").notNull().default(true),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const contactMessages = pgTable("contact_messages", {
  id: text("id").primaryKey(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull().default(""),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  status: text("status").notNull().default("unread"), // unread | read | replied
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
