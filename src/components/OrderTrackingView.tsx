import { useState, FormEvent } from "react";
import { CheckCircle2, Loader2, PackageCheck, PackageSearch, Truck, Clock, XCircle } from "lucide-react";
import type { OrderRecord, OrderStatus } from "../types";
import { formatToman, toPersianDigits } from "../utils/format";

interface OrderTrackingViewProps {
  recentOrders: OrderRecord[];
}

interface TrackedOrder {
  orderId: string;
  refId: string;
  status: OrderStatus;
  gateway: string;
  subtotal: number;
  discountCode: string;
  discountAmount: number;
  shippingCost: number;
  shippingMethod: string;
  totalAmount: number;
  items: OrderRecord["items"];
  customerName: string;
  city: string;
  paidAt: string;
  createdAt?: string;
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  awaiting_payment: "در انتظار پرداخت",
  paid: "پرداخت‌شده",
  processing: "در حال آماده‌سازی",
  shipped: "تحویل به پست / پیک",
  delivered: "تحویل‌شده به مشتری",
  cancelled: "لغوشده",
  failed: "پرداخت ناموفق",
};

const STEPS: Array<{ key: OrderStatus; label: string; icon: typeof Clock }> = [
  { key: "awaiting_payment", label: "ثبت سفارش", icon: Clock },
  { key: "paid", label: "تأیید پرداخت", icon: CheckCircle2 },
  { key: "processing", label: "آماده‌سازی", icon: PackageCheck },
  { key: "shipped", label: "ارسال‌شده", icon: Truck },
  { key: "delivered", label: "تحویل نهایی", icon: PackageCheck },
];

function stepIndexFor(status: OrderStatus): number {
  const idx = STEPS.findIndex((s) => s.key === status);
  return idx === -1 ? -1 : idx;
}

export function OrderTrackingView({ recentOrders }: OrderTrackingViewProps) {
  const [orderId, setOrderId] = useState(recentOrders[0]?.orderId || "");
  const [phone, setPhone] = useState(recentOrders[0]?.customer?.phone || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [tracked, setTracked] = useState<TrackedOrder | null>(null);

  const performTrack = async (targetId: string, targetPhone: string) => {
    setError("");
    setTracked(null);
    const cleanId = targetId.trim().toUpperCase();
    const cleanPhone = targetPhone.trim();
    if (!cleanId || cleanPhone.length < 7) {
      setError("لطفاً کد سفارش (مثلاً VG-123456) و شماره تماس ثبت‌شده را وارد کنید.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: cleanId, phone: cleanPhone }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "سفارشی با این مشخصات یافت نشد.");
        return;
      }
      setTracked(data.order as TrackedOrder);
    } catch {
      setError("ارتباط با سرور پیگیری سفارش برقرار نشد.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void performTrack(orderId, phone);
  };

  const currentStep = tracked ? stepIndexFor(tracked.status) : -1;
  const isStopped = tracked?.status === "cancelled" || tracked?.status === "failed";

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="pb-6 mb-8 border-b border-neutral-200 dark:border-neutral-800">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111827] dark:text-white flex items-center gap-2.5">
          <PackageSearch className="w-7 h-7 text-[#B1005D] dark:text-[#3BD1C9]" />
          <span>پیگیری وضعیت سفارش</span>
        </h1>
        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400 leading-7">
          برای مشاهده آخرین وضعیت پردازش و ارسال مرسوله، کد سفارش و شماره تماس ثبت‌شده هنگام خرید را وارد کنید.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161B] p-6 sm:p-7 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">کد سفارش</span>
            <input
              required
              dir="ltr"
              type="text"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="VG-123456"
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-[#111827] dark:text-white"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">شماره تماس ثبت‌شده</span>
            <input
              required
              dir="ltr"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="09120000000"
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-[#111827] dark:text-white"
            />
          </label>
        </div>

        {error && <p className="text-xs font-medium text-[#B1005D] dark:text-[#F07AB4]">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="px-6 py-2.5 rounded-lg bg-[#B1005D] hover:bg-[#8E004A] dark:bg-[#2DBDB6] dark:hover:bg-[#3BD1C9] text-white dark:text-[#090C0E] text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{loading ? "در حال جستجو..." : "استعلام وضعیت سفارش"}</span>
        </button>

        {recentOrders.length > 0 && (
          <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800">
            <p className="text-xs font-semibold text-neutral-500 mb-2">سفارش‌های اخیر این مرورگر:</p>
            <div className="flex flex-wrap gap-2">
              {recentOrders.slice(0, 5).map((ord) => (
                <button
                  key={ord.orderId}
                  type="button"
                  onClick={() => {
                    setOrderId(ord.orderId);
                    setPhone(ord.customer?.phone || "");
                    void performTrack(ord.orderId, ord.customer?.phone || "");
                  }}
                  className="px-3 py-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 bg-[#F9FAFA] dark:bg-[#0B0E11] text-xs font-mono-tabular hover:border-[#2DBDB6] cursor-pointer"
                >
                  {ord.orderId}
                </button>
              ))}
            </div>
          </div>
        )}
      </form>

      {tracked && (
        <div className="mt-8 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161B] p-6 sm:p-7 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-200 dark:border-neutral-800">
            <div>
              <p className="text-xs text-neutral-500">کد سفارش</p>
              <p className="text-lg font-extrabold font-mono-tabular text-[#111827] dark:text-white">
                {tracked.orderId}
              </p>
            </div>
            <div className="text-right sm:text-left">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold ${
                  isStopped
                    ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300"
                    : "bg-[#2DBDB6]/15 text-[#0E6A66] dark:text-[#3BD1C9]"
                }`}
              >
                {isStopped ? <XCircle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                {STATUS_LABELS[tracked.status]}
              </span>
              {tracked.refId && (
                <p className="text-[11px] text-neutral-500 font-mono-tabular mt-1">
                  کد مرجع: {tracked.refId}
                </p>
              )}
            </div>
          </div>

          {!isStopped && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {STEPS.map((step, i) => {
                const Icon = step.icon;
                const active = i <= currentStep;
                return (
                  <div
                    key={step.key}
                    className={`rounded-lg p-3 border text-center ${
                      active
                        ? "border-[#2DBDB6] bg-[#2DBDB6]/10 text-[#0E6A66] dark:text-[#3BD1C9]"
                        : "border-neutral-200 dark:border-neutral-800 text-neutral-400"
                    }`}
                  >
                    <Icon className="w-5 h-5 mx-auto mb-1.5" />
                    <p className="text-[11px] font-bold">{step.label}</p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-neutral-600 dark:text-neutral-300">
            <div className="p-4 rounded-xl bg-[#F9FAFA] dark:bg-[#0B0E11] space-y-1.5">
              <p><strong>گیرنده:</strong> {tracked.customerName}</p>
              <p><strong>شهر مقصد:</strong> {tracked.city}</p>
              <p><strong>روش ارسال:</strong> {tracked.shippingMethod === "courier" ? "پیک ویژه" : "پست پیشتاز"}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#F9FAFA] dark:bg-[#0B0E11] space-y-1.5">
              <p><strong>جمع کالاها:</strong> {formatToman(tracked.subtotal)}</p>
              {tracked.discountAmount > 0 && (
                <p><strong>تخفیف ({tracked.discountCode}):</strong> −{formatToman(tracked.discountAmount)}</p>
              )}
              <p><strong>هزینه ارسال:</strong> {tracked.shippingCost === 0 ? "رایگان" : formatToman(tracked.shippingCost)}</p>
              <p className="pt-1 border-t border-neutral-200 dark:border-neutral-800 text-sm font-extrabold text-[#111827] dark:text-white">
                مبلغ کل: {formatToman(tracked.totalAmount)}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold text-neutral-500">اقلام سفارش</h3>
            <ul className="divide-y divide-neutral-200 dark:divide-neutral-800 text-sm">
              {tracked.items.map((line) => (
                <li key={line.id} className="py-2.5 flex items-center justify-between gap-4">
                  <span>
                    {line.title} <span className="text-xs text-neutral-500">× {toPersianDigits(line.quantity)}</span>
                  </span>
                  <span className="font-semibold tabular-nums">{formatToman(line.lineTotal)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
