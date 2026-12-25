import { useState } from "react";
import { Minus, Plus, Trash2, X } from "lucide-react";
import type { CartItem, Product } from "../types";
import { formatToman, toPersianDigits } from "../utils/format";
import { MediaFallback } from "./MediaFallback";
import { BookCoverArt } from "./BookCoverArt";

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  products: Product[];
  discountCode: string;
  freeShippingThreshold?: number;
  onDiscountCodeChange: (code: string) => void;
  onClose: () => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemove: (productId: string) => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  products,
  discountCode,
  freeShippingThreshold = 1200000,
  onDiscountCodeChange,
  onClose,
  onUpdateQty,
  onRemove,
  onProceedToCheckout,
}: CartDrawerProps) {
  const [couponInput, setCouponInput] = useState(discountCode);
  const [appliedRate, setAppliedRate] = useState(0);
  const [couponMessage, setCouponMessage] = useState("");
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  if (!open) return null;

  const detailedItems = items
    .map((ci) => {
      const product = products.find((p) => p.id === ci.productId);
      if (!product) return null;
      return { ...ci, product, lineTotal: product.price * ci.quantity };
    })
    .filter(Boolean) as Array<{ productId: string; quantity: number; product: Product; lineTotal: number }>;

  const subtotal = detailedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const discountRate = discountCode ? appliedRate : 0;
  const discountAmount = Math.round(subtotal * discountRate);
  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const threshold = Math.max(1, freeShippingThreshold);
  const remainingForFreeShipping = Math.max(0, freeShippingThreshold - afterDiscount);
  const shippingProgress = Math.min(100, (afterDiscount / threshold) * 100);

  const handleApplyCoupon = async () => {
    const normalized = couponInput.trim().toUpperCase();
    if (!normalized) {
      onDiscountCodeChange("");
      setAppliedRate(0);
      setCouponMessage("");
      return;
    }
    setCheckingCoupon(true);
    try {
      const res = await fetch("/api/discounts/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: normalized }),
      });
      const data = await res.json();
      if (!res.ok || !data?.valid) {
        onDiscountCodeChange("");
        setAppliedRate(0);
        setCouponMessage(data?.error || "کد تخفیف معتبر نیست.");
        return;
      }
      onDiscountCodeChange(data.code);
      setAppliedRate(Number(data.rate) || 0);
      setCouponMessage(
        `کد تخفیف ${data.code} (${toPersianDigits(Math.round(Number(data.rate) * 100))}٪) اعمال شد.`
      );
    } catch {
      setCouponMessage("خطا در بررسی کد تخفیف.");
    } finally {
      setCheckingCoupon(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="سبد خرید"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#111419] h-full flex flex-col border-r border-neutral-200 dark:border-neutral-800 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#111827] dark:text-white">
            سبد خرید ({toPersianDigits(detailedItems.reduce((s, i) => s + i.quantity, 0))})
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            aria-label="بستن سبد خرید"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {detailedItems.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
            <p className="text-base font-semibold text-[#111827] dark:text-white">
              سبد خرید شما در حال حاضر خالی است.
            </p>
            <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
              کتاب‌های تخصصی یا کالاهای فرهنگی ویراگستر را به سبد بیفزایید.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#B1005D] text-white dark:bg-[#2DBDB6] dark:text-[#090C0E] cursor-pointer"
            >
              بازگشت به فروشگاه
            </button>
          </div>
        ) : (
          <>
            {/* Free shipping threshold */}
            <div className="px-6 py-3 bg-neutral-50 dark:bg-[#171A21] border-b border-neutral-200 dark:border-neutral-800">
              <p className="text-xs text-neutral-600 dark:text-neutral-300 mb-2">
                {remainingForFreeShipping === 0
                  ? "سفارش شما مشمول ارسال رایگان سراسری است."
                  : `${formatToman(remainingForFreeShipping)} دیگر تا ارسال رایگان`}
              </p>
              <div className="h-1.5 w-full bg-neutral-200 dark:bg-neutral-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-l from-[#B1005D] to-[#2DBDB6] transition-all duration-300"
                  style={{ width: `${shippingProgress}%` }}
                />
              </div>
            </div>

            {/* Items */}
            <ul className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-neutral-200 dark:divide-neutral-800">
              {detailedItems.map(({ productId, quantity, product, lineTotal }) => (
                <li key={productId} className="py-4 flex gap-4">
                  <div className="w-20 h-20 rounded-lg overflow-hidden bg-[#EFECE6] dark:bg-[#1A1D24] shrink-0">
                    {product.image ? (
                      <MediaFallback
                        src={product.image}
                        alt={product.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <BookCoverArt title={product.title} variant={product.coverVariant} compact />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#111827] dark:text-white leading-5 line-clamp-2">
                        {product.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onRemove(productId)}
                        className="text-neutral-400 hover:text-red-600 dark:hover:text-red-400 p-1 cursor-pointer shrink-0"
                        aria-label={`حذف ${product.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center border border-neutral-200 dark:border-neutral-700 rounded-lg">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(productId, -1)}
                          className="p-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                          aria-label="کاهش تعداد"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-bold tabular-nums text-[#111827] dark:text-white">
                          {toPersianDigits(quantity)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(productId, 1)}
                          className="p-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                          aria-label="افزایش تعداد"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <span className="text-sm font-bold tabular-nums text-[#111827] dark:text-white">
                        {formatToman(lineTotal)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {/* Coupon & Totals */}
            <div className="px-6 py-5 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#14171D] space-y-4">
              <div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="کد تخفیف (مثلاً VIRA10)"
                    className="flex-1 min-w-0 px-3 py-2 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-[#111827] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={checkingCoupon}
                    className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-neutral-300 dark:border-neutral-600 text-[#111827] dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer disabled:opacity-60"
                  >
                    {checkingCoupon ? "..." : "اعمال"}
                  </button>
                </div>
                {couponMessage && (
                  <p className="mt-1.5 text-[11px] text-neutral-600 dark:text-neutral-400">
                    {couponMessage}
                  </p>
                )}
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between text-neutral-600 dark:text-neutral-400">
                  <span>جمع کالاها</span>
                  <span className="tabular-nums">{formatToman(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                    <span>تخفیف ({discountCode})</span>
                    <span className="tabular-nums">- {formatToman(discountAmount)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-neutral-600 dark:text-neutral-400">
                  <span>هزینه ارسال</span>
                  <span className="tabular-nums">
                    {remainingForFreeShipping === 0 ? "رایگان" : "محاسبه در تسویه"}
                  </span>
                </div>
                <div className="pt-2 border-t border-neutral-200 dark:border-neutral-700 flex items-center justify-between font-bold text-[#111827] dark:text-white">
                  <span>مبلغ قابل پرداخت</span>
                  <span className="tabular-nums">{formatToman(afterDiscount)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={onProceedToCheckout}
                className="w-full py-3 rounded-lg bg-[#B1005D] text-white dark:bg-[#2DBDB6] dark:text-[#090C0E] text-sm font-bold hover:opacity-90 transition-opacity cursor-pointer"
              >
                ادامه و انتخاب درگاه پرداخت
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
