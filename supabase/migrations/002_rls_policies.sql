-- ============================================================================
-- Migration 002: سياسات الحماية Row Level Security (RLS)
-- المبدأ الأمني: عزل صلاحيات التلميذ عن الأستاذ، ومنع كشف الإجابات الصحيحة قبل التسليم.
-- ============================================================================

-- دوال مساعدة لاستخراج معرف المستخدم ودوره من JWT الصادر عن Edge Function
CREATE OR REPLACE FUNCTION public.current_student_id()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('request.jwt.claims', true)::jsonb ->> 'student_id', '')::uuid;
$$;

CREATE OR REPLACE FUNCTION public.current_telegram_id()
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('request.jwt.claims', true)::jsonb ->> 'telegram_id', '');
$$;

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users au
    WHERE au.telegram_id = public.current_telegram_id()
      AND au.is_active = true
  );
$$;

-- تفعيل RLS على جميع الجداول العشرة
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;

-- 1. students: التلميذ يقرأ ويحدّث ملفه فقط؛ الأستاذ يقرأ الجميع
DROP POLICY IF EXISTS "students_read_own" ON public.students;
CREATE POLICY "students_read_own" ON public.students
  FOR SELECT USING (id = public.current_student_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "students_update_own" ON public.students;
CREATE POLICY "students_update_own" ON public.students
  FOR UPDATE USING (id = public.current_student_id())
  WITH CHECK (id = public.current_student_id());

-- 2. admin_users: للأستاذ فقط (محظور على التلاميذ تمامًا)
DROP POLICY IF EXISTS "admin_users_admin_only" ON public.admin_users;
CREATE POLICY "admin_users_admin_only" ON public.admin_users
  FOR SELECT USING (public.is_platform_admin());

-- 3. exam_groups: المجموعات المنشورة متاحة للعرض العام، وكل المجموعات للأستاذ
DROP POLICY IF EXISTS "exam_groups_read_published" ON public.exam_groups;
CREATE POLICY "exam_groups_read_published" ON public.exam_groups
  FOR SELECT USING (is_published = true OR public.is_platform_admin());

DROP POLICY IF EXISTS "exam_groups_admin_write" ON public.exam_groups;
CREATE POLICY "exam_groups_admin_write" ON public.exam_groups
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- 4. exams: تابعة للمجموعات المنشورة أو للأستاذ
DROP POLICY IF EXISTS "exams_read_published" ON public.exams;
CREATE POLICY "exams_read_published" ON public.exams
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.exam_groups g
      WHERE g.id = exams.group_id AND (g.is_published = true OR public.is_platform_admin())
    )
  );

DROP POLICY IF EXISTS "exams_admin_write" ON public.exams;
CREATE POLICY "exams_admin_write" ON public.exams
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- 5. questions: التلميذ لا يقرأ التفسيرات مباشرة قبل التسليم؛ الوصول المباشر للأستاذ أو عبر دوال الخادم
DROP POLICY IF EXISTS "questions_admin_all" ON public.questions;
CREATE POLICY "questions_admin_all" ON public.questions
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "questions_read_after_submit" ON public.questions;
CREATE POLICY "questions_read_after_submit" ON public.questions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.attempts a
      WHERE a.student_id = public.current_student_id()
        AND a.status IN ('submitted', 'expired')
        AND questions.id = ANY(a.question_ids)
    )
  );

-- 6. options: حجب عمود is_correct نهائيًا عن التلميذ قبل انتهاء المحاولة
DROP POLICY IF EXISTS "options_admin_all" ON public.options;
CREATE POLICY "options_admin_all" ON public.options
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "options_read_after_submit" ON public.options;
CREATE POLICY "options_read_after_submit" ON public.options
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.attempts a
      WHERE a.student_id = public.current_student_id()
        AND a.status IN ('submitted', 'expired')
        AND options.question_id = ANY(a.question_ids)
    )
  );

-- 7. attempts: التلميذ يرى محاولاته فقط؛ الإنشاء والتسليم عبر Edge Functions (service_role)
DROP POLICY IF EXISTS "attempts_read_own" ON public.attempts;
CREATE POLICY "attempts_read_own" ON public.attempts
  FOR SELECT USING (student_id = public.current_student_id() OR public.is_platform_admin());

-- 8. answers: التلميذ يرى إجاباته فقط؛ لا يقرأ is_correct قبل التسليم
DROP POLICY IF EXISTS "answers_read_own" ON public.answers;
CREATE POLICY "answers_read_own" ON public.answers
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.attempts a
      WHERE a.id = answers.attempt_id
        AND (a.student_id = public.current_student_id() OR public.is_platform_admin())
    )
  );

-- 9. results: التلميذ يرى نتائجه فقط، والأستاذ يرى جميع النتائج
DROP POLICY IF EXISTS "results_read_own" ON public.results;
CREATE POLICY "results_read_own" ON public.results
  FOR SELECT USING (student_id = public.current_student_id() OR public.is_platform_admin());

-- 10. certificates: التلميذ يرى شهاداته فقط، والأستاذ يرى الجميع
DROP POLICY IF EXISTS "certificates_read_own" ON public.certificates;
CREATE POLICY "certificates_read_own" ON public.certificates
  FOR SELECT USING (student_id = public.current_student_id() OR public.is_platform_admin());
