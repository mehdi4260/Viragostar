export type CategoryId =
  | "iran-tech"
  | "world-tech"
  | "datacenter-network"
  | "management"
  | "personal-growth"
  | "caricature"
  | "entertainment"
  | "editorial"
  | "editors-pick"
  | "success-story";

export type ProductCategoryId = "all" | "tech-books" | "business-books" | "growth-books" | "cultural-goods";

export type RouteView =
  | "home"
  | "tech"
  | "business"
  | "category"
  | "store"
  | "translator"
  | "article";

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
  accentTone?: string;
  featured?: boolean;
  isTranslated?: boolean;
  sourceTitle?: string;
  sourceUrl?: string;
  summary: string;
  keyTakeaways: string[];
  content: ArticleBlock[];
  translationNotes?: string[];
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
  status: "paid" | "failed";
}
