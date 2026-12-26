-- ============================================================================
-- Migration 010: توحيد النسختين (v1_all / v2_islamic)، تتبع المنصة،
-- تشجيع الأستاذ للتلاميذ، العدّ التنازلي للبكالوريا، وإشعار التحديثات (app_config)
-- إشراف الأستاذ شارف زكرياء
-- ============================================================================

-- 1. توسيع جدول مشاركات التلاميذ (student_submissions)
ALTER TABLE public.student_submissions
  ADD COLUMN IF NOT EXISTS app_edition text NOT NULL DEFAULT 'v1_all'
    CHECK (app_edition IN ('v1_all', 'v2_islamic')),
  ADD COLUMN IF NOT EXISTS source_platform text NOT NULL DEFAULT 'web'
    CHECK (source_platform IN ('telegram', 'android_apk', 'pwa', 'web')),
  ADD COLUMN IF NOT EXISTS teacher_encouragement text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS teacher_badge text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS encouraged_at timestamptz;

-- تصنيف الأرشيف السابق بدقة دون أي حذف أو تعديل على البيانات الأصلية
UPDATE public.student_submissions
SET source_platform = 'telegram'
WHERE source = 'telegram' AND source_platform = 'web';

CREATE INDEX IF NOT EXISTS idx_student_submissions_edition
  ON public.student_submissions (app_edition, submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_student_submissions_platform
  ON public.student_submissions (source_platform, submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_student_submissions_encouraged
  ON public.student_submissions (telegram_id, encouraged_at DESC)
  WHERE encouraged_at IS NOT NULL;

-- السماح للأستاذ المسؤول بتحديث المشاركات (لإضافة وسام وتعليق تشجيعي)
DROP POLICY IF EXISTS "student_submissions_admin_update" ON public.student_submissions;
CREATE POLICY "student_submissions_admin_update" ON public.student_submissions
  FOR UPDATE USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- عرض مصنّف للقراءة فقط لأرشيف مشاركات العلوم الإسلامية (النسخة 1 + النسخة 2)
CREATE OR REPLACE VIEW public.islamic_submissions_archive AS
SELECT
  id,
  student_name,
  telegram_id,
  telegram_username,
  class_group,
  subject,
  lesson_or_challenge,
  group_code,
  correct_count,
  total_questions,
  score_20,
  percentage,
  duration_sec,
  wrong_answers,
  is_perfect_score,
  source,
  app_edition,
  source_platform,
  teacher_encouragement,
  teacher_badge,
  encouraged_at,
  submitted_at
FROM public.student_submissions
WHERE subject = 'islamic'
ORDER BY submitted_at DESC;

-- 2. توسيع جدول الزيارات (platform_visits) وإضافة عرض موحّد (app_visits)
ALTER TABLE public.platform_visits
  ADD COLUMN IF NOT EXISTS app_edition text NOT NULL DEFAULT 'v1_all'
    CHECK (app_edition IN ('v1_all', 'v2_islamic')),
  ADD COLUMN IF NOT EXISTS source_platform text NOT NULL DEFAULT 'web'
    CHECK (source_platform IN ('telegram', 'android_apk', 'pwa', 'web'));

UPDATE public.platform_visits
SET source_platform = 'telegram'
WHERE source = 'telegram' AND source_platform = 'web';

CREATE INDEX IF NOT EXISTS idx_platform_visits_edition_platform
  ON public.platform_visits (app_edition, source_platform, visited_at DESC);

CREATE OR REPLACE VIEW public.app_visits AS
SELECT
  id,
  telegram_id,
  account_name,
  telegram_username,
  student_name,
  class_group,
  source,
  app_edition,
  source_platform,
  is_admin_visit,
  is_read,
  visited_at,
  last_seen_at
FROM public.platform_visits
ORDER BY visited_at DESC;

-- 3. جدول إعدادات المنصة الموحدة (العدّ التنازلي للبكالوريا + إشعار تحديثات التطبيق والـ APK)
CREATE TABLE IF NOT EXISTS public.app_config (
  config_key text PRIMARY KEY DEFAULT 'global',
  bac_exam_date timestamptz NOT NULL DEFAULT '2027-06-15T08:00:00+01:00',
  bac_exam_label text NOT NULL DEFAULT 'امتحان شهادة البكالوريا — دورة جوان 2027',
  latest_version text NOT NULL DEFAULT '1.1.0',
  v1_latest_version text NOT NULL DEFAULT '2.7.0',
  update_notes text NOT NULL DEFAULT 'العدّ التنازلي للبكالوريا، رسائل تشجيع الأستاذ شارف زكرياء، ومزامنة الأوفلاين.',
  apk_download_url text NOT NULL DEFAULT 'https://github.com/charefzakaria-png/islamic-secondary-app/releases/latest',
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.app_config (config_key)
VALUES ('global')
ON CONFLICT (config_key) DO NOTHING;

ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "app_config_public_read" ON public.app_config;
CREATE POLICY "app_config_public_read" ON public.app_config
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "app_config_admin_write" ON public.app_config;
CREATE POLICY "app_config_admin_write" ON public.app_config
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());
