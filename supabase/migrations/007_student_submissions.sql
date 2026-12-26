-- ============================================================================
-- Migration 007: سجل مشاركات ونتائج التلاميذ المباشر للأستاذ شارف زكرياء
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.student_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_name text NOT NULL CHECK (char_length(trim(student_name)) > 0),
  telegram_id text NOT NULL DEFAULT '',
  telegram_username text NOT NULL DEFAULT '',
  class_group text NOT NULL DEFAULT '',
  subject text NOT NULL DEFAULT 'islamic' CHECK (subject IN ('islamic', 'history_geo')),
  lesson_or_challenge text NOT NULL,
  group_code text NOT NULL DEFAULT '',
  correct_count integer NOT NULL CHECK (correct_count >= 0),
  total_questions integer NOT NULL CHECK (total_questions > 0),
  score_20 numeric(5,2) NOT NULL DEFAULT 0,
  percentage integer NOT NULL DEFAULT 0 CHECK (percentage >= 0 AND percentage <= 100),
  duration_sec integer NOT NULL DEFAULT 0 CHECK (duration_sec >= 0),
  wrong_answers jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_perfect_score boolean NOT NULL DEFAULT false,
  source text NOT NULL DEFAULT 'web' CHECK (source IN ('telegram', 'web')),
  submitted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_student_submissions_submitted_at
  ON public.student_submissions (submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_student_submissions_subject
  ON public.student_submissions (subject);

CREATE INDEX IF NOT EXISTS idx_student_submissions_lesson
  ON public.student_submissions (lesson_or_challenge);

-- تفعيل سياسات أمان الصفوف (RLS):
-- يُسمح للتلاميذ بالإضافة (INSERT) فقط، وتُحصر القراءة (SELECT) والحذف (DELETE) بالأستاذ المسؤول فقط
ALTER TABLE public.student_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_submissions_student_insert" ON public.student_submissions;
CREATE POLICY "student_submissions_student_insert" ON public.student_submissions
  FOR INSERT TO anon, authenticated
  WITH CHECK (char_length(trim(student_name)) > 0 AND total_questions > 0);

DROP POLICY IF EXISTS "student_submissions_admin_select" ON public.student_submissions;
CREATE POLICY "student_submissions_admin_select" ON public.student_submissions
  FOR SELECT USING (public.is_platform_admin());

DROP POLICY IF EXISTS "student_submissions_admin_delete" ON public.student_submissions;
CREATE POLICY "student_submissions_admin_delete" ON public.student_submissions
  FOR DELETE USING (public.is_platform_admin());
