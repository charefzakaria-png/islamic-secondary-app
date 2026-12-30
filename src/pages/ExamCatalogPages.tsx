import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FileCheck2,
  Layers,
  Lock,
  Play,
  Search,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../app/AppContext';
import { useTheme } from '../app/ThemeContext';
import {
  ActionButton,
  GlassCard,
  IslamicArchBanner,
  StatusAlert,
} from '../components/GlassUI';
import { QuickStudentIdentityBar } from '../components/QuickStudentIdentityBar';
import { VisualPortalCard } from '../components/VisualPortalCard';
import type { ExamCategory, ExamGroup } from '../types';

export function getIslamicChallengePortalVisual(group: ExamGroup): {
  src: string;
  alt: string;
  accent: 'emerald' | 'gold' | 'amber' | 'indigo';
} {
  const code = (group.code || '').toUpperCase();
  if (
    group.category === 'comprehensive' ||
    group.category === 'simulation' ||
    group.category === 'challenge' ||
    group.category === 'applied' ||
    group.category === 'analytical'
  ) {
    return {
      src: '/images/portals/challenge-comprehensive.webp',
      alt: 'قبة الصخرة المشرفة — تحديات شاملة ونماذج بكالوريا في العلوم الإسلامية',
      accent: 'gold',
    };
  }
  if (/^G0[1-4]$/.test(code)) {
    return {
      src: '/images/portals/challenge-aqeedah.webp',
      alt: 'العمارة الإسلامية والمساجد — تحديات العقيدة والرسالات والعقل',
      accent: 'emerald',
    };
  }
  if (/^(G05|G08|G14|G15)$/.test(code)) {
    return {
      src: '/images/portals/challenge-quran.webp',
      alt: 'مخطوط قرآني مذهّب — تحديات المقاصد والمصادر والقيم القرآنية',
      accent: 'emerald',
    };
  }
  if (/^(G06|G07|G17|G18|G19)$/.test(code)) {
    return {
      src: '/images/portals/challenge-fiqh.webp',
      alt: 'جامع عقبة بن نافع بالقيروان — تحديات الفقه والعدالة والمعاملات والميراث',
      accent: 'amber',
    };
  }
  return {
    src: '/images/portals/challenge-society.webp',
    alt: 'عمارة إسلامية تراثية — تحديات الوقف والأسرة والعلاقات الاجتماعية وحجة الوداع',
    accent: 'gold',
  };
}

const CATEGORY_TABS: { id: 'all' | ExamCategory; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'lesson', label: 'دروس' },
  { id: 'comprehensive', label: 'شاملة' },
  { id: 'applied', label: 'تطبيقية' },
  { id: 'analytical', label: 'تحليلية' },
  { id: 'simulation', label: 'بكالوريا تجريبية' },
  { id: 'challenge', label: 'تحدي' },
];

// =========================================================
// الشاشة 4: مجموعات الاختبارات + الاختبار المخصص
// =========================================================
export const GroupsAndCustomScreen: React.FC = () => {
  const {
    groups,
    lessons,
    results,
    selectGroupForDetails,
    beginCustomExam,
    error,
    clearError,
  } = useApp();

  const [mode, setMode] = useState<'groups' | 'custom'>('groups');
  const [selectedCategory, setSelectedCategory] = useState<'all' | ExamCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLessons, setSelectedLessons] = useState<string[]>([]);
  const [startingCustom, setStartingCustom] = useState(false);
  const { playFeedback } = useTheme();

  const filteredGroups = useMemo(() => {
    return groups.filter((g) => {
      const matchCat = selectedCategory === 'all' || g.category === selectedCategory;
      const q = searchQuery.trim();
      const matchSearch =
        !q ||
        g.title.includes(q) ||
        g.subtitle.includes(q) ||
        g.code.toLowerCase().includes(q.toLowerCase()) ||
        g.lessons.some((l) => l.includes(q));
      return matchCat && matchSearch;
    });
  }, [groups, selectedCategory, searchQuery]);

  const bestScoreByGroup = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of results) {
      if (!r.groupId) continue;
      const prev = map.get(r.groupId);
      if (prev === undefined || r.score20 > prev) {
        map.set(r.groupId, r.score20);
      }
    }
    return map;
  }, [results]);

  const availablePoolCount = useMemo(() => {
    return lessons
      .filter((l) => selectedLessons.includes(l.lessonName))
      .reduce((sum, l) => sum + l.questionCount, 0);
  }, [lessons, selectedLessons]);

  const toggleLesson = (lessonName: string) => {
    setSelectedLessons((prev) =>
      prev.includes(lessonName)
        ? prev.filter((item) => item !== lessonName)
        : [...prev, lessonName],
    );
  };

  const handleLaunchCustom = async () => {
    setStartingCustom(true);
    try {
      await beginCustomExam(selectedLessons);
    } finally {
      setStartingCustom(false);
    }
  };

  return (
    <div className="space-y-4">
      {error && <StatusAlert type="error" message={error} onClose={clearError} />}

      <QuickStudentIdentityBar compact />

      {/* مفتاح التبديل بين المجموعات والاختبار المخصص */}
      <div
        className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl border"
        style={{
          backgroundColor: 'var(--bg-surface-subtle)',
          borderColor: 'var(--border-gold)',
        }}
      >
        <button
          onClick={() => {
            playFeedback('tap');
            setMode('groups');
          }}
          style={
            mode === 'groups'
              ? {
                  background: 'var(--btn-emerald-bg)',
                  color: 'var(--btn-emerald-text)',
                }
              : { color: 'var(--text-secondary)' }
          }
          className="tactile-press flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition shadow-sm"
        >
          <FileCheck2 className="w-4 h-4" />
          <span>المجموعات ({groups.length})</span>
        </button>

        <button
          onClick={() => {
            playFeedback('tap');
            setMode('custom');
          }}
          style={
            mode === 'custom'
              ? {
                  background: 'var(--btn-gold-bg)',
                  color: 'var(--btn-gold-text)',
                }
              : { color: 'var(--text-secondary)' }
          }
          className="tactile-press flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition shadow-sm"
        >
          <Sliders className="w-4 h-4" />
          <span>اختبار مخصص</span>
        </button>
      </div>

      {mode === 'groups' ? (
        <>
          {/* شريط البحث والتصفية */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search
                className="w-4 h-4 absolute right-3.5 top-3.5 pointer-events-none"
                style={{ color: 'var(--accent-gold)' }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم الدرس، الوحدة، أو رمز المجموعة (G01)..."
                className="glass-input w-full rounded-xl pr-10 pl-3.5 py-2.5 text-xs sm:text-sm"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {CATEGORY_TABS.map((tab) => {
                const active = selectedCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      playFeedback('tap');
                      setSelectedCategory(tab.id);
                    }}
                    style={
                      active
                        ? {
                            background: 'var(--btn-gold-bg)',
                            color: 'var(--btn-gold-text)',
                            borderColor: 'var(--border-gold)',
                          }
                        : {
                            backgroundColor: 'var(--bg-surface-subtle)',
                            color: 'var(--text-secondary)',
                            borderColor: 'var(--border-subtle)',
                          }
                    }
                    className="tactile-press shrink-0 rounded-full px-3 py-1 text-xs font-semibold border transition"
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* قائمة المجموعات — بطاقات مصوّرة بطابع إسلامي راقٍ */}
          <div className="space-y-3">
            {filteredGroups.map((grp) => {
              const best = bestScoreByGroup.get(grp.id);
              const visual = getIslamicChallengePortalVisual(grp);
              return (
                <VisualPortalCard
                  key={grp.id}
                  imageSrc={visual.src}
                  imageAlt={visual.alt}
                  accent={best !== undefined && best >= 15 ? 'gold' : visual.accent}
                  minHeightClass="min-h-[162px]"
                  icon={<FileCheck2 className="w-5 h-5" />}
                  badge={`${grp.code} • ${grp.difficulty}`}
                  secondaryBadge={
                    !grp.isOpen ? (
                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-bold border px-2 py-0.5 rounded-full backdrop-blur-md"
                        style={{
                          backgroundColor: 'rgba(127, 29, 29, 0.82)',
                          color: '#FECACA',
                          borderColor: 'rgba(248, 113, 113, 0.5)',
                        }}
                      >
                        <Lock className="w-3 h-3" />
                        مغلق
                      </span>
                    ) : best !== undefined ? (
                      <span
                        className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border backdrop-blur-md"
                        style={{
                          backgroundColor: 'rgba(6, 78, 59, 0.82)',
                          color: '#D1FAE5',
                          borderColor: 'rgba(52, 211, 153, 0.5)',
                        }}
                      >
                        أفضل نتيجة: {best}/20
                      </span>
                    ) : undefined
                  }
                  title={grp.title}
                  subtitle={grp.subtitle}
                  footerLeft={
                    <span className="inline-flex items-center gap-2">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{grp.durationMin} د</span>
                      </span>
                      <span>• {grp.questionCount} سؤالاً</span>
                    </span>
                  }
                  footerRight={
                    <span className="inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 border border-white/25 bg-white/10 backdrop-blur-md text-[11px] font-bold">
                      <Play className="w-3 h-3" />
                      <span>دخول التحدي</span>
                    </span>
                  }
                  onClick={() => selectGroupForDetails(grp)}
                />
              );
            })}

            {filteredGroups.length === 0 && (
              <GlassCard className="p-6 text-center text-xs">
                <span style={{ color: 'var(--text-secondary)' }}>
                  لا توجد مجموعات تطابق عبارة البحث الحالية.
                </span>
              </GlassCard>
            )}
          </div>
        </>
      ) : (
        /* منشئ الاختبار المخصص (20 سؤالاً) */
        <div className="space-y-4">
          <IslamicArchBanner
            badge="مراجعة موجهة حسب اختيارك"
            title="تصميم اختبار مخصص (20 سؤالاً)"
            subtitle="حدّد درساً واحداً أو عدة دروس من المقطع الأول، وسيولّد النظام اختباراً عشوائياً متوازناً من بنك الأسئلة المعتمد"
          />

          <GlassCard className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span
                className="text-xs font-bold"
                style={{ color: 'var(--accent-gold-text)' }}
              >
                اختر الدروس المستهدفة ({selectedLessons.length} محدد):
              </span>
              <button
                type="button"
                onClick={() => {
                  playFeedback('tap');
                  setSelectedLessons(
                    selectedLessons.length === lessons.length
                      ? []
                      : lessons.map((l) => l.lessonName),
                  );
                }}
                style={{ color: 'var(--accent-gold)' }}
                className="tactile-press text-xs hover:underline font-semibold"
              >
                {selectedLessons.length === lessons.length ? 'إلغاء الكل' : 'تحديد الكل'}
              </button>
            </div>

            <div className="space-y-2">
              {lessons.map((item) => {
                const checked = selectedLessons.includes(item.lessonName);
                return (
                  <div
                    key={item.lessonName}
                    onClick={() => {
                      playFeedback('tap');
                      toggleLesson(item.lessonName);
                    }}
                    style={
                      checked
                        ? {
                            backgroundColor: 'var(--accent-islamic-soft)',
                            borderColor: 'var(--accent-islamic-border)',
                            color: 'var(--text-primary)',
                          }
                        : {
                            backgroundColor: 'var(--bg-surface-subtle)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-secondary)',
                          }
                    }
                    className="tactile-press flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition"
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-5 h-5 rounded-md flex items-center justify-center border"
                        style={
                          checked
                            ? {
                                background: 'var(--btn-gold-bg)',
                                borderColor: 'var(--border-gold)',
                                color: 'var(--btn-gold-text)',
                              }
                            : { borderColor: 'var(--border-subtle)' }
                        }
                      >
                        {checked && <CheckCircle2 className="w-3.5 h-3.5" />}
                      </div>
                      <div>
                        <div
                          className="text-xs sm:text-sm font-semibold"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {item.lessonName}
                        </div>
                        {item.memoRef && (
                          <div
                            className="text-[11px]"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {item.memoRef}
                          </div>
                        )}
                      </div>
                    </div>
                    <span
                      className="text-[11px] font-semibold shrink-0"
                      style={{ color: 'var(--accent-gold-text)' }}
                    >
                      {item.questionCount} سؤال
                    </span>
                  </div>
                );
              })}
            </div>

            <div
              className="pt-2 border-t flex items-center justify-between text-xs"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <span>رصيد الأسئلة المتاح للاختيار:</span>
              <strong style={{ color: 'var(--accent-gold-text)' }}>
                {availablePoolCount} سؤال
              </strong>
            </div>

            <ActionButton
              variant="gold"
              fullWidth
              disabled={selectedLessons.length === 0 || startingCustom}
              onClick={handleLaunchCustom}
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {startingCustom
                  ? 'جاري تجهيز الأسئلة...'
                  : 'ابدأ الاختبار المخصص الآن (20 دقيقة)'}
              </span>
            </ActionButton>
          </GlassCard>
        </div>
      )}
    </div>
  );
};

// =========================================================
// الشاشة 5: تفاصيل الاختبار وتعليماته (Exam Details Screen)
// =========================================================
export const ExamDetailsScreen: React.FC = () => {
  const { selectedGroup, navigate, beginGroupExam, error, clearError } = useApp();
  const [starting, setStarting] = useState(false);

  if (!selectedGroup) {
    return (
      <GlassCard className="p-6 text-center space-y-3">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          لم يتم تحديد مجموعة اختبار بعد.
        </p>
        <ActionButton variant="emerald" onClick={() => navigate('groups')}>
          <span>العودة إلى قائمة الاختبارات</span>
        </ActionButton>
      </GlassCard>
    );
  }

  const handleStart = async () => {
    setStarting(true);
    try {
      await beginGroupExam(selectedGroup);
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="space-y-4">
      <button
        onClick={() => navigate('groups')}
        style={{ color: 'var(--accent-gold-text)' }}
        className="tactile-press inline-flex items-center gap-1.5 text-xs hover:underline font-bold"
      >
        <ArrowRight className="w-4 h-4" />
        <span>العودة إلى المجموعات</span>
      </button>

      {error && <StatusAlert type="error" message={error} onClose={clearError} />}

      <IslamicArchBanner
        badge={`${selectedGroup.code} • مستوى ${selectedGroup.difficulty}`}
        title={selectedGroup.title}
        subtitle={selectedGroup.subtitle}
        backgroundImage={getIslamicChallengePortalVisual(selectedGroup).src}
      />

      <QuickStudentIdentityBar />

      <GlassCard className="p-4 space-y-3">
        <p
          className="text-xs sm:text-sm leading-relaxed"
          style={{ color: 'var(--text-primary)' }}
        >
          {selectedGroup.description}
        </p>

        <div className="grid grid-cols-3 gap-2 pt-2">
          <div
            className="rounded-xl border p-2.5 text-center"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <Clock className="w-4 h-4 mx-auto mb-1" style={{ color: 'var(--accent-gold)' }} />
            <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
              {selectedGroup.durationMin} دقيقة
            </div>
            <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
              المدة المحددة
            </div>
          </div>

          <div
            className="rounded-xl border p-2.5 text-center"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <BookOpen
              className="w-4 h-4 mx-auto mb-1"
              style={{ color: 'var(--accent-islamic)' }}
            />
            <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
              {selectedGroup.questionCount} سؤالاً
            </div>
            <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
              اختيار من متعدد
            </div>
          </div>

          <div
            className="rounded-xl border p-2.5 text-center"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <Layers
              className="w-4 h-4 mx-auto mb-1"
              style={{ color: 'var(--accent-info-text)' }}
            />
            <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
              {selectedGroup.lessons.length || 1}
            </div>
            <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
              دروس مغطاة
            </div>
          </div>
        </div>

        {selectedGroup.lessons.length > 0 && (
          <div className="pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <h4
              className="text-xs font-bold mb-1.5"
              style={{ color: 'var(--accent-gold-text)' }}
            >
              الدروس المشمولة في هذا الاختبار:
            </h4>
            <ul className="space-y-1">
              {selectedGroup.lessons.map((lesson) => (
                <li
                  key={lesson}
                  className="text-xs flex items-center gap-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: 'var(--accent-gold)' }}
                  />
                  <span>{lesson}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </GlassCard>

      <GlassCard className="p-4 space-y-2">
        <h4
          className="font-display text-xs font-bold"
          style={{ color: 'var(--accent-gold-text)' }}
        >
          تعليمات قبل بدء المحاولة:
        </h4>
        <ul
          className="text-xs space-y-1.5 list-disc pr-4"
          style={{ color: 'var(--text-muted)' }}
        >
          <li>يُحتسب الوقت تنازلياً فور الضغط على زر البدء، وتُسلّم الإجابات تلقائياً عند انتهاء الوقت.</li>
          <li>تُحفظ إجابتك تلقائياً عند اختيار أي بديل (أ، ب، ج، د) ويمكنك التنقل بحرية بين الأسئلة قبل التسليم.</li>
          <li>بعد التسليم يظهر لك التصحيح النموذجي المفصّل مع المرجع والصفحة في المذكرة وشهادة النجاح.</li>
        </ul>
      </GlassCard>

      <ActionButton
        variant="gold"
        fullWidth
        disabled={!selectedGroup.isOpen || starting}
        onClick={handleStart}
      >
        <Play className="w-4 h-4" />
        <span>
          {!selectedGroup.isOpen
            ? 'هذا الاختبار مغلق حالياً من طرف الأستاذ'
            : starting
              ? 'جاري بدء الاختبار...'
              : 'ابدأ الاختبار الآن'}
        </span>
      </ActionButton>
    </div>
  );
};