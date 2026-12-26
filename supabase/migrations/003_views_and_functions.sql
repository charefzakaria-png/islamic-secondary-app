-- ============================================================================
-- Migration 003: العروض الآمنة (Views) وقاعدة التحقق من نصاب الأسئلة (≥ 20)
-- ============================================================================

-- 1. عرض عام لخيارات الأسئلة بدون عمود is_correct (للاستخدام الآمن أثناء الامتحان)
CREATE OR REPLACE VIEW public.student_options_public AS
SELECT
  o.id,
  o.question_id,
  o.option_key,
  o.option_text
FROM public.options o;

-- 2. عرض عام للوحة ترتيب المتفوقين:
--    - لا يكرر التلميذ بسبب تعدد المحاولات.
--    - يعتمد أفضل علامة لكل تلميذ في كل مجموعة قياسية + أفضل علامة عامة.
--    - يعرض عدد المحاولات منفصلًا ويخفي telegram_id.
CREATE OR REPLACE VIEW public.leaderboard_best_scores AS
WITH student_group_best AS (
  SELECT
    r.student_id,
    COALESCE(r.group_id::text, r.attempt_id::text) AS bucket_key,
    MAX(r.score_20) AS best_bucket_score
  FROM public.results r
  GROUP BY r.student_id, COALESCE(r.group_id::text, r.attempt_id::text)
),
bucket_totals AS (
  SELECT
    student_id,
    COUNT(*)::integer AS completed_exams_count,
    ROUND(AVG(best_bucket_score), 2) AS average_score_20,
    ROUND(SUM(best_bucket_score), 2) AS total_points
  FROM student_group_best
  GROUP BY student_id
),
attempt_totals AS (
  SELECT
    student_id,
    COUNT(*)::integer AS attempts_count,
    ROUND(MAX(score_20), 2) AS best_score_20,
    MIN(duration_sec)::integer AS best_duration_sec
  FROM public.results
  GROUP BY student_id
)
SELECT
  ROW_NUMBER() OVER (
    ORDER BY atot.best_score_20 DESC, bt.total_points DESC, bt.average_score_20 DESC, atot.best_duration_sec ASC
  )::integer AS rank,
  s.id AS student_id,
  s.full_name AS display_name,
  s.class_group,
  atot.attempts_count,
  bt.completed_exams_count,
  atot.best_score_20,
  bt.average_score_20,
  bt.total_points,
  atot.best_duration_sec
FROM public.students s
JOIN attempt_totals atot ON atot.student_id = s.id
JOIN bucket_totals bt ON bt.student_id = s.id;

-- 3. دالة تمنع نشر أي مجموعة قبل توفر 20 سؤالًا مكتملًا بـ 4 خيارات وتفسير
CREATE OR REPLACE FUNCTION public.enforce_min_questions_before_publish()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  complete_count integer;
BEGIN
  IF NEW.is_published = true AND (OLD IS NULL OR OLD.is_published = false) THEN
    SELECT COUNT(*) INTO complete_count
    FROM public.questions q
    WHERE q.group_id = NEW.id
      AND q.is_reviewed = true
      AND char_length(trim(q.explanation)) >= 5
      AND (SELECT COUNT(*) FROM public.options o WHERE o.question_id = q.id) = 4
      AND (SELECT COUNT(*) FROM public.options o WHERE o.question_id = q.id AND o.is_correct = true) = 1;

    IF complete_count < 20 THEN
      RAISE EXCEPTION 'لا يمكن نشر المجموعة قبل توفر 20 سؤالًا مكتملًا ومراجعًا على الأقل (الحالي: %)', complete_count;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_min_questions_publish ON public.exam_groups;
CREATE TRIGGER trg_enforce_min_questions_publish
  BEFORE INSERT OR UPDATE OF is_published ON public.exam_groups
  FOR EACH ROW EXECUTE FUNCTION public.enforce_min_questions_before_publish();

-- صلاحيات قراءة آمنة للعروض العامة فقط (بدون تعريض telegram_id أو is_correct)
REVOKE ALL ON public.student_options_public FROM PUBLIC;
GRANT SELECT ON public.student_options_public TO authenticated, service_role;
GRANT SELECT ON public.leaderboard_best_scores TO anon, authenticated, service_role;
