-- ============================================================================
-- Migration 004: دعم تعدد المواد (العلوم الإسلامية + التاريخ والجغرافيا) بشكل إضافي وآمن
-- ملاحظة: لا تُحذف أي بيانات قائمة؛ جميع السجلات السابقة تأخذ 'islamic' افتراضيًا.
-- ============================================================================

ALTER TABLE public.exam_groups
  ADD COLUMN IF NOT EXISTS subject text NOT NULL DEFAULT 'islamic';

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS subject text NOT NULL DEFAULT 'islamic';

ALTER TABLE public.attempts
  ADD COLUMN IF NOT EXISTS subject text NOT NULL DEFAULT 'islamic';

ALTER TABLE public.results
  ADD COLUMN IF NOT EXISTS subject text NOT NULL DEFAULT 'islamic';

ALTER TABLE public.certificates
  ADD COLUMN IF NOT EXISTS subject text NOT NULL DEFAULT 'islamic';

ALTER TABLE public.exam_groups
  DROP CONSTRAINT IF EXISTS exam_groups_category_check;

ALTER TABLE public.exam_groups
  ADD CONSTRAINT exam_groups_category_check CHECK (
    category IN (
      'lesson',
      'comprehensive',
      'applied',
      'analytical',
      'simulation',
      'challenge',
      'figures',
      'dates',
      'terms',
      'geo_economy'
    )
  );

CREATE INDEX IF NOT EXISTS idx_exam_groups_subject ON public.exam_groups(subject);
CREATE INDEX IF NOT EXISTS idx_questions_subject ON public.questions(subject);
CREATE INDEX IF NOT EXISTS idx_attempts_subject ON public.attempts(subject);
CREATE INDEX IF NOT EXISTS idx_results_subject ON public.results(subject);
CREATE INDEX IF NOT EXISTS idx_certificates_subject ON public.certificates(subject);
