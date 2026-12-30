-- Upgrade script for existing Supabase Viragostar database
-- Run this once in Supabase Dashboard -> SQL Editor

ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS pdf_url text;

CREATE TABLE IF NOT EXISTS public.comments (
  id text PRIMARY KEY,
  article_id text NOT NULL,
  author_name text NOT NULL,
  author_email text NOT NULL DEFAULT '',
  body text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamp NOT NULL DEFAULT now()
);

ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read approved comments" ON public.comments;
CREATE POLICY "Public can read approved comments"
  ON public.comments FOR SELECT
  USING (status = 'approved');

CREATE TABLE IF NOT EXISTS public.ad_banners (
  id text PRIMARY KEY,
  slot text NOT NULL UNIQUE,
  label text NOT NULL DEFAULT '',
  title text NOT NULL DEFAULT '',
  subtitle text NOT NULL DEFAULT '',
  cta_label text NOT NULL DEFAULT 'مشاهده',
  link_url text NOT NULL DEFAULT '/contact',
  image text,
  active boolean NOT NULL DEFAULT true,
  updated_at timestamp NOT NULL DEFAULT now()
);

ALTER TABLE public.ad_banners ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read active ad banners" ON public.ad_banners;
CREATE POLICY "Public can read active ad banners"
  ON public.ad_banners FOR SELECT
  USING (active = true);

INSERT INTO public.ad_banners (id, slot, label, title, subtitle, cta_label, link_url, image, active)
VALUES
  (
    'banner-top-editorial',
    'top-editorial',
    'جایگاه تبلیغاتی ویژه',
    'زیرساخت ابری و دیتاسنترهای آماده هوش مصنوعی',
    'معرفی راهکارهای سازمانی، سرورهای پرتراکم و میزبانی ابری به تصمیم‌گیرندگان فناوری در ویراگستر.',
    'رزرو تبلیغ یا مشاوره',
    '/contact',
    '/src/assets/images/ad_banner_cloud_infra_1798656583408.jpg',
    true
  ),
  (
    'banner-mid-feed',
    'mid-feed',
    'حمایت و همکاری رسانه‌ای',
    'حضور برند شما در فصلنامه چاپی و رویدادهای تخصصی ویراگستر',
    'با بسته‌های اسپانسری شماره‌های فصلی و گزارش‌های ویژه، پیام خود را به مدیران ارشد فناوری برسانید.',
    'اطلاعات تبلیغات و تماس',
    '/contact',
    '/src/assets/images/ad_banner_executive_forum_1798656583154.jpg',
    true
  )
ON CONFLICT (slot) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id text PRIMARY KEY,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL DEFAULT '',
  subject text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'unread',
  created_at timestamp NOT NULL DEFAULT now()
);

ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

INSERT INTO storage.buckets (id, name, public)
VALUES ('viragostar-media', 'viragostar-media', true)
ON CONFLICT (id) DO NOTHING;

NOTIFY pgrst, 'reload schema';
