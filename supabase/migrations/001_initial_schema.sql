-- ============================================================================
-- Migration 001: البنية الأساسية الآمنة لقاعدة بيانات منصة الأستاذ شارف زكرياء
-- Bac Sciences Islamiques 2027 — ثانوية الشهيد محمد الطاهر قدوري
-- ملاحظة: استخدام IF NOT EXISTS لضمان الأمان وعدم حذف أي بيانات قائمة.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. جدول التلاميذ
CREATE TABLE IF NOT EXISTS public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id text NOT NULL UNIQUE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  class_group text NOT NULL DEFAULT '3 علوم تجريبية 1',
  school text NOT NULL DEFAULT 'ثانوية الشهيد محمد الطاهر قدوري',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. جدول الأساتذة والمشرفين (مفصول تمامًا عن جدول التلاميذ)
CREATE TABLE IF NOT EXISTS public.admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id text NOT NULL UNIQUE,
  full_name text NOT NULL,
  role text NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'super_admin')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. جدول مجموعات الاختبارات
CREATE TABLE IF NOT EXISTS public.exam_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  title text NOT NULL,
  subtitle text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'lesson' CHECK (
    category IN ('lesson', 'comprehensive', 'applied', 'analytical', 'simulation', 'challenge')
  ),
  difficulty text NOT NULL DEFAULT 'متوسط' CHECK (difficulty IN ('سهل', 'متوسط', 'متقدم', 'تحدي')),
  duration_min integer NOT NULL DEFAULT 20 CHECK (duration_min BETWEEN 5 AND 180),
  sort_order integer NOT NULL DEFAULT 1,
  is_published boolean NOT NULL DEFAULT false,
  is_open boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. جدول الاختبارات القياسية المرتبط بالمجموعات
CREATE TABLE IF NOT EXISTS public.exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.exam_groups(id) ON DELETE CASCADE,
  title text NOT NULL,
  question_count integer NOT NULL DEFAULT 20 CHECK (question_count >= 1),
  duration_min integer NOT NULL DEFAULT 20 CHECK (duration_min BETWEEN 5 AND 180),
  passing_score numeric(5,2) NOT NULL DEFAULT 10.00,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, title)
);

-- 5. جدول بنك الأسئلة
CREATE TABLE IF NOT EXISTS public.questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  group_id uuid NOT NULL REFERENCES public.exam_groups(id) ON DELETE CASCADE,
  lesson_name text NOT NULL,
  question_type text NOT NULL DEFAULT 'فهم واستيعاب',
  question_text text NOT NULL CHECK (char_length(trim(question_text)) >= 5),
  difficulty text NOT NULL DEFAULT 'متوسط' CHECK (difficulty IN ('سهل', 'متوسط', 'متقدم', 'تحدي')),
  explanation text NOT NULL CHECK (char_length(trim(explanation)) >= 5),
  wrong_options_note text NOT NULL DEFAULT '',
  reference_source text NOT NULL DEFAULT 'مذكرات السنة الثالثة ثانوي – المقطع الأول',
  page_number text NOT NULL DEFAULT '',
  is_reviewed boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. جدول خيارات الأسئلة (أ، ب، ج، د)
CREATE TABLE IF NOT EXISTS public.options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  option_key text NOT NULL CHECK (option_key IN ('A', 'B', 'C', 'D')),
  option_text text NOT NULL CHECK (char_length(trim(option_text)) >= 1),
  is_correct boolean NOT NULL DEFAULT false,
  UNIQUE (question_id, option_key)
);

-- 7. جدول المحاولات (يدعم الاختبارات القياسية والمخصصة بمؤقت خادمي)
CREATE TABLE IF NOT EXISTS public.attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  exam_id uuid REFERENCES public.exams(id) ON DELETE SET NULL,
  group_id uuid REFERENCES public.exam_groups(id) ON DELETE SET NULL,
  exam_title text NOT NULL,
  is_custom boolean NOT NULL DEFAULT false,
  selected_lessons text[] NOT NULL DEFAULT '{}',
  question_ids uuid[] NOT NULL DEFAULT '{}',
  started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  submitted_at timestamptz,
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'expired'))
);

-- 8. جدول إجابات التلميذ (حفظ تلقائي أثناء الاختبار)
CREATE TABLE IF NOT EXISTS public.answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES public.attempts(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  selected_option text CHECK (selected_option IN ('A', 'B', 'C', 'D')),
  is_correct boolean,
  answered_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (attempt_id, question_id)
);

-- 9. جدول النتائج المعتمدة (يُنشأ من الخادم فقط بعد التصحيح)
CREATE TABLE IF NOT EXISTS public.results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL UNIQUE REFERENCES public.attempts(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  group_id uuid REFERENCES public.exam_groups(id) ON DELETE SET NULL,
  exam_title text NOT NULL,
  score_20 numeric(5,2) NOT NULL CHECK (score_20 BETWEEN 0 AND 20),
  correct_count integer NOT NULL DEFAULT 0,
  wrong_count integer NOT NULL DEFAULT 0,
  total_questions integer NOT NULL DEFAULT 20,
  percentage numeric(5,2) NOT NULL DEFAULT 0,
  duration_sec integer NOT NULL DEFAULT 0,
  weak_lessons jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 10. جدول شهادات المشاركة والإنجاز
CREATE TABLE IF NOT EXISTS public.certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cert_code text NOT NULL UNIQUE,
  result_id uuid NOT NULL UNIQUE REFERENCES public.results(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  issued_at timestamptz NOT NULL DEFAULT now()
);

-- الفهارس لتسريع الاستعلامات
CREATE INDEX IF NOT EXISTS idx_questions_group_id ON public.questions(group_id);
CREATE INDEX IF NOT EXISTS idx_questions_lesson_name ON public.questions(lesson_name);
CREATE INDEX IF NOT EXISTS idx_options_question_id ON public.options(question_id);
CREATE INDEX IF NOT EXISTS idx_attempts_student_id ON public.attempts(student_id);
CREATE INDEX IF NOT EXISTS idx_attempts_status ON public.attempts(status);
CREATE INDEX IF NOT EXISTS idx_answers_attempt_id ON public.answers(attempt_id);
CREATE INDEX IF NOT EXISTS idx_results_student_id ON public.results(student_id);
CREATE INDEX IF NOT EXISTS idx_results_group_id ON public.results(group_id);
CREATE INDEX IF NOT EXISTS idx_certificates_student_id ON public.certificates(student_id);

-- دالة تحديث updated_at تلقائيًا
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_students_updated_at ON public.students;
CREATE TRIGGER trg_students_updated_at
  BEFORE UPDATE ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_exam_groups_updated_at ON public.exam_groups;
CREATE TRIGGER trg_exam_groups_updated_at
  BEFORE UPDATE ON public.exam_groups
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_questions_updated_at ON public.questions;
CREATE TRIGGER trg_questions_updated_at
  BEFORE UPDATE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
