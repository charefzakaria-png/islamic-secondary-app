-- ============================================================================
-- Migration 006: إدارة الدروس والمخططات الذهنية من لوحة التحكم + المزامنة الفورية
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.curriculum_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  level smallint NOT NULL CHECK (level IN (1, 2, 3)),
  lesson_id integer NOT NULL,
  action text NOT NULL DEFAULT 'upsert' CHECK (action IN ('upsert', 'delete')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (level, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_curriculum_overrides_level_lesson
  ON public.curriculum_overrides (level, lesson_id);

CREATE INDEX IF NOT EXISTS idx_curriculum_overrides_updated_at
  ON public.curriculum_overrides (updated_at DESC);

-- تفعيل RLS: القراءة متاحة للتلاميذ للمزامنة الفورية، والكتابة محصورة بالمسؤول فقط
ALTER TABLE public.curriculum_overrides ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "curriculum_overrides_public_read" ON public.curriculum_overrides;
CREATE POLICY "curriculum_overrides_public_read" ON public.curriculum_overrides
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "curriculum_overrides_admin_insert" ON public.curriculum_overrides;
CREATE POLICY "curriculum_overrides_admin_insert" ON public.curriculum_overrides
  FOR INSERT WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "curriculum_overrides_admin_update" ON public.curriculum_overrides;
CREATE POLICY "curriculum_overrides_admin_update" ON public.curriculum_overrides
  FOR UPDATE USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "curriculum_overrides_admin_delete" ON public.curriculum_overrides;
CREATE POLICY "curriculum_overrides_admin_delete" ON public.curriculum_overrides
  FOR DELETE USING (public.is_platform_admin());

-- حاوية تخزين صور المخططات الذهنية المرفوعة من لوحة الأستاذ (قراءة عامة فقط، الرفع عبر admin-api)
INSERT INTO storage.buckets (id, name, public)
VALUES ('islamic-mindmaps', 'islamic-mindmaps', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "islamic_mindmaps_public_read" ON storage.objects;
CREATE POLICY "islamic_mindmaps_public_read" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'islamic-mindmaps');
