import type { CategoryId, Product } from "../types";

const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function formatToman(amount: number): string {
  const formatted = new Intl.NumberFormat("en-US").format(Math.round(amount));
  return `${toPersianDigits(formatted.replace(/,/g, "٬"))} تومان`;
}

export function isSafeHttpUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isQuarterlyMagazine(product: Product): boolean {
  const label = (product.categoryLabel || "").toLowerCase();
  const title = (product.title || "").toLowerCase();
  return (
    product.id.startsWith("mag-") ||
    label.includes("فصلنامه") ||
    label.includes("نشریه چاپی") ||
    title.includes("فصلنامه")
  );
}

export function isBookProduct(product: Product): boolean {
  if (isQuarterlyMagazine(product)) return false;
  return (
    product.category === "tech-books" ||
    product.category === "business-books" ||
    product.category === "growth-books"
  );
}

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  "iran-tech": "اخبار فناوری ایران",
  "world-tech": "اخبار فناوری جهان",
  "datacenter-network": "مقالات تخصصی مرکز داده و شبکه",
  management: "مقالات مدیریتی",
  "personal-growth": "مقالات توسعه فردی",
  caricature: "کاریکاتور",
  entertainment: "سرگرمی",
  editorial: "سرمقاله",
  "quarterly-archive": "آرشیو فصلنامه‌ها",
  "success-story": "داستان یک موفقیت",
};

export const CATEGORY_SHORT_LABELS: Record<CategoryId, string> = {
  "iran-tech": "فناوری ایران",
  "world-tech": "فناوری جهان",
  "datacenter-network": "مرکز داده و شبکه",
  management: "مقالات مدیریتی",
  "personal-growth": "توسعه فردی",
  caricature: "کاریکاتور",
  entertainment: "سرگرمی",
  editorial: "سرمقاله",
  "quarterly-archive": "آرشیو فصلنامه‌ها",
  "success-story": "داستان یک موفقیت",
};

export const ALL_CATEGORIES: CategoryId[] = [
  "iran-tech",
  "world-tech",
  "datacenter-network",
  "management",
  "personal-growth",
  "editorial",
  "quarterly-archive",
  "success-story",
  "caricature",
  "entertainment",
];
