-- ============================================================================
-- Migration 005: سجل وإشعارات زيارات المنصة (اطّلاع حصري للمشرف/المسؤول فقط)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.platform_visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id text NOT NULL,
  account_name text NOT NULL,
  telegram_username text NOT NULL DEFAULT '',
  student_name text NOT NULL DEFAULT '',
  class_group text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT 'telegram' CHECK (source IN ('telegram', 'web')),
  is_admin_visit boolean NOT NULL DEFAULT false,
  is_read boolean NOT NULL DEFAULT false,
  visited_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

-- فهارس محسّنة لعرض سجل الإشعارات الأحدث ومنع التكرار وعدّ غير المقروءة بسرعة
CREATE INDEX IF NOT EXISTS idx_platform_visits_visited_at
  ON public.platform_visits (visited_at DESC);

CREATE INDEX IF NOT EXISTS idx_platform_visits_telegram_visited
  ON public.platform_visits (telegram_id, visited_at DESC);

CREATE INDEX IF NOT EXISTS idx_platform_visits_unread
  ON public.platform_visits (visited_at DESC)
  WHERE is_read = false AND is_admin_visit = false;

-- تفعيل Row Level Security وعزل تام للصلاحيات (المسؤول فقط)
ALTER TABLE public.platform_visits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_visits_admin_select" ON public.platform_visits;
CREATE POLICY "platform_visits_admin_select" ON public.platform_visits
  FOR SELECT USING (public.is_platform_admin());

DROP POLICY IF EXISTS "platform_visits_admin_update" ON public.platform_visits;
CREATE POLICY "platform_visits_admin_update" ON public.platform_visits
  FOR UPDATE USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "platform_visits_admin_delete" ON public.platform_visits;
CREATE POLICY "platform_visits_admin_delete" ON public.platform_visits
  FOR DELETE USING (public.is_platform_admin());
