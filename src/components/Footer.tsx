import { useState, FormEvent } from "react";
import type { RouteView } from "../types";

interface FooterProps {
  onNavigate: (route: RouteView) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "error" | "subscribed">("idle");
  const [feedback, setFeedback] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setStatus("error");
      setFeedback("لطفاً یک نشانی ایمیل معتبر وارد کنید.");
      return;
    }
    try {
      const existing = JSON.parse(localStorage.getItem("viragostar_newsletter") || "[]");
      if (Array.isArray(existing) && !existing.includes(cleaned)) {
        localStorage.setItem("viragostar_newsletter", JSON.stringify([...existing, cleaned]));
      }
    } catch {
      // Ignore storage quota issues
    }
    setStatus("subscribed");
    setFeedback("ایمیل شما با موفقیت در خبرنامه هفتگی ویراگستر ثبت شد.");
    setEmail("");
  };

  return (
    <footer className="mt-16 border-t-[3px] border-[#B1005D] bg-[#0B0E11] text-neutral-300">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5">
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
              نشریه تخصصی فناوری اطلاعات، دیتاسنتر، هوش مصنوعی، مدیریت کسب‌وکار و توسعه فردی؛
              همراه با فروشگاه کتاب‌های منتخب و کالاهای فرهنگی برای ذهن‌های کنجکاو.
            </p>
          </div>

          <div className="md:col-span-2">
            <h4 className="text-sm font-bold text-white mb-4">بخش‌های نشریه</h4>
            <ul className="space-y-2.5 text-sm text-neutral-400">
              <li>
                <button type="button" onClick={() => onNavigate("tech")} className="hover:text-[#3BD1C9] cursor-pointer transition-colors">
                  فناوری و هوش مصنوعی
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate("business")} className="hover:text-[#3BD1C9] cursor-pointer transition-colors">
                  مدیریت و توسعه فردی
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate("translator")} className="hover:text-[#3BD1C9] cursor-pointer transition-colors">
                  مترجم هوشمند مقالات
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h4 className="text-sm font-bold text-white mb-4">فروشگاه</h4>
            <ul className="space-y-2.5 text-sm text-neutral-400">
              <li>
                <button type="button" onClick={() => onNavigate("store")} className="hover:text-[#3BD1C9] cursor-pointer transition-colors">
                  کتاب‌های تخصصی
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate("store")} className="hover:text-[#3BD1C9] cursor-pointer transition-colors">
                  لوازم و کالاهای فرهنگی
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate("store")} className="hover:text-[#3BD1C9] cursor-pointer transition-colors">
                  فصلنامه چاپی
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h4 className="text-sm font-bold text-white mb-4">خبرنامه تحریریه</h4>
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
                    if (status !== "idle") setStatus("idle");
                  }}
                  placeholder="name@example.com"
                  className="flex-1 min-w-0 px-3 py-2 text-sm rounded-md border border-neutral-700 bg-[#14181D] text-white placeholder:text-neutral-500"
                  aria-label="ایمیل برای عضویت در خبرنامه"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold rounded-md bg-[#B1005D] text-white hover:bg-[#8E004A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  عضویت
                </button>
              </div>
              {status !== "idle" && (
                <p
                  className={`text-xs ${
                    status === "error" ? "text-[#F07AB4]" : "text-[#3BD1C9]"
                  }`}
                >
                  {feedback}
                </p>
              )}
            </form>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <p>© ۱۴۰۵ نشریه ویراگستر. تمامی حقوق مادی و معنوی برای تحریریه و انتشارات ویراگستر محفوظ است.</p>
          <p>تهران · فناوری اطلاعات، دیتاسنتر، هوش مصنوعی و کتاب</p>
        </div>
      </div>
    </footer>
  );
}
