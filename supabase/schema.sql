-- Viragostar Magazine & Store Schema for Supabase (PostgreSQL)
-- Run this script in Supabase Dashboard -> SQL Editor

CREATE TABLE IF NOT EXISTS public.users (
  id serial PRIMARY KEY,
  uid text UNIQUE,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  role text NOT NULL DEFAULT 'editor',
  active boolean NOT NULL DEFAULT true,
  password_salt text NOT NULL DEFAULT '',
  password_hash text NOT NULL DEFAULT '',
  created_at timestamp NOT NULL DEFAULT now(),
  last_login_at timestamp
);

CREATE TABLE IF NOT EXISTS public.articles (
  id text PRIMARY KEY,
  title text NOT NULL,
  subtitle text NOT NULL DEFAULT '',
  category text NOT NULL,
  author text NOT NULL DEFAULT '',
  date text NOT NULL DEFAULT '',
  read_time text NOT NULL DEFAULT '۵ دقیقه',
  image text,
  image_caption text,
  pdf_url text,
  accent_tone text DEFAULT 'teal',
  featured boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'published',
  summary text NOT NULL DEFAULT '',
  key_takeaways jsonb NOT NULL DEFAULT '[]'::jsonb,
  content jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamp NOT NULL DEFAULT now()
);

ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS pdf_url text;

CREATE TABLE IF NOT EXISTS public.products (
  id text PRIMARY KEY,
  title text NOT NULL,
  author_or_maker text NOT NULL DEFAULT '',
  category text NOT NULL,
  category_label text NOT NULL DEFAULT '',
  price integer NOT NULL DEFAULT 0,
  old_price integer,
  stock integer NOT NULL DEFAULT 0,
  stock_label text NOT NULL DEFAULT 'ناموجود',
  image text,
  cover_variant text DEFAULT 'slate',
  cover_edition text,
  cover_subtitle text,
  synopsis text NOT NULL DEFAULT '',
  specs jsonb NOT NULL DEFAULT '[]'::jsonb,
  featured boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.orders (
  order_id text PRIMARY KEY,
  ref_id text NOT NULL DEFAULT '',
  gateway text NOT NULL DEFAULT 'zarinpal',
  subtotal integer NOT NULL DEFAULT 0,
  discount_code text NOT NULL DEFAULT '',
  discount_amount integer NOT NULL DEFAULT 0,
  shipping_cost integer NOT NULL DEFAULT 0,
  shipping_method text NOT NULL DEFAULT 'express',
  total_amount integer NOT NULL DEFAULT 0,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  customer jsonb NOT NULL,
  paid_at text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'awaiting_payment',
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.discount_codes (
  code text PRIMARY KEY,
  rate real NOT NULL DEFAULT 0.1,
  active boolean NOT NULL DEFAULT true,
  description text NOT NULL DEFAULT '',
  used_count integer NOT NULL DEFAULT 0,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  email text PRIMARY KEY,
  subscribed_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.site_settings (
  id integer PRIMARY KEY,
  site_title text NOT NULL,
  tagline text NOT NULL,
  announcement text NOT NULL DEFAULT '',
  free_shipping_threshold integer NOT NULL DEFAULT 1500000,
  express_shipping_cost integer NOT NULL DEFAULT 65000,
  courier_shipping_cost integer NOT NULL DEFAULT 95000,
  newsletter_enabled boolean NOT NULL DEFAULT true,
  contact_email text NOT NULL DEFAULT 'info@viragostar.ir',
  contact_phone text NOT NULL DEFAULT '۰۲۱-۸۸۵۰۴۱۲۰',
  footer_copyright text NOT NULL,
  updated_at timestamp NOT NULL DEFAULT now()
);

-- Ensure columns exist if an older site_settings table was already present
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS site_title text NOT NULL DEFAULT 'نشریه ویراگستر',
  ADD COLUMN IF NOT EXISTS tagline text NOT NULL DEFAULT 'نشریه فناوری، مرکز داده، مدیریت و فرهنگ',
  ADD COLUMN IF NOT EXISTS announcement text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS free_shipping_threshold integer NOT NULL DEFAULT 1500000,
  ADD COLUMN IF NOT EXISTS express_shipping_cost integer NOT NULL DEFAULT 65000,
  ADD COLUMN IF NOT EXISTS courier_shipping_cost integer NOT NULL DEFAULT 95000,
  ADD COLUMN IF NOT EXISTS newsletter_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS contact_email text NOT NULL DEFAULT 'info@viragostar.ir',
  ADD COLUMN IF NOT EXISTS contact_phone text NOT NULL DEFAULT '۰۲۱-۸۸۵۰۴۱۲۰',
  ADD COLUMN IF NOT EXISTS footer_copyright text NOT NULL DEFAULT '© ۱۴۰۵ نشریه ویراگستر. تمامی حقوق مادی و معنوی برای تحریریه و انتشارات ویراگستر محفوظ است.',
  ADD COLUMN IF NOT EXISTS updated_at timestamp NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id text PRIMARY KEY,
  actor_name text NOT NULL,
  actor_email text NOT NULL,
  actor_role text NOT NULL,
  action text NOT NULL,
  target text NOT NULL DEFAULT '',
  details text NOT NULL DEFAULT '',
  created_at timestamp NOT NULL DEFAULT now()
);

-- Enable Row Level Security on all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discount_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Public read-only access for published catalog content
DROP POLICY IF EXISTS "Public can read published articles" ON public.articles;
CREATE POLICY "Public can read published articles"
  ON public.articles FOR SELECT
  USING (status = 'published');

DROP POLICY IF EXISTS "Public can read active products" ON public.products;
CREATE POLICY "Public can read active products"
  ON public.products FOR SELECT
  USING (active = true);

DROP POLICY IF EXISTS "Public can read site settings" ON public.site_settings;
CREATE POLICY "Public can read site settings"
  ON public.site_settings FOR SELECT
  USING (true);

-- Seed default site settings and discount codes
INSERT INTO public.site_settings (
  id, site_title, tagline, announcement, free_shipping_threshold,
  express_shipping_cost, courier_shipping_cost, newsletter_enabled,
  contact_email, contact_phone, footer_copyright
) VALUES (
  1,
  'نشریه ویراگستر',
  'نشریه فناوری، مرکز داده، مدیریت و فرهنگ',
  '',
  1200000,
  55000,
  85000,
  true,
  'info@viragostar.ir',
  '021-88000000',
  '© ۱۴۰۵ نشریه ویراگستر. تمامی حقوق مادی و معنوی برای تحریریه و انتشارات ویراگستر محفوظ است.'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.discount_codes (code, rate, active, description, used_count)
VALUES
  ('VIRA10', 0.1, true, 'تخفیف ۱۰ درصدی خوانندگان ویراگستر', 0),
  ('KETAB15', 0.15, true, 'تخفیف ۱۵ درصدی خرید کتاب', 0)
ON CONFLICT (code) DO NOTHING;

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

-- Create public storage bucket for images and quarterly PDF files
INSERT INTO storage.buckets (id, name, public)
VALUES ('viragostar-media', 'viragostar-media', true)
ON CONFLICT (id) DO NOTHING;

-- Refresh PostgREST schema cache immediately
NOTIFY pgrst, 'reload schema';
