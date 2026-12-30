import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronLeft,
  Clock,
  FileCheck2,
  FileText,
  GraduationCap,
  Play,
  PlayCircle,
  RotateCcw,
  School,
  ShieldAlert,
  Sliders,
  Sparkles,
  Swords,
  Target,
  Trophy,
  User,
} from 'lucide-react';
import { useApp } from '../app/AppContext';
import {
  ActionButton,
  GlassCard,
  IslamicArchBanner,
  StatusAlert,
} from '../components/GlassUI';
import { ThemeControlsBar } from '../components/MicroInteractions';
import { BacCountdownCard } from '../components/BacCountdownCard';
import { ParentsDuaCard } from '../components/ParentsDuaCard';
import { SupervisorFooter } from '../components/RichIslamicContent';
import { TeacherEncouragementBanner } from '../components/TeacherEncouragementBanner';
import { VisualPortalCard } from '../components/VisualPortalCard';
import { getIslamicChallengePortalVisual } from '../utils/portalVisuals';
import { prefetchScreen } from '../utils/prefetch';
import { INITIAL_EXAM_GROUPS } from '../data/groups';
import { ALL_INITIAL_QUESTIONS } from '../data/questions';
import { EDUCATIONAL_REELS_COUNT, TRAP_HUNTER_COUNT } from '../data/catalogCounts';
import { getMistakesCount, subscribeMistakesBank } from '../services/mistakesBank';
import { getTelegramContext } from '../services/telegram';
import { getGradeAppreciation } from '../utils/formatters';

// =========================================================
// الشاشة 1: شاشة البداية (Splash Screen)
// =========================================================
export const SplashScreen: React.FC = () => {
  const { navigate, student, groups, loading, error, refreshPlatform } = useApp();
  const islamicGroupCount = groups.length || INITIAL_EXAM_GROUPS.length;
  const islamicQuestionCount =
    groups.length > 0
      ? Math.max(
          ALL_INITIAL_QUESTIONS.length,
          groups.reduce((sum, g) => sum + (g.questionCount || 0), 0),
        )
      : ALL_INITIAL_QUESTIONS.length;

  return (
    <div className="min-h-[88dvh] flex flex-col justify-between py-3 space-y-4">
      <div className="space-y-4">
        <ThemeControlsBar />

        <IslamicArchBanner
          backgroundImage="/images/portals/welcome-hero.webp"
          badge="التعليم الثانوي (1AS • 2AS • 3AS) • يعمل أوفلاين"
          title="منصة العلوم الإسلامية للتعليم الثانوي"
          subtitle="إشراف الأستاذ شارف زكرياء — دروس، مخططات تفاعلية، حوليات البكالوريا وتحديات ذكية للسنوات الثلاث"
        >
          <div className="mt-4 flex items-center justify-center">
            <img
              src="/logos/app-icon-512.png"
              alt="أيقونة منصة العلوم الإسلامية للتعليم الثانوي"
              className="w-20 h-20 rounded-2xl object-cover shadow-lg"
              style={{ border: '2px solid rgba(251, 191, 36, 0.7)' }}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
          <p className="mt-3 text-xs font-bold text-amber-200">
            إشراف الأستاذ شارف زكرياء • جميع ولايات الجزائر
          </p>
        </IslamicArchBanner>

        {error && (
          <div className="space-y-2">
            <StatusAlert type="error" message={error} />
            <ActionButton variant="outline" fullWidth onClick={refreshPlatform}>
              <RotateCcw className="w-4 h-4" />
              <span>إعادة محاولة الاتصال</span>
            </ActionButton>
          </div>
        )}

        <GlassCard className="p-4 space-y-3">
          <div className="flex items-start gap-3">
            <div
              className="p-2 rounded-xl border shrink-0"
              style={{
                backgroundColor: 'var(--accent-islamic-soft)',
                borderColor: 'var(--accent-islamic-border)',
                color: 'var(--accent-islamic-text)',
              }}
            >
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold">
                العلوم الإسلامية ({islamicGroupCount} مجموعة + اختبار مخصص)
              </h3>
              <p
                className="text-xs mt-0.5 leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                {islamicQuestionCount} سؤالاً منهجياً تغطي جميع وحدات السنة الثالثة ثانوي وفق المذهب المالكي مع تصحيح فوري وتفسير شرعي.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div
              className="p-2 rounded-xl border shrink-0"
              style={{
                backgroundColor: 'var(--accent-gold-soft)',
                borderColor: 'var(--border-gold)',
                color: 'var(--accent-gold-text)',
              }}
            >
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold">
                64 درساً (1، 2، 3 ثانوي) + مخططات تفاعلية وحوليات البكالوريا
              </h3>
              <p
                className="text-xs mt-0.5 leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                دروس مشكولة، مخططات بوضع اختبار الحفظ، ملخصات PDF، فروض فصلية، وبكالوريات 2015–2026 تعمل بدون إنترنت.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div
              className="p-2 rounded-xl border shrink-0"
              style={{
                backgroundColor: 'var(--accent-gold-soft)',
                borderColor: 'var(--border-gold)',
                color: 'var(--accent-gold-text)',
              }}
            >
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold">
                شهادات نجاح PDF ومزامنة تلقائية مع الأستاذ
              </h3>
              <p
                className="text-xs mt-0.5 leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                تُحفظ نتائجك أوفلاين وتُرسل للأستاذ شارف زكرياء تلقائياً فور توفر الإنترنت مع شهادة PDF فورية.
              </p>
            </div>
          </div>
        </GlassCard>

        <ParentsDuaCard compact />
      </div>

      <div className="pt-2 space-y-2.5">
        <ActionButton
          variant="gold"
          fullWidth
          disabled={loading}
          onClick={() => navigate(student ? 'home' : 'register')}
        >
          <Play className="w-4 h-4" />
          <span>
            {loading
              ? 'جاري تهيئة المنصة...'
              : student
                ? `متابعة الدراسة (${student.fullName})`
                : 'ابدأ رحلة التفوق في العلوم الإسلامية'}
          </span>
        </ActionButton>

        {!student && !loading && (
          <ActionButton
            variant="outline"
            fullWidth
            onClick={() => navigate('home')}
          >
            <span>استكشاف الدروس والأقسام أولاً</span>
          </ActionButton>
        )}
      </div>
    </div>
  );
};

// =========================================================
// الشاشة 2: الرئيسية الموحدة — منصة العلوم الإسلامية للتعليم الثانوي
// =========================================================
export const HomeScreen: React.FC = () => {
  const {
    student,
    stats,
    groups,
    results,
    navigate,
    selectGroupForDetails,
  } = useApp();
  const [mistakesCount, setMistakesCount] = useState(() => getMistakesCount());

  useEffect(() => {
    return subscribeMistakesBank(() => setMistakesCount(getMistakesCount()));
  }, []);

  const dynamicGroupCount = groups.length || INITIAL_EXAM_GROUPS.length;
  const dynamicQuestionCount =
    groups.length > 0
      ? Math.max(
          ALL_INITIAL_QUESTIONS.length,
          groups.reduce((sum, g) => sum + (g.questionCount || 0), 0),
        )
      : ALL_INITIAL_QUESTIONS.length;
  const featuredGroups = groups.slice(0, 4);

  return (
    <div className="space-y-4">
      <TeacherEncouragementBanner />

      <IslamicArchBanner
        backgroundImage="/images/portals/islamic-makkah.webp"
        badge={student ? `القسم: ${student.classGroup}` : 'منصة العلوم الإسلامية للتعليم الثانوي'}
        title={student ? `أهلاً بك، ${student.fullName}` : 'منصة العلوم الإسلامية للتعليم الثانوي'}
        subtitle="«وَقُل رَّبِّ زِدْنِي عِلْمًا» — إشراف الأستاذ شارف زكرياء | السنة 1، 2، و3 ثانوي"
      >
        {!student && (
          <div className="mt-3">
            <ActionButton variant="gold" onClick={() => navigate('register')}>
              <User className="w-4 h-4" />
              <span>سجّل اسمك وقسمك لإصدار الشهادات</span>
            </ActionButton>
          </div>
        )}
      </IslamicArchBanner>

      {/* العدّ التنازلي ليوم البكالوريا (قابل للتعديل من لوحة التحكم) */}
      <BacCountdownCard />

      {/* الأركان الأربعة الرئيسية لقسم العلوم الإسلامية */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3
            className="font-display text-sm sm:text-base font-bold"
            style={{ color: 'var(--accent-gold-text)' }}
          >
            أقسام العلوم الإسلامية
          </h3>
          <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            1 ثانوي • 2 ثانوي • 3 ثانوي
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* 1. التحديات والاختبارات التفاعلية */}
          <VisualPortalCard
            imageSrc="/images/portals/challenges-hub.webp"
            imageAlt="المسجد النبوي الشريف — التحديات والاختبارات التفاعلية"
            priority
            accent="emerald"
            minHeightClass="min-h-[176px]"
            icon={<FileCheck2 className="w-5 h-5" />}
            badge={`${dynamicGroupCount} مجموعة • ${dynamicQuestionCount} سؤالاً`}
            title="التحديات والاختبارات التفاعلية"
            description="المجموعات التدريبية والاختبار المخصص الذكي مع التصحيح الفوري وشهادة PDF."
            footerLeft="تحديات بطابع إسلامي"
            footerRight={
              <>
                <span>ابدأ الآن</span>
                <ChevronLeft className="w-4 h-4" />
              </>
            }
            onClick={() => navigate('groups')}
            onPrefetch={() => prefetchScreen('groups')}
          />

          {/* 2. الدروس والملخصات المنظمة */}
          <VisualPortalCard
            imageSrc="/images/portals/lessons-islamic-library.webp"
            imageAlt="مكتبة إسلامية تراثية — الدروس والملخصات والمخططات"
            priority
            accent="gold"
            minHeightClass="min-h-[176px]"
            icon={<BookOpen className="w-5 h-5" />}
            badge="64 درساً • مخططات وPDF وفيديو"
            title="الدروس والملخصات والمخططات"
            description="السنة 3 ثانوي (افتراضياً)، و2 ثانوي، و1 ثانوي مع ملخص سريع واستذكار وفيديو لكل درس."
            footerLeft="تعمل أوفلاين 100%"
            footerRight={
              <>
                <span>تصفح الدروس</span>
                <ChevronLeft className="w-4 h-4" />
              </>
            }
            onClick={() => navigate('islamic_lessons')}
            onPrefetch={() => prefetchScreen('islamic_lessons')}
          />

          {/* 3. بنك الفروض والاختبارات الفصلية */}
          <VisualPortalCard
            imageSrc="/images/portals/pdfs-hub.webp"
            imageAlt="بنك الفروض والاختبارات الفصلية"
            accent="emerald"
            minHeightClass="min-h-[168px]"
            icon={<FileText className="w-5 h-5" />}
            badge="الفصل 1 • 2 • 3 بالحلول"
            title="بنك الفروض والاختبارات الفصلية"
            description="مواضيع فصلية نموذجية للسنوات الثلاث مع سلم التنقيط والحلول النموذجية."
            footerRight={
              <>
                <span>استعراض المواضيع</span>
                <ChevronLeft className="w-4 h-4" />
              </>
            }
            onClick={() => navigate('islamic_term_exams')}
            onPrefetch={() => prefetchScreen('islamic_term_exams')}
          />

          {/* 4. حوليات ونماذج البكالوريا */}
          <VisualPortalCard
            imageSrc="/images/portals/bac-annals.webp"
            imageAlt="حوليات ونماذج البكالوريا الرسمية والتجريبية"
            accent="gold"
            minHeightClass="min-h-[168px]"
            icon={<GraduationCap className="w-5 h-5" />}
            badge="2015–2026 رسمي وتجريبي"
            title="حوليات ونماذج البكالوريا"
            description="صور مواضيع وحلول البكالوريا الرسمية والتجريبية بدقة كاملة مع التكبير والتحميل."
            footerRight={
              <>
                <span>عرض الحوليات</span>
                <ChevronLeft className="w-4 h-4" />
              </>
            }
            onClick={() => navigate('islamic_bac_annals')}
            onPrefetch={() => prefetchScreen('islamic_bac_annals')}
          />
        </div>
      </div>

      {/* أدوات التفوق التفاعلية الذكية */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3
            className="font-display text-sm sm:text-base font-bold"
            style={{ color: 'var(--accent-gold-text)' }}
          >
            أدوات المراجعة التفاعلية الذكية
          </h3>
          <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            إشراف الأستاذ شارف زكرياء
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <VisualPortalCard
            imageSrc="/images/portals/audio-reels.webp"
            imageAlt="ريلز المراجعة السريعة الصوتية"
            accent="gold"
            compact
            icon={<PlayCircle className="w-5 h-5" />}
            badge={`${EDUCATIONAL_REELS_COUNT} بطاقة صوتية`}
            title="ريلز المراجعة السريعة"
            description="تمرير عمودي وقراءة صوتية للآيات والأحكام والمنهجية"
            onClick={() => navigate('reels')}
            onPrefetch={() => prefetchScreen('reels')}
          />

          <VisualPortalCard
            imageSrc="/images/portals/duel-arena.webp"
            imageAlt="فارسين على جوادين — المبارزة الثنائية 1 ضد 1"
            accent="amber"
            compact
            icon={<Swords className="w-5 h-5" />}
            badge="1 ضد 1 مباشر"
            title="المبارزة الثنائية"
            description="تحدّ صديقك أو منافساً في العلوم الإسلامية"
            onClick={() => navigate('duel')}
            onPrefetch={() => prefetchScreen('duel')}
          />

          <VisualPortalCard
            imageSrc="/images/portals/traps-hunter.webp"
            imageAlt="تدريب صيد الفخاخ المنهجية"
            accent="amber"
            compact
            icon={<ShieldAlert className="w-5 h-5" />}
            badge={`${TRAP_HUNTER_COUNT} فخاً`}
            title="صيد الفخاخ المنهجية"
            description="اكتشف أخطاء البكالوريا الشائعة وتعلّم القاعدة"
            onClick={() => navigate('trap_hunter')}
            onPrefetch={() => prefetchScreen('trap_hunter')}
          />

          <VisualPortalCard
            imageSrc="/images/portals/mistakes-bank.webp"
            imageAlt="بنك أخطائي الذكي للمراجعة"
            accent={mistakesCount > 0 ? 'crimson' : 'emerald'}
            compact
            icon={<Brain className="w-5 h-5" />}
            badge={mistakesCount > 0 ? `${mistakesCount} خطأ` : 'نظيف ✓'}
            title="بنك أخطائي الذكي"
            description="راجع أخطاءك السابقة حتى تتقنها مرتين متتاليتين"
            onClick={() => navigate('mistakes_bank')}
            onPrefetch={() => prefetchScreen('mistakes_bank')}
          />
        </div>
      </div>

      {/* بطاقة دعاء للوالدين — صدقة جارية */}
      <ParentsDuaCard />

      {/* ملخص الأداء الشامل */}
      <div className="grid grid-cols-3 gap-2">
        <GlassCard className="p-3 text-center">
          <CheckCircle2
            className="w-4 h-4 mx-auto mb-1"
            style={{ color: 'var(--accent-islamic)' }}
          />
          <div className="font-display text-lg font-extrabold">{stats.completedExams}</div>
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            اختبار منجز
          </div>
        </GlassCard>

        <GlassCard className="p-3 text-center">
          <Target
            className="w-4 h-4 mx-auto mb-1"
            style={{ color: 'var(--accent-gold)' }}
          />
          <div
            className="font-display text-lg font-extrabold"
            style={{ color: 'var(--accent-gold-text)' }}
          >
            {stats.bestScore}
            <span className="text-[11px] font-normal">/20</span>
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            أفضل علامة
          </div>
        </GlassCard>

        <GlassCard className="p-3 text-center">
          <Trophy
            className="w-4 h-4 mx-auto mb-1"
            style={{ color: 'var(--accent-info-text)' }}
          />
          <div className="font-display text-lg font-extrabold">
            {stats.rank ? `#${stats.rank}` : '—'}
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            الترتيب العام
          </div>
        </GlassCard>
      </div>

      {/* أزرار الوصول السريع */}
      <div className="grid grid-cols-2 gap-2.5">
        <ActionButton variant="emerald" onClick={() => navigate('groups')}>
          <FileCheck2 className="w-4 h-4" />
          <span>مجموعات الاختبارات</span>
        </ActionButton>

        <ActionButton variant="gold" onClick={() => navigate('groups')}>
          <Sliders className="w-4 h-4" />
          <span>اختبار مخصص</span>
        </ActionButton>
      </div>

      {/* آخر محاولة منجزة */}
      {results.length > 0 && (
        <GlassCard goldBorder className="p-4">
          <div className="flex items-center justify-between mb-2">
            <span
              className="text-xs font-bold inline-flex items-center gap-1"
              style={{ color: 'var(--accent-gold-text)' }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>آخر محاولة منجزة</span>
            </span>
            <span
              className="text-[11px] px-2.5 py-0.5 rounded-full border font-bold"
              style={getGradeAppreciation(results[0].score20).badgeStyle}
            >
              {getGradeAppreciation(results[0].score20).label}
            </span>
          </div>
          <h3 className="font-display text-sm font-bold">{results[0].examTitle}</h3>
          <div
            className="mt-2 flex items-center justify-between text-xs"
            style={{ color: 'var(--text-secondary)' }}
          >
            <span>
              العلامة:{' '}
              <strong style={{ color: 'var(--accent-gold-text)' }}>
                {results[0].score20}/20
              </strong>{' '}
              ({results[0].correctCount}/{results[0].totalQuestions})
            </span>
            <button
              onClick={() => navigate('achievements')}
              style={{ color: 'var(--accent-gold-text)' }}
              className="hover:underline inline-flex items-center gap-0.5 font-bold"
            >
              <span>السجل الكامل</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        </GlassCard>
      )}

      {/* أبرز المجموعات التدريبية */}
      {featuredGroups.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold">
              المجموعات التدريبية ({dynamicGroupCount})
            </h3>
            <button
              onClick={() => navigate('groups')}
              style={{ color: 'var(--accent-gold-text)' }}
              className="text-xs font-bold hover:underline"
            >
              عرض الكل
            </button>
          </div>

          {featuredGroups.map((grp) => {
            const visual = getIslamicChallengePortalVisual(grp);
            return (
              <VisualPortalCard
                key={grp.id}
                imageSrc={visual.src}
                imageAlt={visual.alt}
                accent={visual.accent}
                minHeightClass="min-h-[144px]"
                icon={<FileCheck2 className="w-5 h-5" />}
                badge={`${grp.code} • ${grp.difficulty}`}
                title={grp.title}
                subtitle={grp.subtitle}
                footerLeft={
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{grp.durationMin} د • {grp.questionCount} سؤالاً</span>
                  </span>
                }
                footerRight={
                  <span className="inline-flex items-center gap-1 font-bold">
                    <span>ابدأ التحدي</span>
                    <ChevronLeft className="w-4 h-4" />
                  </span>
                }
                onClick={() => selectGroupForDetails(grp)}
              />
            );
          })}
        </div>
      )}

      <SupervisorFooter />
    </div>
  );
};

export const IslamicHomeScreen: React.FC = () => <HomeScreen />;

// =========================================================
// الشاشة 3: تسجيل بيانات التلميذ (Student Registration)
// =========================================================
const CLASS_OPTIONS = [
  '1 جذع مشترك علوم وتكنولوجيا',
  '1 جذع مشترك آداب',
  '2 علوم تجريبية',
  '2 رياضيات / تقني رياضي',
  '2 آداب وفلسفة / لغات / تسيير',
  '3 علوم تجريبية 1',
  '3 علوم تجريبية 2',
  '3 علوم تجريبية 3',
  '3 رياضيات',
  '3 تقني رياضي',
  '3 تسيير واقتصاد',
  '3 آداب وفلسفة',
  '3 لغات أجنبية',
  'مترشح حر — بكالوريا 2027',
];

export const RegisterScreen: React.FC = () => {
  const { student, submitStudentRegistration, navigate } = useApp();
  const tg = getTelegramContext();

  const [fullName, setFullName] = useState(
    student?.fullName || tg.suggestedName || '',
  );
  const [classGroup, setClassGroup] = useState(
    student?.classGroup || '3 علوم تجريبية 1',
  );
  const [school, setSchool] = useState(student?.school || '');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 3) {
      setFormError('يرجى إدخال الاسم واللقب الكامل (3 أحرف على الأقل) ليظهر في شهاداتك.');
      return;
    }
    try {
      setSaving(true);
      setFormError(null);
      await submitStudentRegistration({ fullName, classGroup, school });
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <IslamicArchBanner
        badge="ملف التلميذ الرسمي"
        title={student ? 'تحديث بيانات التلميذ' : 'تسجيل بيانات التلميذ'}
        subtitle="تُعتمد هذه البيانات في لوحة ترتيب المتفوقين وشهادات النجاح المستخرجة بصيغة PDF"
      />

      {formError && (
        <StatusAlert
          type="error"
          message={formError}
          onClose={() => setFormError(null)}
        />
      )}

      <GlassCard className="p-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              className="block text-xs font-bold mb-1.5"
              style={{ color: 'var(--accent-gold-text)' }}
            >
              الاسم واللقب الكامل *
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: بن علي محمد أمين"
                className="glass-input w-full rounded-xl px-3.5 py-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label
              className="block text-xs font-bold mb-1.5"
              style={{ color: 'var(--accent-gold-text)' }}
            >
              الشعبة والقسم *
            </label>
            <select
              value={classGroup}
              onChange={(e) => setClassGroup(e.target.value)}
              className="glass-input w-full rounded-xl px-3.5 py-3 text-sm"
            >
              {CLASS_OPTIONS.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              className="block text-xs font-bold mb-1.5"
              style={{ color: 'var(--accent-gold-text)' }}
            >
              اسم الثانوية / المؤسسة التعليمية (اختياري)
            </label>
            <div className="relative flex items-center">
              <School
                className="w-4 h-4 absolute right-3.5 pointer-events-none"
                style={{ color: 'var(--accent-gold)' }}
              />
              <input
                type="text"
                value={school}
                onChange={(e) => setSchool(e.target.value)}
                placeholder="اكتب اسم ثانويّتك (اختياري)"
                className="glass-input w-full rounded-xl pr-10 pl-3.5 py-3 text-sm"
              />
            </div>
          </div>

          <div className="pt-2 space-y-2">
            <ActionButton type="submit" variant="gold" fullWidth disabled={saving}>
              <CheckCircle2 className="w-4 h-4" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ البيانات والمتابعة'}</span>
            </ActionButton>

            {student && (
              <ActionButton
                type="button"
                variant="outline"
                fullWidth
                onClick={() => navigate('home')}
              >
                <span>إلغاء والعودة للرئيسية</span>
              </ActionButton>
            )}
          </div>
        </form>
      </GlassCard>
    </div>
  );
};
