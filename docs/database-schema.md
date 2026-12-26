# مخطط قاعدة البيانات والعلاقات (Supabase PostgreSQL)

## 1. الجداول العشرة والعلاقات

```
students (1) ──────< (N) attempts (N) >────── (1) exam_groups
   │                      │                         │
   │                      ▼                         ├──< (N) exams
   │                   answers                      └──< (N) questions ──< (N) options
   │                      │
   ▼                      ▼
certificates (1) ── (1) results
admin_users (جدول مستقل لصلاحيات الأستاذ المشرف)
```

| الجدول | الغرض | الأعمدة الرئيسية |
| :--- | :--- | :--- |
| `students` | ملفات التلاميذ المسجلين عبر Telegram | `id`, `telegram_id (UNIQUE)`, `full_name`, `class_group`, `school`, `created_at`, `updated_at` |
| `admin_users` | حسابات الأساتذة المشرفين (مفصولة عن `students`) | `id`, `telegram_id (UNIQUE)`, `full_name`, `role`, `is_active` |
| `exam_groups` | مجموعات الاختبارات (G01..G13 وما يُضاف لاحقًا) | `id`, `code (UNIQUE)`, `title`, `subtitle`, `description`, `category`, `difficulty`, `duration_min`, `sort_order`, `is_published`, `is_open` |
| `exams` | تعريفات الجلسات القياسية لكل مجموعة | `id`, `group_id (FK)`, `title`, `question_count`, `duration_min`, `passing_score`, `is_active` |
| `questions` | بنك الأسئلة التربوي المراجع | `id`, `code (UNIQUE)`, `group_id (FK)`, `lesson_name`, `question_type`, `question_text`, `difficulty`, `explanation`, `wrong_options_note`, `reference_source`, `page_number`, `is_reviewed` |
| `options` | الخيارات الأربعة لكل سؤال (`A`–`D`) | `id`, `question_id (FK)`, `option_key`, `option_text`, `is_correct` |
| `attempts` | محاولات الاختبار بمؤقت خادمي لا يُعاد ضبطه | `id`, `student_id (FK)`, `exam_id (FK)`, `group_id (FK)`, `is_custom`, `selected_lessons`, `question_ids`, `started_at`, `expires_at`, `submitted_at`, `status` |
| `answers` | إجابات التلميذ المحفوظة تلقائيًا أثناء الاختبار | `id`, `attempt_id (FK)`, `question_id (FK)`, `selected_option`, `is_correct`, `answered_at` |
| `results` | النتائج المعتمدة المحسوبة على الخادم فقط | `id`, `attempt_id (FK UNIQUE)`, `student_id (FK)`, `group_id (FK)`, `exam_title`, `score_20`, `correct_count`, `wrong_count`, `total_questions`, `percentage`, `duration_sec`, `weak_lessons` |
| `certificates` | سجل شهادات المشاركة والإنجاز الموثقة | `id`, `cert_code (UNIQUE)`, `result_id (FK UNIQUE)`, `student_id (FK)`, `issued_at` |

## 2. قرارات التصميم والأمان
- **توليد `exams` بالإضافة إلى `exam_groups`:** يسمح مستقبلًا بتعدد نماذج الاختبار داخل المجموعة الواحدة دون كسر البنية.
- **حجب `is_correct` عن الواجهة أثناء الاختبار:** جدول `options` محمي عبر RLS بحيث لا يقرأ التلميذ عمود `is_correct` مباشرة؛ بل تُقرأ الخيارات الآمنة عبر `student_options_public` View أو دالة الخادم `start-attempt`.
- **تخزين `expires_at` على الخادم:** يُحسب فور إنشاء المحاولة، وتسترجعه الواجهة عند إعادة التحميل، ولا يقبل `submit-attempt` التسليم بعد انقضاء المدة + هامش الشبكة (15 ثانية) إلا كـ `expired` محسوب على الإجابات المحفوظة مسبقًا.
- **ترتيب غير مكرر (`leaderboard_best_scores` View):** يحسب أعلى علامة لكل تلميذ في كل مجموعة قياسية مع عرض عدد محاولاته وإجمالي نقاطه دون كشف `telegram_id`.
