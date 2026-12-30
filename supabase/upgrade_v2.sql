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

INSERT INTO storage.buckets (id, name, public)
VALUES ('viragostar-media', 'viragostar-media', true)
ON CONFLICT (id) DO NOTHING;

NOTIFY pgrst, 'reload schema';
