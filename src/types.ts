export type CategoryId =
  | "iran-tech"
  | "world-tech"
  | "datacenter-network"
  | "management"
  | "personal-growth"
  | "caricature"
  | "entertainment"
  | "editorial"
  | "quarterly-archive"
  | "success-story";

export type ProductCategoryId = "all" | "tech-books" | "business-books" | "growth-books" | "cultural-goods";

export type RouteView =
  | "home"
  | "category"
  | "store"
  | "article"
  | "saved"
  | "track"
  | "contact"
  | "admin";

export type AdminRole = "super_admin" | "editor" | "store_manager";

export type CommentStatus = "pending" | "approved" | "rejected";

export type ContactMessageStatus = "unread" | "read" | "replied";

export type OrderStatus =
  | "awaiting_payment"
  | "paid"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "failed";

export interface ArticleBlock {
  type: "paragraph" | "heading" | "quote";
  text: string;
}

export interface Article {
  id: string;
  title: string;
  subtitle: string;
  category: CategoryId;
  author: string;
  date: string;
  readTime: string;
  image?: string;
  imageCaption?: string;
  pdfUrl?: string;
  accentTone?: string;
  featured?: boolean;
  status?: "published" | "draft";
  summary: string;
  keyTakeaways: string[];
  content: ArticleBlock[];
  updatedAt?: string;
}

export interface ArticleComment {
  id: string;
  articleId: string;
  articleTitle?: string;
  authorName: string;
  authorEmail?: string;
  body: string;
  status: CommentStatus;
  createdAt: string;
}

export interface Product {
  id: string;
  title: string;
  authorOrMaker: string;
  category: Exclude<ProductCategoryId, "all">;
  categoryLabel: string;
  price: number;
  oldPrice?: number;
  stock: number;
  stockLabel: string;
  image?: string;
  coverVariant?: "blue" | "slate" | "umber" | "forest" | "ink";
  coverEdition?: string;
  coverSubtitle?: string;
  synopsis: string;
  specs: Array<{ label: string; value: string }>;
  featured?: boolean;
  active?: boolean;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface OrderRecord {
  orderId: string;
  refId: string;
  gateway: "zarinpal" | "mellat" | "saman";
  subtotal: number;
  discountCode: string;
  discountAmount: number;
  shippingCost: number;
  shippingMethod: "express" | "courier";
  totalAmount: number;
  items: Array<{
    id: string;
    title: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }>;
  customer: {
    fullName: string;
    phone: string;
    city: string;
    address: string;
    postalCode: string;
  };
  paidAt: string;
  createdAt?: string;
  status: OrderStatus;
}

export interface DiscountCode {
  code: string;
  rate: number;
  active: boolean;
  description?: string;
  usedCount: number;
  createdAt: string;
}

export interface NewsletterSubscriber {
  email: string;
  subscribedAt: string;
}

export interface SiteSettings {
  siteTitle: string;
  tagline: string;
  announcement: string;
  freeShippingThreshold: number;
  expressShippingCost: number;
  courierShippingCost: number;
  newsletterEnabled: boolean;
  contactEmail: string;
  contactPhone: string;
  footerCopyright: string;
}

export interface AdminUserPublic {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface AuditEntry {
  id: string;
  actorName: string;
  actorEmail: string;
  actorRole: AdminRole;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

export interface AdBanner {
  id: string;
  slot: "top-editorial" | "mid-feed";
  label: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  linkUrl: string;
  image?: string;
  active: boolean;
  updatedAt?: string;
}

export interface ContactMessage {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  status: ContactMessageStatus;
  createdAt: string;
}
