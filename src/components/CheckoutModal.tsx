import { useState, FormEvent } from "react";
import { CheckCircle2, CreditCard, Loader2, ShieldCheck, X, XCircle } from "lucide-react";
import type { CartItem, OrderRecord } from "../types";
import { formatToman, toPersianDigits } from "../utils/format";

interface CheckoutModalProps {
  open: boolean;
  items: CartItem[];
  discountCode: string;
  expressShippingCost?: number;
  courierShippingCost?: number;
  onClose: () => void;
  onOrderComplete: (order: OrderRecord) => void;
}

type CheckoutStep = "shipping" | "gateway" | "bank" | "receipt";

interface VerifiedOrderSession {
  orderId: string;
  refId: string;
  gateway: "zarinpal" | "mellat" | "saman";
  subtotal: number;
  discountCode: string;
  discountAmount: number;
  shippingCost: number;
  shippingMethod: "express" | "courier";
  totalAmount: number;
  items: OrderRecord["items"];
  customer: OrderRecord["customer"];
}

const GATEWAY_LABELS: Record<"zarinpal" | "mellat" | "saman", string> = {
  zarinpal: "زرین‌پال (پرداخت امن شاپرک)",
  mellat: "به‌پرداخت ملت",
  saman: "درگاه پرداخت سامان کیش",
};

export function CheckoutModal({
  open,
  items,
  discountCode,
  expressShippingCost = 55000,
  courierShippingCost = 85000,
  onClose,
  onOrderComplete,
}: CheckoutModalProps) {
  const [step, setStep] = useState<CheckoutStep>("shipping");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("تهران");
  const [address, setAddress] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [shippingMethod, setShippingMethod] = useState<"express" | "courier">("express");
  const [gateway, setGateway] = useState<"zarinpal" | "mellat" | "saman">("zarinpal");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [session, setSession] = useState<VerifiedOrderSession | null>(null);
  const [cardNumber, setCardNumber] = useState("6037 9975 0000 0000");
  const [cvv2, setCvv2] = useState("123");
  const [expMonth, setExpMonth] = useState("08");
  const [expYear, setExpYear] = useState("09");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [finalOrder, setFinalOrder] = useState<OrderRecord | null>(null);

  if (!open) return null;

  const resetAndClose = () => {
    setStep("shipping");
    setError("");
    setOtp("");
    setOtpSent(false);
    onClose();
  };

  const handleShippingSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/orders/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((i) => ({ id: i.productId, quantity: i.quantity })),
          discountCode,
          shippingMethod,
          gateway,
          customer: { fullName, phone, city, address, postalCode },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "اعتبارسنجی سفارش با خطا مواجه شد.");
        return;
      }
      setSession(data);
      setStep("gateway");
    } catch {
      setError("خطا در برقراری ارتباط با سرور فروشگاه.");
    } finally {
      setLoading(false);
    }
  };

  const handleBankPayment = async (outcome: "paid" | "failed") => {
    if (!session) return;
    if (outcome === "paid" && otp.trim().length < 4) {
      setError("لطفاً رمز پویا (حداقل ۴ رقم آزمایشی) را وارد کنید.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(session.orderId)}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ outcome }),
      });
      const data = await res.json();
      const confirmed: OrderRecord = data?.order ?? {
        orderId: session.orderId,
        refId: session.refId,
        gateway: session.gateway,
        subtotal: session.subtotal,
        discountCode: session.discountCode,
        discountAmount: session.discountAmount,
        shippingCost: session.shippingCost,
        shippingMethod: session.shippingMethod,
        totalAmount: session.totalAmount,
        items: session.items,
        customer: session.customer,
        paidAt: new Date().toLocaleDateString("fa-IR"),
        status: outcome,
      };
      setFinalOrder(confirmed);
      setStep("receipt");
      if (outcome === "paid") {
        onOrderComplete(confirmed);
      }
    } catch {
      setError("ارتباط با سرور تأیید پرداخت برقرار نشد.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="تکمیل خرید و درگاه پرداخت"
    >
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#12151B] border border-neutral-200 dark:border-neutral-800 shadow-2xl">
        {/* Top bar */}
        <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#111827] dark:text-white">
              {step === "shipping" && "۱. مشخصات گیرنده و ارسال"}
              {step === "gateway" && "۲. بررسی فاکتور و انتخاب درگاه پرداخت"}
              {step === "bank" && "۳. درگاه پرداخت الکترونیک (محیط آزمایشی)"}
              {step === "receipt" && "۴. رسید تراکنش سفارش"}
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            aria-label="بستن پنجره پرداخت"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 sm:p-7">
          {step === "shipping" && (
            <form onSubmit={handleShippingSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">نام و نام خانوادگی *</span>
                  <input
                    required
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1.5 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-[#111827] dark:text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">شماره همراه *</span>
                  <input
                    required
                    dir="ltr"
                    type="tel"
                    placeholder="09123456789"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1.5 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-[#111827] dark:text-white"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">شهر *</span>
                  <input
                    required
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="mt-1.5 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-[#111827] dark:text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">کد پستی</span>
                  <input
                    dir="ltr"
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="1234567890"
                    className="mt-1.5 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-[#111827] dark:text-white"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">نشانی کامل پستی *</span>
                <textarea
                  required
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="خیابان، کوچه، پلاک، واحد"
                  className="mt-1.5 w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-[#111827] dark:text-white"
                />
              </label>

              <div className="pt-2">
                <span className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-2">روش ارسال</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setShippingMethod("express")}
                    className={`p-3 rounded-lg border text-right text-xs transition-colors cursor-pointer ${
                      shippingMethod === "express"
                        ? "border-[#B1005D] bg-[#B1005D]/[0.05] dark:border-[#2DBDB6] dark:bg-[#2DBDB6]/10"
                        : "border-neutral-200 dark:border-neutral-700"
                    }`}
                  >
                    <span className="block font-bold text-[#111827] dark:text-white">پست پیشتاز ویژه</span>
                    <span className="block mt-1 text-neutral-500">۲ تا ۴ روز کاری · {formatToman(expressShippingCost)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShippingMethod("courier")}
                    className={`p-3 rounded-lg border text-right text-xs transition-colors cursor-pointer ${
                      shippingMethod === "courier"
                        ? "border-[#B1005D] bg-[#B1005D]/[0.05] dark:border-[#2DBDB6] dark:bg-[#2DBDB6]/10"
                        : "border-neutral-200 dark:border-neutral-700"
                    }`}
                  >
                    <span className="block font-bold text-[#111827] dark:text-white">پیک اختصاصی ویراگستر</span>
                    <span className="block mt-1 text-neutral-500">تحویل همان‌روز تهران · {formatToman(courierShippingCost)}</span>
                  </button>
                </div>
              </div>

              {error && <p className="text-xs text-red-700 dark:text-red-400">{error}</p>}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-lg bg-[#B1005D] text-white dark:bg-[#2DBDB6] dark:text-[#090C0E] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>تأیید آدرس و محاسبه نهایی فاکتور</span>
              </button>
            </form>
          )}

          {step === "gateway" && session && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#171A21] border border-neutral-200 dark:border-neutral-800 space-y-2.5 text-sm">
                <div className="flex justify-between text-xs text-neutral-500">
                  <span>شماره پیش‌فاکتور</span>
                  <span className="font-mono-tabular">{session.orderId}</span>
                </div>
                {session.items.map((item) => (
                  <div key={item.id} className="flex justify-between text-xs text-neutral-700 dark:text-neutral-300">
                    <span>
                      {item.title} × {toPersianDigits(item.quantity)}
                    </span>
                    <span className="tabular-nums">{formatToman(item.lineTotal)}</span>
                  </div>
                ))}
                <div className="pt-2 border-t border-neutral-200 dark:border-neutral-700 space-y-1.5 text-xs">
                  <div className="flex justify-between text-neutral-500">
                    <span>جمع کالاها</span>
                    <span className="tabular-nums">{formatToman(session.subtotal)}</span>
                  </div>
                  {session.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                      <span>کد تخفیف ({session.discountCode})</span>
                      <span className="tabular-nums">- {formatToman(session.discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-neutral-500">
                    <span>هزینه ارسال</span>
                    <span className="tabular-nums">
                      {session.shippingCost === 0 ? "رایگان" : formatToman(session.shippingCost)}
                    </span>
                  </div>
                  <div className="pt-2 flex justify-between text-sm font-extrabold text-[#111827] dark:text-white">
                    <span>مبلغ نهایی تاییدشده</span>
                    <span className="tabular-nums">{formatToman(session.totalAmount)}</span>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-neutral-600 dark:text-neutral-300 mb-3">
                  انتخاب درگاه پرداخت بانکی
                </h3>
                <div className="space-y-2.5">
                  {(Object.keys(GATEWAY_LABELS) as Array<"zarinpal" | "mellat" | "saman">).map((gw) => (
                    <button
                      key={gw}
                      type="button"
                      onClick={() => setGateway(gw)}
                      className={`w-full p-3.5 rounded-lg border flex items-center justify-between text-sm cursor-pointer transition-colors ${
                        gateway === gw
                          ? "border-[#B1005D] bg-[#B1005D]/[0.05] dark:border-[#2DBDB6] dark:bg-[#2DBDB6]/10 font-semibold text-[#111827] dark:text-white"
                          : "border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <CreditCard className="w-4 h-4" />
                        {GATEWAY_LABELS[gw]}
                      </span>
                      <span className="text-xs text-neutral-500">شتاب</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                <ShieldCheck className="w-4 h-4 text-[#14827C] dark:text-[#3BD1C9] shrink-0" />
                <span>این مرحله در محیط شبیه‌ساز درگاه پرداخت (بدون کسر وجه واقعی) اجرا می‌شود.</span>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep("shipping")}
                  className="px-4 py-3 text-sm font-medium rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 cursor-pointer"
                >
                  ویرایش آدرس
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSession({ ...session, gateway });
                    setStep("bank");
                  }}
                  className="flex-1 py-3 rounded-lg bg-[#B1005D] text-white dark:bg-[#2DBDB6] dark:text-[#090C0E] text-sm font-bold cursor-pointer"
                >
                  انتقال به درگاه پرداخت
                </button>
              </div>
            </div>
          )}

          {step === "bank" && session && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-[#F2F9F8] dark:bg-[#0E1818] border border-[#2DBDB6]/30 flex items-center justify-between">
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    پذیرنده: فروشگاه فرهنگی ویراگستر · {GATEWAY_LABELS[session.gateway]}
                  </p>
                  <p className="mt-1 text-base font-extrabold tabular-nums text-[#111827] dark:text-white">
                    {formatToman(session.totalAmount)}
                  </p>
                </div>
                <span className="text-[11px] font-bold text-[#14827C] dark:text-[#3BD1C9]">
                  درگاه آزمایشی
                </span>
              </div>

              <div className="space-y-4">
                <label className="block">
                  <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">شماره کارت (نمونه آزمایشی)</span>
                  <input
                    dir="ltr"
                    type="text"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    className="mt-1.5 w-full px-3 py-2.5 text-sm font-mono-tabular rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-[#111827] dark:text-white"
                  />
                </label>

                <div className="grid grid-cols-3 gap-3">
                  <label className="block">
                    <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">CVV2</span>
                    <input
                      dir="ltr"
                      type="text"
                      value={cvv2}
                      onChange={(e) => setCvv2(e.target.value)}
                      className="mt-1.5 w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-[#111827] dark:text-white"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">ماه</span>
                    <input
                      dir="ltr"
                      type="text"
                      value={expMonth}
                      onChange={(e) => setExpMonth(e.target.value)}
                      className="mt-1.5 w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-[#111827] dark:text-white"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">سال</span>
                    <input
                      dir="ltr"
                      type="text"
                      value={expYear}
                      onChange={(e) => setExpYear(e.target.value)}
                      className="mt-1.5 w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-[#111827] dark:text-white"
                    />
                  </label>
                </div>

                <div className="flex items-end gap-2">
                  <label className="flex-1 block">
                    <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">رمز پویا</span>
                    <input
                      dir="ltr"
                      type="text"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      placeholder="کد آزمایشی را وارد کنید"
                      className="mt-1.5 w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-[#111827] dark:text-white"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setOtp("482915");
                      setOtpSent(true);
                      setError("");
                    }}
                    className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#B1005D]/40 dark:border-[#2DBDB6]/40 text-[#B1005D] dark:text-[#3BD1C9] hover:bg-[#B1005D]/10 whitespace-nowrap shrink-0 cursor-pointer h-[38px]"
                  >
                    {otpSent ? "رمز ارسال شد" : "دریافت رمز پویا"}
                  </button>
                </div>
              </div>

              {error && <p className="text-xs text-red-700 dark:text-red-400">{error}</p>}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleBankPayment("failed")}
                  className="px-4 py-3 text-sm font-semibold rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  انصراف از پرداخت
                </button>
                <button
                  type="button"
                  onClick={() => handleBankPayment("paid")}
                  className="flex-1 py-3 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-sm font-bold cursor-pointer"
                >
                  پرداخت آزمایشی ({formatToman(session.totalAmount)})
                </button>
              </div>
            </div>
          )}

          {step === "receipt" && finalOrder && (
            <div className="text-center py-4 space-y-5">
              {finalOrder.status === "paid" ? (
                <>
                  <CheckCircle2 className="w-12 h-12 text-emerald-600 dark:text-emerald-400 mx-auto" />
                  <div>
                    <h3 className="text-xl font-extrabold text-[#111827] dark:text-white">
                      سفارش شما با موفقیت ثبت شد
                    </h3>
                    <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
                      تراکنش آزمایشی تأیید شد و سفارش شما برای پردازش در فهرست سفارش‌ها ذخیره گردید.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <XCircle className="w-12 h-12 text-red-600 dark:text-red-400 mx-auto" />
                  <div>
                    <h3 className="text-xl font-extrabold text-[#111827] dark:text-white">
                      پرداخت لغو شد
                    </h3>
                    <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
                      سبد خرید شما همچنان محفوظ است و هر زمان می‌توانید دوباره اقدام کنید.
                    </p>
                  </div>
                </>
              )}

              <dl className="max-w-sm mx-auto text-sm divide-y divide-neutral-200 dark:divide-neutral-800 border-y border-neutral-200 dark:border-neutral-800 text-right">
                <div className="py-2.5 flex justify-between">
                  <dt className="text-neutral-500">شماره سفارش</dt>
                  <dd className="font-mono-tabular font-semibold text-[#111827] dark:text-white">{finalOrder.orderId}</dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-neutral-500">کد پیگیری مرجع</dt>
                  <dd className="font-mono-tabular text-[#111827] dark:text-white">{finalOrder.refId}</dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-neutral-500">مبلغ کل</dt>
                  <dd className="font-bold tabular-nums text-[#111827] dark:text-white">{formatToman(finalOrder.totalAmount)}</dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-neutral-500">گیرنده</dt>
                  <dd className="text-[#111827] dark:text-white">{finalOrder.customer.fullName}</dd>
                </div>
              </dl>

              <button
                type="button"
                onClick={resetAndClose}
                className="px-6 py-2.5 rounded-lg bg-[#111827] text-white dark:bg-neutral-100 dark:text-[#111827] text-sm font-semibold cursor-pointer"
              >
                بازگشت به ویراگستر
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
