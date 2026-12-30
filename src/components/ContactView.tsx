import { useState, type FormEvent } from "react";
import { CheckCircle2, Clock, Loader2, Mail, MapPin, Megaphone, Phone, Send } from "lucide-react";
import type { SiteSettings } from "../types";

interface ContactViewProps {
  settings?: SiteSettings;
}

const SUBJECT_OPTIONS = [
  "سفارش تبلیغات و اسپانسری",
  "پیشنهاد تحریریه و ارسال مقاله",
  "پشتیبانی فروشگاه و ارسال کتاب",
  "خرید سازمانی و اشتراک فصلنامه",
  "همکاری و سایر موارد",
];

export function ContactView({ settings }: ContactViewProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState(SUBJECT_OPTIONS[0]);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (fullName.trim().length < 2) {
      setFeedback({ type: "error", text: "لطفاً نام و نام خانوادگی خود را وارد کنید." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFeedback({ type: "error", text: "لطفاً یک نشانی ایمیل معتبر وارد کنید." });
      return;
    }
    if (message.trim().length < 10) {
      setFeedback({ type: "error", text: "متن پیام باید حداقل ۱۰ کاراکتر باشد." });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          subject,
          message: message.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "error", text: data?.error || "ارسال پیام با خطا مواجه شد." });
        return;
      }
      setFullName("");
      setEmail("");
      setPhone("");
      setMessage("");
      setFeedback({
        type: "success",
        text: data?.message || "پیام شما با موفقیت ثبت شد. به زودی با شما تماس می‌گیریم.",
      });
    } catch {
      setFeedback({ type: "error", text: "ارتباط با سرور ارسال پیام برقرار نشد." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <header className="pb-8 mb-10 border-b border-neutral-200 dark:border-neutral-800 max-w-3xl">
        <p className="text-xs font-bold text-[#B1005D] dark:text-[#3BD1C9] mb-2">
          ارتباط با نشریه و انتشارات ویراگستر
        </p>
        <h1 className="text-2xl sm:text-4xl font-extrabold text-[#0A0B0E] dark:text-white leading-tight">
          تماس با ما
        </h1>
        <p className="mt-3 text-sm sm:text-base leading-8 text-neutral-600 dark:text-neutral-300">
          برای رزرو جایگاه‌های تبلیغاتی، ارسال یادداشت و مقاله تخصصی، پیگیری خریدهای سازمانی فصلنامه و کتاب یا طرح پرسش‌های پشتیبانی، از فرم زیر یا راه‌های ارتباطی مستقیم استفاده کنید.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Form Column */}
        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161B] p-6 sm:p-8 space-y-5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-xs">
                <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                  نام و نام خانوادگی <span className="text-[#B1005D]">*</span>
                </span>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثلاً: رضا کریمی"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0E11] text-[#0A0B0E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2DBDB6]"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                  ایمیل <span className="text-[#B1005D]">*</span>
                </span>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.ir"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0E11] text-[#0A0B0E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2DBDB6]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-xs">
                <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                  شماره تماس (اختیاری)
                </span>
                <input
                  type="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09120000000"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0E11] text-[#0A0B0E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2DBDB6]"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                  موضوع پیام <span className="text-[#B1005D]">*</span>
                </span>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0E11] text-[#0A0B0E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2DBDB6]"
                >
                  {SUBJECT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block text-xs">
              <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                متن پیام <span className="text-[#B1005D]">*</span>
              </span>
              <textarea
                required
                rows={6}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="جزئیات درخواست، پیشنهاد یا پیام خود را بنویسید..."
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm leading-7 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0E11] text-[#0A0B0E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2DBDB6]"
              />
            </label>

            {feedback && (
              <div
                className={`p-3.5 rounded-lg border text-xs font-semibold flex items-center gap-2 ${
                  feedback.type === "success"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300"
                    : "bg-red-50 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300"
                }`}
              >
                {feedback.type === "success" && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                <span>{feedback.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#B1005D] hover:bg-[#8E004A] dark:bg-[#2DBDB6] dark:hover:bg-[#3BD1C9] text-white dark:text-[#090C0E] text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>{submitting ? "در حال ارسال پیام..." : "ارسال پیام"}</span>
            </button>
          </form>
        </div>

        {/* Direct Information Column */}
        <aside className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#F9FAFA] dark:bg-[#11151B] p-6 sm:p-7 space-y-5">
            <h2 className="text-base font-extrabold text-[#0A0B0E] dark:text-white">
              راه‌های ارتباط مستقیم
            </h2>

            <dl className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#B1005D] dark:text-[#3BD1C9] mt-1 shrink-0" />
                <div>
                  <dt className="text-xs text-neutral-500 dark:text-neutral-400">ایمیل رسمی تحریریه</dt>
                  <dd className="font-semibold text-[#0A0B0E] dark:text-white font-mono-tabular mt-0.5" dir="ltr">
                    {settings?.contactEmail || "info@viragostar.ir"}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#B1005D] dark:text-[#3BD1C9] mt-1 shrink-0" />
                <div>
                  <dt className="text-xs text-neutral-500 dark:text-neutral-400">تلفن دفتر مرکزی</dt>
                  <dd className="font-semibold text-[#0A0B0E] dark:text-white font-mono-tabular mt-0.5" dir="ltr">
                    {settings?.contactPhone || "021-88000000"}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-[#B1005D] dark:text-[#3BD1C9] mt-1 shrink-0" />
                <div>
                  <dt className="text-xs text-neutral-500 dark:text-neutral-400">ساعات پاسخ‌گویی</dt>
                  <dd className="font-medium text-[#0A0B0E] dark:text-white mt-0.5">
                    شنبه تا چهارشنبه · ۹:۰۰ تا ۱۷:۰۰
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#B1005D] dark:text-[#3BD1C9] mt-1 shrink-0" />
                <div>
                  <dt className="text-xs text-neutral-500 dark:text-neutral-400">نشانی دفتر تحریریه و انتشارات</dt>
                  <dd className="font-medium leading-7 text-[#0A0B0E] dark:text-white mt-0.5">
                    تهران، خیابان شهید بهشتی، محدوده سهروردی شمالی، ساختمان رسانه‌ای ویراگستر
                  </dd>
                </div>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#0B0E11] text-white p-6 sm:p-7 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#3BD1C9]">
              <Megaphone className="w-4 h-4" />
              <span>تبلیغات و اسپانسری</span>
            </div>
            <h3 className="text-base font-extrabold leading-snug">
              رزرو جایگاه بنر تبلیغاتی و رپورتاژ تخصصی
            </h3>
            <p className="text-xs leading-6 text-neutral-300">
              دو جایگاه بنر عریض در صفحه نخست، ویژه‌نامه‌های فصلنامه چاپی و گزارش‌های تخصصی مرکز داده و هوش مصنوعی آماده همکاری با برندهای حوزه فناوری است. در فرم روبه‌رو موضوع «سفارش تبلیغات و اسپانسری» را انتخاب کنید.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
