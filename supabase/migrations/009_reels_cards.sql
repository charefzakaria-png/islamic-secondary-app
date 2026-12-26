-- ============================================================================
-- Migration 009: إدارة بطاقات «ريلز المراجعة السريعة» والمزامنة الفورية مع التلاميذ
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.reels_cards (
  id text PRIMARY KEY,
  subject text NOT NULL DEFAULT 'islamic' CHECK (subject IN ('islamic', 'history_geo')),
  unit text NOT NULL,
  tag text NOT NULL DEFAULT 'مفتاح حفظ',
  title text NOT NULL CHECK (char_length(trim(title)) > 0),
  content text NOT NULL CHECK (char_length(trim(content)) > 0),
  evidence text NOT NULL DEFAULT '',
  tip text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  is_deleted boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 500,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reels_cards_subject_active
  ON public.reels_cards (subject, is_active, is_deleted, sort_order);

CREATE INDEX IF NOT EXISTS idx_reels_cards_unit
  ON public.reels_cards (unit);

-- تفعيل سياسات أمان الصفوف (RLS):
-- القراءة (SELECT) متاحة للتلاميذ للمزامنة الفورية، والكتابة والتعديل والحذف محصورة بالأستاذ المسؤول فقط
ALTER TABLE public.reels_cards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reels_cards_public_read" ON public.reels_cards;
CREATE POLICY "reels_cards_public_read" ON public.reels_cards
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "reels_cards_admin_insert" ON public.reels_cards;
CREATE POLICY "reels_cards_admin_insert" ON public.reels_cards
  FOR INSERT WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "reels_cards_admin_update" ON public.reels_cards;
CREATE POLICY "reels_cards_admin_update" ON public.reels_cards
  FOR UPDATE USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "reels_cards_admin_delete" ON public.reels_cards;
CREATE POLICY "reels_cards_admin_delete" ON public.reels_cards
  FOR DELETE USING (public.is_platform_admin());
