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

export const CATEGORY_LABELS: Record<string, string> = {
  ai: "هوش مصنوعی",
  datacenter: "دیتاسنتر",
  it: "فناوری اطلاعات",
  business: "مدیریت کسب‌وکار",
  growth: "توسعه فردی",
};

export const CATEGORY_GROUPS = {
  tech: ["ai", "datacenter", "it"],
  business: ["business", "growth"],
} as const;
