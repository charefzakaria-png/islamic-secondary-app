-- ============================================================================
-- Migration 011: جدول الأسرار الإدارية (admin_secrets) + دوال RPC المحمية
-- ملاحظة أمنية: جدول admin_secrets مغلق تماماً عبر RLS (لا سياسات قراءة للعموم)
-- ============================================================================

-- 1. جدول سري لحفظ الرمز (مغلق تماماً أمام الجميع عبر RLS)
CREATE TABLE IF NOT EXISTS public.admin_secrets (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_secrets ENABLE ROW LEVEL SECURITY;

-- ملاحظة أمنية: لا يُحفظ الرمز السري الحقيقي داخل Git؛ يتم ضبطه مباشرة من Supabase SQL Editor عبر:
-- INSERT INTO public.admin_secrets (key, value) VALUES ('admin_pin', '<YOUR_SECRET_PIN>')
-- ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();

-- 2. دالة مساعدة داخلية للتحقق من الرمز السري (غير متاحة للاستدعاء المباشر من المتصفح)
CREATE OR REPLACE FUNCTION public._verify_admin_pin(input_pin text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  stored_pin text;
BEGIN
  SELECT value INTO stored_pin FROM public.admin_secrets WHERE key = 'admin_pin';
  IF stored_pin IS NULL OR input_pin IS NULL OR trim(input_pin) <> trim(stored_pin) THEN
    RAISE EXCEPTION 'الرمز السري غير صحيح (Unauthorized)';
  END IF;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public._verify_admin_pin(text) FROM PUBLIC, anon, authenticated;

-- 3. دالة RPC لإرسال التشجيع والوسام للتلميذ
CREATE OR REPLACE FUNCTION public.admin_encourage_student(
  p_pin text,
  p_submission_id uuid,
  p_encouragement text,
  p_badge text DEFAULT 'أحسنت يا بطل 🏆'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public._verify_admin_pin(p_pin);

  UPDATE public.student_submissions
  SET
    teacher_encouragement = COALESCE(trim(p_encouragement), ''),
    teacher_badge = COALESCE(trim(p_badge), ''),
    encouraged_at = now()
  WHERE id = p_submission_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'لم يتم العثور على مشاركة التلميذ';
  END IF;

  RETURN jsonb_build_object('success', true, 'message', 'تم إرسال التشجيع بنجاح');
END;
$$;

-- 4. دالة RPC لتعديل العدّ التنازلي وإعدادات التحديث (متوافقة مع العمود config_key في app_config)
CREATE OR REPLACE FUNCTION public.admin_update_app_config(
  p_pin text,
  p_edition_id text,
  p_bac_exam_date timestamptz,
  p_latest_version text,
  p_update_notes text DEFAULT '',
  p_apk_download_url text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public._verify_admin_pin(p_pin);

  IF p_edition_id = 'v1_all' THEN
    INSERT INTO public.app_config (
      config_key, bac_exam_date, v1_latest_version, update_notes, apk_download_url, updated_at
    )
    VALUES (
      'global', p_bac_exam_date, p_latest_version, COALESCE(p_update_notes, ''),
      NULLIF(trim(COALESCE(p_apk_download_url, '')), ''), now()
    )
    ON CONFLICT (config_key) DO UPDATE SET
      bac_exam_date = EXCLUDED.bac_exam_date,
      v1_latest_version = EXCLUDED.v1_latest_version,
      update_notes = EXCLUDED.update_notes,
      apk_download_url = COALESCE(NULLIF(trim(COALESCE(p_apk_download_url, '')), ''), public.app_config.apk_download_url),
      updated_at = now();
  ELSE
    INSERT INTO public.app_config (
      config_key, bac_exam_date, latest_version, update_notes, apk_download_url, updated_at
    )
    VALUES (
      'global', p_bac_exam_date, p_latest_version, COALESCE(p_update_notes, ''),
      COALESCE(NULLIF(trim(COALESCE(p_apk_download_url, '')), ''), 'https://github.com/charefzakaria-png/islamic-secondary-app/releases/latest'),
      now()
    )
    ON CONFLICT (config_key) DO UPDATE SET
      bac_exam_date = EXCLUDED.bac_exam_date,
      latest_version = EXCLUDED.latest_version,
      update_notes = EXCLUDED.update_notes,
      apk_download_url = COALESCE(NULLIF(trim(COALESCE(p_apk_download_url, '')), ''), public.app_config.apk_download_url),
      updated_at = now();
  END IF;

  RETURN jsonb_build_object('success', true, 'message', 'تم تحديث إعدادات التطبيق والعد التنازلي بنجاح');
END;
$$;

-- 5. دالة RPC لحذف مشاركة + قراءة إحصائيات الزوار حسب النسخة والمنصة
CREATE OR REPLACE FUNCTION public.admin_delete_submission(
  p_pin text,
  p_submission_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public._verify_admin_pin(p_pin);

  DELETE FROM public.student_submissions WHERE id = p_submission_id;
  RETURN jsonb_build_object('success', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_get_visits_stats(p_pin text)
RETURNS TABLE (
  app_edition text,
  source_platform text,
  total_visits bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public._verify_admin_pin(p_pin);

  RETURN QUERY
  SELECT v.app_edition, v.source_platform, COUNT(*)::bigint AS total_visits
  FROM public.app_visits v
  WHERE v.is_admin_visit = false
  GROUP BY v.app_edition, v.source_platform;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_encourage_student(text, uuid, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_app_config(text, text, timestamptz, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_submission(text, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_visits_stats(text) TO anon, authenticated;
