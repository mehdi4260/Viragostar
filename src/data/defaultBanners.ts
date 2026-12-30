import type { AdBanner } from "../types.ts";

export const DEFAULT_AD_BANNERS: AdBanner[] = [
  {
    id: "banner-top-editorial",
    slot: "top-editorial",
    label: "جایگاه تبلیغاتی ویژه",
    title: "زیرساخت ابری و دیتاسنترهای آماده هوش مصنوعی",
    subtitle: "معرفی راهکارهای سازمانی، سرورهای پرتراکم و میزبانی ابری به تصمیم‌گیرندگان فناوری در ویراگستر.",
    ctaLabel: "رزرو تبلیغ یا مشاوره",
    linkUrl: "/contact",
    image: "/src/assets/images/ad_banner_cloud_infra_1798656583408.jpg",
    active: true,
  },
  {
    id: "banner-mid-feed",
    slot: "mid-feed",
    label: "حمایت و همکاری رسانه‌ای",
    title: "حضور برند شما در فصلنامه چاپی و رویدادهای تخصصی ویراگستر",
    subtitle: "با بسته‌های اسپانسری شماره‌های فصلی و گزارش‌های ویژه، پیام خود را به مدیران ارشد فناوری برسانید.",
    ctaLabel: "اطلاعات تبلیغات و تماس",
    linkUrl: "/contact",
    image: "/src/assets/images/ad_banner_executive_forum_1798656583154.jpg",
    active: true,
  },
];
