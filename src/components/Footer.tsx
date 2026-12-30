import { useState, FormEvent } from "react";
import type { CategoryId, RouteView, SiteSettings } from "../types";
import { ALL_CATEGORIES, CATEGORY_LABELS } from "../utils/format";

interface FooterProps {
  settings?: SiteSettings;
  onNavigate: (route: RouteView) => void;
  onOpenCategory: (category: CategoryId) => void;
}

export function Footer({ settings, onNavigate, onOpenCategory }: FooterProps) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "subscribed">("idle");
  const [feedback, setFeedback] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setStatus("error");
      setFeedback("لطفاً یک نشانی ایمیل معتبر وارد کنید.");
      return;
    }
    setStatus("loading");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleaned }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus("error");
        setFeedback(data?.error || "ثبت ایمیل با خطا مواجه شد.");
        return;
      }
      setStatus("subscribed");
      setFeedback(data?.message || "ایمیل شما با موفقیت در خبرنامه هفتگی ویراگستر ثبت شد.");
      setEmail("");
    } catch {
      setStatus("error");
      setFeedback("ارتباط با سرور خبرنامه برقرار نشد.");
    }
  };

  return (
    <footer className="mt-16 border-t-[3px] border-[#B1005D] bg-[#0B0E11] text-neutral-300">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4">
            <button
              type="button"
              onClick={() => onNavigate("home")}
              className="inline-flex items-center bg-white rounded-md px-3.5 py-2 cursor-pointer hover:opacity-95 transition-opacity"
              aria-label="بازگشت به صفحه نخست ویراگستر"
            >
              <img
                src="/assets/aistudio/ViraGostar_Logo_618e4b9b.png"
                alt="لوگوی نشریه ویراگستر"
                className="h-9 w-auto object-contain block"
              />
            </button>
            <p className="mt-4 text-sm leading-7 text-neutral-400 max-w-md">
              {settings?.tagline ||
                "نشریه تخصصی فناوری اطلاعات، دیتاسنتر و شبکه، هوش مصنوعی، مدیریت کسب‌وکار و توسعه فردی؛ همراه با فروشگاه کتاب‌های منتخب و کالاهای فرهنگی."}
            </p>
            {(settings?.contactEmail || settings?.contactPhone) && (
              <p className="mt-3 text-xs text-neutral-500 font-mono-tabular" dir="ltr">
                {[settings.contactEmail, settings.contactPhone].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>

          <div className="md:col-span-5">
            <h4 className="text-sm font-bold text-white mb-4">دسته‌بندی‌ها</h4>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-sm text-neutral-400">
              {ALL_CATEGORIES.map((cat) => (
                <li key={cat}>
                  <button
                    type="button"
                    onClick={() => onOpenCategory(cat)}
                    className="hover:text-[#3BD1C9] cursor-pointer transition-colors text-right"
                  >
                    {CATEGORY_LABELS[cat]}
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-4 pt-3 border-t border-neutral-800/80 flex flex-wrap items-center gap-3 text-xs text-neutral-400">
              <button type="button" onClick={() => onNavigate("store")} className="hover:text-[#3BD1C9] cursor-pointer transition-colors">
                فروشگاه کتاب
              </button>
              <span className="text-neutral-700">·</span>
              <button type="button" onClick={() => onNavigate("track")} className="hover:text-[#3BD1C9] cursor-pointer transition-colors">
                پیگیری سفارش
              </button>
              <span className="text-neutral-700">·</span>
              <button type="button" onClick={() => onNavigate("saved")} className="hover:text-[#3BD1C9] cursor-pointer transition-colors">
                نشان‌شده‌ها
              </button>
              <span className="text-neutral-700">·</span>
              <button type="button" onClick={() => onNavigate("contact")} className="hover:text-[#3BD1C9] cursor-pointer transition-colors">
                تماس با ما
              </button>
              <span className="text-neutral-700">·</span>
              <button type="button" onClick={() => onNavigate("admin")} className="hover:text-[#3BD1C9] cursor-pointer transition-colors">
                پنل مدیریت
              </button>
            </div>
          </div>

          <div className="md:col-span-3">
            <h4 className="text-sm font-bold text-white mb-4">خبرنامه تحریریه</h4>
            {settings?.newsletterEnabled === false ? (
              <p className="text-xs leading-6 text-neutral-500">
                عضویت در خبرنامه موقتاً غیرفعال است.
              </p>
            ) : (
              <>
                <p className="text-xs leading-6 text-neutral-400 mb-3">
                  خلاصه هفتگی مهم‌ترین تحلیل‌های هوش مصنوعی، دیتاسنتر و معرفی کتاب‌های تازه.
                </p>
                <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                  <div className="flex gap-2">
                    <input
                      type="email"
                      dir="ltr"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (status !== "idle" && status !== "loading") setStatus("idle");
                      }}
                      placeholder="name@example.com"
                      className="flex-1 min-w-0 px-3 py-2 text-sm rounded-md border border-neutral-700 bg-[#14181D] text-white placeholder:text-neutral-500"
                      aria-label="ایمیل برای عضویت در خبرنامه"
                    />
                    <button
                      type="submit"
                      disabled={status === "loading"}
                      className="px-4 py-2 text-xs font-bold rounded-md bg-[#B1005D] text-white hover:bg-[#8E004A] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      عضویت
                    </button>
                  </div>
                  {status !== "idle" && status !== "loading" && (
                    <p
                      className={`text-xs ${
                        status === "error" ? "text-[#F07AB4]" : "text-[#3BD1C9]"
                      }`}
                    >
                      {feedback}
                    </p>
                  )}
                </form>
              </>
            )}
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <p>{settings?.footerCopyright || "© ۱۴۰۵ نشریه ویراگستر. تمامی حقوق مادی و معنوی برای تحریریه و انتشارات ویراگستر محفوظ است."}</p>
          <p>تهران · فناوری اطلاعات، دیتاسنتر، هوش مصنوعی و کتاب</p>
        </div>
      </div>
    </footer>
  );
}
