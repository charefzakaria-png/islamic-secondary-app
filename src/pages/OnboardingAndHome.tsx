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
import { INITIAL_EXAM_GROUPS } from '../data/groups';
import { ALL_INITIAL_QUESTIONS } from '../data/questions';
import { EDUCATIONAL_REELS } from '../data/reels';
import { TRAP_HUNTER_EXERCISES } from '../data/trapHunter';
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
          badge="التعليم الثانوي (1AS • 2AS • 3AS) • يعمل أوفلاين"
          title="منصة العلوم الإسلامية للتعليم الثانوي"
          subtitle="إشراف الأستاذ شارف زكرياء — دروس، مخططات تفاعلية، حوليات البكالوريا وتحديات ذكية للسنوات الثلاث"
        >
          <div className="mt-4 flex items-center justify-center gap-4">
            <img
              src="/logos/app-icon-512.png"
              alt="أيقونة منصة العلوم الإسلامية للتعليم الثانوي"
              className="w-20 h-20 rounded-2xl object-cover shadow-lg"
              style={{ border: '2px solid var(--border-gold)' }}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <img
              src="/logos/school-emblem.png"
              alt="شعار ثانوية الشهيد محمد الطاهر قدوري"
              className="w-20 h-20 rounded-2xl object-contain p-1.5 shadow-lg"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                border: '1px solid var(--border-gold)',
              }}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
          <p
            className="mt-3 text-xs font-semibold"
            style={{ color: 'var(--accent-gold-text)' }}
          >
            ثانوية الشهيد محمد الطاهر قدوري – عين التوتة، ولاية باتنة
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* 1. التحديات والاختبارات التفاعلية */}
          <GlassCard
            goldBorder
            onClick={() => navigate('groups')}
            className="p-3.5 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div
                className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--accent-islamic-soft)',
                  borderColor: 'var(--accent-islamic-border)',
                  color: 'var(--accent-islamic-text)',
                }}
              >
                <FileCheck2 className="w-5 h-5" />
              </div>
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                style={{
                  backgroundColor: 'var(--accent-islamic-soft)',
                  borderColor: 'var(--accent-islamic-border)',
                  color: 'var(--accent-islamic-text)',
                }}
              >
                {dynamicGroupCount} مجموعة • {dynamicQuestionCount} سؤالاً
              </span>
            </div>
            <div>
              <h4 className="font-display text-sm font-extrabold">
                التحديات والاختبارات التفاعلية
              </h4>
              <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                المجموعات التدريبية والاختبار المخصص الذكي مع التصحيح الفوري وشهادة PDF.
              </p>
            </div>
          </GlassCard>

          {/* 2. الدروس والملخصات المنظمة */}
          <GlassCard
            goldBorder
            onClick={() => navigate('islamic_lessons')}
            className="p-3.5 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div
                className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--accent-gold-soft)',
                  borderColor: 'var(--border-gold)',
                  color: 'var(--accent-gold-text)',
                }}
              >
                <BookOpen className="w-5 h-5" />
              </div>
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                style={{
                  backgroundColor: 'var(--accent-gold-soft)',
                  borderColor: 'var(--border-gold)',
                  color: 'var(--accent-gold-text)',
                }}
              >
                64 درساً • مخططات وPDF
              </span>
            </div>
            <div>
              <h4 className="font-display text-sm font-extrabold">
                الدروس والملخصات والمخططات
              </h4>
              <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                السنة 3 ثانوي (افتراضياً)، و2 ثانوي، و1 ثانوي مع مخططات تفاعلية وملخصات PDF.
              </p>
            </div>
          </GlassCard>

          {/* 3. بنك الفروض والاختبارات الفصلية */}
          <GlassCard
            onClick={() => navigate('islamic_term_exams')}
            className="p-3.5 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div
                className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--accent-info-soft)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent-info-text)',
                }}
              >
                <FileText className="w-5 h-5" />
              </div>
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                الفصل 1 • 2 • 3 بالحلول
              </span>
            </div>
            <div>
              <h4 className="font-display text-sm font-extrabold">
                بنك الفروض والاختبارات الفصلية
              </h4>
              <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                مواضيع فصلية نموذجية للسنوات الثلاث مع سلم التنقيط والحلول النموذجية.
              </p>
            </div>
          </GlassCard>

          {/* 4. حوليات ونماذج البكالوريا */}
          <GlassCard
            onClick={() => navigate('islamic_bac_annals')}
            className="p-3.5 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div
                className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--accent-gold-soft)',
                  borderColor: 'var(--border-gold)',
                  color: 'var(--accent-gold-text)',
                }}
              >
                <GraduationCap className="w-5 h-5" />
              </div>
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                style={{
                  backgroundColor: 'var(--accent-gold-soft)',
                  borderColor: 'var(--border-gold)',
                  color: 'var(--accent-gold-text)',
                }}
              >
                2015–2026 رسمي وتجريبي
              </span>
            </div>
            <div>
              <h4 className="font-display text-sm font-extrabold">
                حوليات ونماذج البكالوريا
              </h4>
              <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                صور مواضيع وحلول البكالوريا الرسمية والتجريبية بدقة كاملة مع التكبير والتحميل.
              </p>
            </div>
          </GlassCard>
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
          <GlassCard
            goldBorder
            onClick={() => navigate('reels')}
            className="p-3.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-1.5">
              <div
                className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--accent-gold-soft)',
                  borderColor: 'var(--border-gold)',
                  color: 'var(--accent-gold-text)',
                }}
              >
                <PlayCircle className="w-5 h-5" />
              </div>
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                style={{
                  backgroundColor: 'var(--accent-gold-soft)',
                  borderColor: 'var(--border-gold)',
                  color: 'var(--accent-gold-text)',
                }}
              >
                {EDUCATIONAL_REELS.length} بطاقة صوتية
              </span>
            </div>
            <div>
              <h4 className="font-display text-xs sm:text-sm font-extrabold">
                ريلز المراجعة السريعة
              </h4>
              <p className="text-[10px] sm:text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--text-secondary)' }}>
                تمرير عمودي وقراءة صوتية للآيات والأحكام والمنهجية
              </p>
            </div>
          </GlassCard>

          <GlassCard
            goldBorder
            onClick={() => navigate('duel')}
            className="p-3.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-1.5">
              <div
                className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--accent-islamic-soft)',
                  borderColor: 'var(--accent-islamic-border)',
                  color: 'var(--accent-islamic-text)',
                }}
              >
                <Swords className="w-5 h-5" />
              </div>
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                style={{
                  backgroundColor: 'var(--accent-islamic-soft)',
                  borderColor: 'var(--accent-islamic-border)',
                  color: 'var(--accent-islamic-text)',
                }}
              >
                1 ضد 1 مباشر
              </span>
            </div>
            <div>
              <h4 className="font-display text-xs sm:text-sm font-extrabold">
                المبارزة الثنائية
              </h4>
              <p className="text-[10px] sm:text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--text-secondary)' }}>
                تحدّ صديقك أو منافساً في العلوم الإسلامية
              </p>
            </div>
          </GlassCard>

          <GlassCard
            onClick={() => navigate('trap_hunter')}
            className="p-3.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-1.5">
              <div
                className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--warning-bg)',
                  borderColor: 'var(--warning-border)',
                  color: 'var(--warning-text)',
                }}
              >
                <ShieldAlert className="w-5 h-5" />
              </div>
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                style={{
                  backgroundColor: 'var(--accent-islamic-soft)',
                  borderColor: 'var(--accent-islamic-border)',
                  color: 'var(--accent-islamic-text)',
                }}
              >
                {TRAP_HUNTER_EXERCISES.length} فخاً
              </span>
            </div>
            <div>
              <h4 className="font-display text-xs sm:text-sm font-extrabold">
                صيد الفخاخ المنهجية
              </h4>
              <p className="text-[10px] sm:text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--text-secondary)' }}>
                اكتشف أخطاء البكالوريا الشائعة وتعلّم القاعدة
              </p>
            </div>
          </GlassCard>

          <GlassCard
            onClick={() => navigate('mistakes_bank')}
            className="p-3.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-1.5">
              <div
                className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: mistakesCount > 0 ? 'var(--error-bg)' : 'var(--success-bg)',
                  borderColor: mistakesCount > 0 ? 'var(--error-border)' : 'var(--success-border)',
                  color: mistakesCount > 0 ? 'var(--error-badge)' : 'var(--success-badge)',
                }}
              >
                <Brain className="w-5 h-5" />
              </div>
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                style={
                  mistakesCount > 0
                    ? {
                        backgroundColor: 'var(--error-bg)',
                        borderColor: 'var(--error-border)',
                        color: 'var(--error-badge)',
                      }
                    : {
                        backgroundColor: 'var(--success-bg)',
                        borderColor: 'var(--success-border)',
                        color: 'var(--success-badge)',
                      }
                }
              >
                {mistakesCount > 0 ? `${mistakesCount} خطأ` : 'نظيف ✓'}
              </span>
            </div>
            <div>
              <h4 className="font-display text-xs sm:text-sm font-extrabold">
                بنك أخطائي الذكي
              </h4>
              <p className="text-[10px] sm:text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--text-secondary)' }}>
                راجع أخطاءك السابقة حتى تتقنها مرتين متتاليتين
              </p>
            </div>
          </GlassCard>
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

          {featuredGroups.map((grp) => (
            <GlassCard
              key={grp.id}
              onClick={() => selectGroupForDetails(grp)}
              className="p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className="inline-block text-[11px] font-bold px-2 py-0.5 rounded-md mb-1 border"
                    style={{
                      backgroundColor: 'var(--accent-gold-soft)',
                      borderColor: 'var(--border-gold)',
                      color: 'var(--accent-gold-text)',
                    }}
                  >
                    {grp.code} • {grp.difficulty}
                  </span>
                  <h4 className="font-display text-sm font-bold">{grp.title}</h4>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    {grp.subtitle}
                  </p>
                </div>
                <div
                  className="text-left shrink-0 text-xs space-y-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <div className="flex items-center gap-1 justify-end">
                    <span>{grp.durationMin} د</span>
                    <Clock className="w-3.5 h-3.5" style={{ color: 'var(--accent-gold)' }} />
                  </div>
                  <div
                    className="text-[11px] font-bold"
                    style={{ color: 'var(--accent-islamic-text)' }}
                  >
                    {grp.questionCount} سؤالاً
                  </div>
                </div>
              </div>
            </GlassCard>
          ))}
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
  const [school, setSchool] = useState(
    student?.school || 'ثانوية الشهيد محمد الطاهر قدوري – عين التوتة',
  );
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
              المؤسسة التعليمية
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
