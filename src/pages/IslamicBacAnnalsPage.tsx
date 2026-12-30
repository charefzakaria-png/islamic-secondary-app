import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Images,
  Lightbulb,
  Loader2,
  MapPin,
  ScrollText,
  Search,
  Sparkles,
  ZoomIn,
} from 'lucide-react';
import { useApp } from '../app/AppContext';
import { useTheme } from '../app/ThemeContext';
import { ActionButton, GlassCard, IslamicArchBanner } from '../components/GlassUI';
import { IslamicQcmRunner, SupervisorFooter } from '../components/RichIslamicContent';
import {
  SignedImageLightbox,
  type SignedLightboxPage,
} from '../components/SignedImageLightbox';
import {
  loadIslamicBacGallery,
  loadIslamicLevelLessons,
  loadIslamicStudyExtras,
  normalizeArabicSearch,
} from '../data/islamic';
import type {
  IslamicBacImageGallery,
  IslamicBacItem,
  IslamicCurriculumLesson,
  IslamicQcmItem,
  MockBacExamGallery,
  OfficialBacYearGallery,
} from '../types/islamicLibrary';
import { downloadSignedImage } from '../utils/signedImageDownload';
import { CollapsibleModelAnswerCard } from './IslamicLessonsPages';

interface IndexedBacQuestion extends IslamicBacItem {
  lessonId: number;
  lessonTitle: string;
}

const METHODOLOGY_STEPS = [
  {
    title: '1. منهجية استخراج الأحكام الشرعية والفوائد',
    points: [
      'الأحكام الشرعية تبدأ بصيغ التكليف: وجوب...، تحريم...، استحباب...، جواز...، كراهة....',
      'الفوائد الإرشادية: جمل خبرية مفيدة تعبر عن عبرة أو أثر أو بيان حقيقة شرعية (لا تبدأ بوجوب/تحريم).',
      'اربط كل حكم وفائدة بالجزء المقتبس أو المعنى الظاهر من الآية أو الحديث.',
    ],
  },
  {
    title: '2. منهجية سؤال المقاصد والوسائل والتثبيت',
    points: [
      'عند استخراج وسيلة تثبيت العقيدة: سمّ الوسيلة بدقة (مثلاً: رسم الصور المحببة للمؤمنين)، اشرحها باختصار، ثم استشهد بمحل الشاهد.',
      'عند تحديد المقصد: حدد قسمه (ضروري / حاجي / تحسيني)، واذكر موقعه في الترتيب إذا كان السؤال عن التعارض.',
    ],
  },
  {
    title: '3. منهجية حل مسائل الربا والمعاملات المالية والميراث',
    points: [
      'الربا والبيوع: اذكر الحكم الشرعي أولاً (حرام/جائز)، ثم التسمية الدقيقة (ربا الفضل، ربا النسيئة، بيع الصرف، المرابحة)، ثم التعليل بالعلة والشروط.',
      'الميراث: راعِ ترتيب الحقوق (تدوم)، ثم بيّن الوارث وسبب إرثه، وغير الوارث ومانع الإرث أو سبب الحجب.',
    ],
  },
];

function sampleRandomQuestions(pool: IslamicQcmItem[], count: number): IslamicQcmItem[] {
  const copy = pool.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

type OfficialSectionKey = 's1' | 's1Key' | 's2' | 's2Key';
type MockSectionKey = 's1' | 's2' | 'key';

interface ExamPagesStripProps {
  pages: SignedLightboxPage[];
  sectionTitle: string;
  onOpenPage: (index: number) => void;
}

const ExamPagesStrip: React.FC<ExamPagesStripProps> = ({
  pages,
  sectionTitle,
  onOpenPage,
}) => {
  const { playFeedback } = useTheme();
  const [downloadingIdx, setDownloadingIdx] = useState<number | null>(null);

  if (pages.length === 0) {
    return (
      <GlassCard className="p-6 text-center text-xs">
        <span style={{ color: 'var(--text-secondary)' }}>
          لا تتوفر صفحات لهذا القسم في هذا النموذج.
        </span>
      </GlassCard>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 px-1 text-xs">
        <span className="font-display font-bold" style={{ color: 'var(--accent-gold-text)' }}>
          {sectionTitle}
        </span>
        <span
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold border"
          style={{
            backgroundColor: 'var(--accent-islamic-soft)',
            borderColor: 'var(--accent-islamic-border)',
            color: 'var(--accent-islamic-text)',
          }}
        >
          <Images className="w-3.5 h-3.5" />
          <span>{pages.length} {pages.length === 1 ? 'صفحة' : pages.length === 2 ? 'صفحتان' : 'صفحات'}</span>
        </span>
      </div>

      {pages.map((page, idx) => {
        const isDownloading = downloadingIdx === idx;
        return (
          <GlassCard key={page.src} className="p-2.5 sm:p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 px-1">
              <span
                className="font-display text-xs font-bold"
                style={{ color: 'var(--accent-islamic-text)' }}
              >
                صفحة {idx + 1} من {pages.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isDownloading}
                  onClick={async () => {
                    if (isDownloading) return;
                    playFeedback('tap');
                    setDownloadingIdx(idx);
                    try {
                      await downloadSignedImage(
                        page.src,
                        page.downloadName || `${sectionTitle}_صفحة_${idx + 1}`,
                      );
                    } finally {
                      setDownloadingIdx(null);
                    }
                  }}
                  className="tactile-press inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold border transition disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--bg-surface-subtle)',
                    borderColor: 'var(--border-gold)',
                    color: 'var(--accent-gold-text)',
                  }}
                >
                  {isDownloading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>{isDownloading ? 'جاري التجهيز...' : 'تحميل موقّع'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playFeedback('tap');
                    onOpenPage(idx);
                  }}
                  className="tactile-press inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition"
                  style={{
                    background: 'var(--btn-emerald-bg)',
                    color: 'var(--btn-emerald-text)',
                  }}
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span>تكبير</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                onOpenPage(idx);
              }}
              className="block w-full overflow-hidden rounded-xl border bg-white focus:outline-none"
              style={{ borderColor: 'var(--border-subtle)' }}
              aria-label={`تكبير ${page.label || sectionTitle}`}
            >
              <img
                src={page.src}
                alt={page.label || `${sectionTitle} — صفحة ${idx + 1}`}
                loading="lazy"
                className="w-full h-auto block object-contain"
              />
            </button>
          </GlassCard>
        );
      })}
    </div>
  );
};

export const IslamicBacAnnalsPage: React.FC = () => {
  const { navigate } = useApp();
  const { playFeedback } = useTheme();

  const [lessons3, setLessons3] = useState<IslamicCurriculumLesson[]>([]);
  const [gallery, setGallery] = useState<IslamicBacImageGallery>({
    official: [],
    mockExams: [],
    mockSeries: [],
  });
  const [quizPool, setQuizPool] = useState<IslamicQcmItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [mode, setMode] = useState<'official' | 'mock' | 'annals' | 'comprehensive_qcm'>('official');
  const [methodOpen, setMethodOpen] = useState(false);

  // Official BAC original image state (2015–2026)
  const [officialYear, setOfficialYear] = useState<number>(2026);
  const [officialSection, setOfficialSection] = useState<OfficialSectionKey>('s1');

  // Mock / Trial BAC original image state (Wilayas + 30 Proposed Series)
  const [mockGroup, setMockGroup] = useState<'wilayas' | 'series'>('wilayas');
  const [mockSearch, setMockSearch] = useState('');
  const [selectedMockId, setSelectedMockId] = useState<number>(1);
  const [mockSection, setMockSection] = useState<MockSectionKey>('s1');

  // Shared multi-page Zoom & Pan Lightbox state
  const [lightboxState, setLightboxState] = useState<{
    open: boolean;
    title: string;
    pages: SignedLightboxPage[];
    initialIndex: number;
  }>({
    open: false,
    title: '',
    pages: [],
    initialIndex: 0,
  });

  // Lesson-grouped Q&A state
  const [selectedYear, setSelectedYear] = useState<0 | number>(0);
  const [subjectFilter, setSubjectFilter] = useState<0 | 1 | 2>(0);
  const [lessonFilter, setLessonFilter] = useState<0 | number>(0);
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(20);
  const [quizSeed, setQuizSeed] = useState(1);

  useEffect(() => {
    let active = true;
    setLoading(true);

    Promise.all([
      loadIslamicLevelLessons(3),
      loadIslamicStudyExtras(),
      loadIslamicBacGallery(),
    ])
      .then(([l3, extras, bacGal]) => {
        if (!active) return;
        setLessons3(l3);
        setQuizPool(extras.comprehensiveQuiz || []);
        setGallery(bacGal);
        if (bacGal.official.length > 0) setOfficialYear(bacGal.official[0].year);
        if (bacGal.mockExams.length > 0) setSelectedMockId(bacGal.mockExams[0].id);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const totalOfficialPages = useMemo(
    () =>
      gallery.official.reduce(
        (sum, y) => sum + y.s1.length + y.s1Key.length + y.s2.length + y.s2Key.length,
        0,
      ),
    [gallery.official],
  );

  const totalMockPages = useMemo(() => {
    const countList = (list: MockBacExamGallery[]) =>
      list.reduce((sum, m) => sum + m.s1.length + m.s2.length + m.key.length, 0);
    return countList(gallery.mockExams) + countList(gallery.mockSeries);
  }, [gallery.mockExams, gallery.mockSeries]);

  const currentOfficial: OfficialBacYearGallery | null = useMemo(
    () => gallery.official.find((y) => y.year === officialYear) || gallery.official[0] || null,
    [gallery.official, officialYear],
  );

  const officialSectionMeta: Record<OfficialSectionKey, { label: string; shortLabel: string }> = {
    s1: { label: 'الموضوع الأول', shortLabel: 'الموضوع 1' },
    s1Key: { label: 'التصحيح النموذجي — الموضوع الأول', shortLabel: 'تصحيح م1' },
    s2: { label: 'الموضوع الثاني', shortLabel: 'الموضوع 2' },
    s2Key: { label: 'التصحيح النموذجي — الموضوع الثاني', shortLabel: 'تصحيح م2' },
  };

  const officialPages = useMemo<SignedLightboxPage[]>(() => {
    if (!currentOfficial) return [];
    const list = currentOfficial[officialSection] || [];
    const secLabel = officialSectionMeta[officialSection].label;
    return list.map((src, i) => ({
      src,
      label: `بكالوريا ${currentOfficial.year} • ${secLabel} — صفحة ${i + 1}`,
      downloadName: `بكالوريا_${currentOfficial.year}_${secLabel}_صفحة_${i + 1}`,
    }));
  }, [currentOfficial, officialSection]);

  const activeMockPool = useMemo(() => {
    const base = mockGroup === 'wilayas' ? gallery.mockExams : gallery.mockSeries;
    const q = normalizeArabicSearch(mockSearch);
    if (!q) return base;
    return base.filter((m) => normalizeArabicSearch(`${m.place} ${m.school}`).includes(q));
  }, [mockGroup, gallery.mockExams, gallery.mockSeries, mockSearch]);

  const currentMock: MockBacExamGallery | null = useMemo(
    () => activeMockPool.find((m) => m.id === selectedMockId) || activeMockPool[0] || null,
    [activeMockPool, selectedMockId],
  );

  useEffect(() => {
    if (!currentMock) return;
    if (mockSection === 's2' && currentMock.s2.length === 0) setMockSection('s1');
    if (mockSection === 'key' && currentMock.key.length === 0) setMockSection('s1');
  }, [currentMock, mockSection]);

  const mockSectionTitle =
    mockSection === 's1'
      ? 'الموضوع الأول'
      : mockSection === 's2'
        ? 'الموضوع الثاني'
        : 'التصحيح النموذجي';

  const mockPages = useMemo<SignedLightboxPage[]>(() => {
    if (!currentMock) return [];
    const list = currentMock[mockSection] || [];
    return list.map((src, i) => ({
      src,
      label: `${currentMock.place} (${currentMock.school}) • ${mockSectionTitle} — صفحة ${i + 1}`,
      downloadName: `بكالوريا_تجريبي_${currentMock.place}_${mockSectionTitle}_صفحة_${i + 1}`,
    }));
  }, [currentMock, mockSection, mockSectionTitle]);

  const allBacItems = useMemo<IndexedBacQuestion[]>(() => {
    const out: IndexedBacQuestion[] = [];
    for (const l of lessons3) {
      for (const b of l.bac || []) {
        out.push({
          ...b,
          lessonId: l.id,
          lessonTitle: l.display,
        });
      }
    }
    return out.sort((a, b) => b.year - a.year || a.subject - b.subject || a.lessonId - b.lessonId);
  }, [lessons3]);

  const years = useMemo(() => {
    const set = new Set<number>();
    for (const item of allBacItems) set.add(item.year);
    return [...set].sort((a, b) => b - a);
  }, [allBacItems]);

  const filteredItems = useMemo(() => {
    const q = normalizeArabicSearch(search);
    return allBacItems.filter((item) => {
      if (selectedYear !== 0 && item.year !== selectedYear) return false;
      if (subjectFilter !== 0 && item.subject !== subjectFilter) return false;
      if (lessonFilter !== 0 && item.lessonId !== lessonFilter) return false;
      if (!q) return true;
      return normalizeArabicSearch(
        `${item.year} ${item.lessonTitle} ${item.question} ${item.answer}`,
      ).includes(q);
    });
  }, [allBacItems, selectedYear, subjectFilter, lessonFilter, search]);

  useEffect(() => {
    setVisibleCount(20);
  }, [selectedYear, subjectFilter, lessonFilter, search]);

  const sessionQuestions = useMemo(() => {
    void quizSeed;
    return sampleRandomQuestions(quizPool, 20);
  }, [quizPool, quizSeed]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            playFeedback('tap');
            navigate('islamic_home');
          }}
          style={{ color: 'var(--accent-gold-text)' }}
          className="tactile-press inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة لبوابة العلوم الإسلامية</span>
        </button>

        <span
          className="text-[11px] font-bold border px-2.5 py-0.5 rounded-full"
          style={{
            backgroundColor: 'var(--accent-gold-soft)',
            borderColor: 'var(--border-gold)',
            color: 'var(--accent-gold-text)',
          }}
        >
          السنة الثالثة ثانوي • بكالوريا
        </span>
      </div>

      <IslamicArchBanner
        backgroundImage="/images/portals/bac-annals.webp"
        badge={`دورات 2015 – 2026 • ${totalOfficialPages} صفحة رسمية + ${totalMockPages} صفحة تجريبية`}
        title="حوليات ونماذج البكالوريا"
        subtitle="المواضيع والحلول الرسمية الأصلية (2015–2026) + البكالوريا التجريبي للولايات + التدريب الشامل"
      />

      {/* شريط التبويبات الأربعة الرئيسية */}
      <div
        className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 rounded-2xl border"
        style={{
          backgroundColor: 'var(--bg-surface-subtle)',
          borderColor: 'var(--border-gold)',
        }}
      >
        {(
          [
            ['official', `البكالوريا (${totalOfficialPages})`, ScrollText, 'emerald'],
            ['mock', `التجريبي (${totalMockPages})`, Building2, 'emerald'],
            ['annals', `حسب الوحدة (${allBacItems.length})`, Award, 'emerald'],
            ['comprehensive_qcm', `تدريب (${quizPool.length})`, Sparkles, 'gold'],
          ] as const
        ).map(([key, lbl, Icon, accent]) => {
          const active = mode === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                playFeedback('tap');
                setMode(key);
              }}
              style={
                active
                  ? accent === 'gold'
                    ? { background: 'var(--btn-gold-bg)', color: 'var(--btn-gold-text)' }
                    : { background: 'var(--btn-emerald-bg)', color: 'var(--btn-emerald-text)' }
                  : { color: 'var(--text-secondary)' }
              }
              className="tactile-press py-2.5 px-2 rounded-xl text-[11px] sm:text-xs font-bold transition flex items-center justify-center gap-1.5"
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{lbl}</span>
            </button>
          );
        })}
      </div>

      {/* بطاقة منهجية الإجابة في البكالوريا + ملخص الأستاذ PDF */}
      <GlassCard goldBorder className="p-3.5 space-y-2.5">
        <button
          type="button"
          onClick={() => {
            playFeedback('tap');
            setMethodOpen((v) => !v);
          }}
          className="w-full flex items-center justify-between gap-2 text-right"
        >
          <div className="flex items-center gap-2">
            <Lightbulb className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
            <span
              className="font-display text-xs sm:text-sm font-bold"
              style={{ color: 'var(--accent-gold-text)' }}
            >
              منهجية الإجابة النموذجية في البكالوريا (الأستاذ شارف زكرياء)
            </span>
          </div>
          {methodOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {methodOpen && (
          <div
            className="animate-fade-slide-up space-y-2.5 pt-2 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {METHODOLOGY_STEPS.map((step, sIdx) => (
              <div
                key={sIdx}
                className="rounded-xl border p-3 space-y-1.5 text-xs"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <h4
                  className="font-display font-bold"
                  style={{ color: 'var(--accent-islamic-text)' }}
                >
                  {step.title}
                </h4>
                <ul className="font-question space-y-1 list-disc pr-4 leading-relaxed">
                  {step.points.map((pt, pIdx) => (
                    <li key={pIdx}>{pt}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        <div
          className="pt-1 flex items-center justify-between gap-2 border-t text-xs"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
            <FileText className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
            <span>ملخص الأستاذ شارف زكرياء PDF</span>
          </span>
          <a
            href="/assets/islamic/docs/summary-3as-charef.pdf"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => playFeedback('tap')}
            className="tactile-press inline-flex items-center gap-1 font-bold hover:underline"
            style={{ color: 'var(--accent-islamic-text)' }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>فتح / تنزيل</span>
          </a>
        </div>
      </GlassCard>

      {loading ? (
        <GlassCard className="p-6 text-center text-xs">
          <span style={{ color: 'var(--text-secondary)' }}>
            جاري تحميل صفحات البكالوريا الرسمية والتجريبية...
          </span>
        </GlassCard>
      ) : mode === 'official' ? (
        <div className="space-y-3.5">
          {/* اختيار دورة البكالوريا الرسمية (2026 - 2015) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span
                className="font-display text-xs font-bold"
                style={{ color: 'var(--accent-gold-text)' }}
              >
                اختر دورة البكالوريا الرسمية (2015 – 2026):
              </span>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                {gallery.official.length} دورة • {totalOfficialPages} صفحة أصلية
              </span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {gallery.official.map((item) => {
                const active = item.year === officialYear;
                return (
                  <button
                    key={item.year}
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      setOfficialYear(item.year);
                    }}
                    style={
                      active
                        ? {
                            background: 'var(--btn-emerald-bg)',
                            color: 'var(--btn-emerald-text)',
                            borderColor: 'var(--accent-islamic-border)',
                          }
                        : {
                            backgroundColor: 'var(--bg-surface-subtle)',
                            color: 'var(--text-secondary)',
                            borderColor: 'var(--border-subtle)',
                          }
                    }
                    className="tactile-press shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold border transition"
                  >
                    {item.year}
                  </button>
                );
              })}
            </div>
          </div>

          {currentOfficial && (
            <>
              <GlassCard goldBorder className="p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h3
                      className="font-display text-sm sm:text-base font-extrabold"
                      style={{ color: 'var(--accent-gold-text)' }}
                    >
                      بكالوريا {currentOfficial.label} — المواضيع والحلول الرسمية
                    </h3>
                    <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      اضغط على أي صفحة للتكبير والتنقّل السلس أو التحميل الموقّع • إشراف الأستاذ شارف زكرياء
                    </p>
                  </div>
                </div>

                {/* اختيار الموضوع الأول / تصحيحه / الموضوع الثاني / تصحيحه */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(['s1', 's1Key', 's2', 's2Key'] as OfficialSectionKey[]).map((sec) => {
                    const active = officialSection === sec;
                    const count = currentOfficial[sec].length;
                    const isKey = sec === 's1Key' || sec === 's2Key';
                    return (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => {
                          playFeedback('tap');
                          setOfficialSection(sec);
                        }}
                        style={
                          active
                            ? isKey
                              ? {
                                  background: 'var(--btn-emerald-bg)',
                                  color: 'var(--btn-emerald-text)',
                                  borderColor: 'var(--accent-islamic-border)',
                                }
                              : {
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
                        className="tactile-press py-2 px-2 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1"
                      >
                        {isKey && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                        <span>{officialSectionMeta[sec].shortLabel}</span>
                        <span className="opacity-80 text-[10px]">({count})</span>
                      </button>
                    );
                  })}
                </div>
              </GlassCard>

              <ExamPagesStrip
                pages={officialPages}
                sectionTitle={`بكالوريا ${currentOfficial.label} — ${officialSectionMeta[officialSection].label}`}
                onOpenPage={(idx) =>
                  setLightboxState({
                    open: true,
                    title: `بكالوريا ${currentOfficial.label} — ${officialSectionMeta[officialSection].label}`,
                    pages: officialPages,
                    initialIndex: idx,
                  })
                }
              />
            </>
          )}
        </div>
      ) : mode === 'mock' ? (
        <div className="space-y-3.5">
          {/* تبديل بين البكالوريا التجريبي للولايات وسلسلة 30 موضوعاً مقترحاً */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                setMockGroup('wilayas');
                setMockSearch('');
                if (gallery.mockExams[0]) setSelectedMockId(gallery.mockExams[0].id);
              }}
              style={
                mockGroup === 'wilayas'
                  ? {
                      background: 'var(--btn-emerald-bg)',
                      color: 'var(--btn-emerald-text)',
                      borderColor: 'var(--accent-islamic-border)',
                    }
                  : {
                      backgroundColor: 'var(--bg-surface-subtle)',
                      color: 'var(--text-secondary)',
                      borderColor: 'var(--border-subtle)',
                    }
              }
              className="tactile-press py-2.5 px-2 rounded-xl border text-xs font-bold transition"
            >
              بكالوريا تجريبي للولايات ({gallery.mockExams.length})
            </button>
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                setMockGroup('series');
                setMockSearch('');
                if (gallery.mockSeries[0]) setSelectedMockId(gallery.mockSeries[0].id);
              }}
              style={
                mockGroup === 'series'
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
              className="tactile-press py-2.5 px-2 rounded-xl border text-xs font-bold transition"
            >
              30 موضوعاً مقترحاً بالتصحيح ({gallery.mockSeries.length})
            </button>
          </div>

          <div className="relative">
            <Search
              className="w-4 h-4 absolute right-3.5 top-3.5 pointer-events-none"
              style={{ color: 'var(--accent-gold)' }}
            />
            <input
              type="text"
              value={mockSearch}
              onChange={(e) => setMockSearch(e.target.value)}
              placeholder={
                mockGroup === 'wilayas'
                  ? 'ابحث بالولاية أو الثانوية (البليدة، سطيف، جيجل، المدية، الجزائر، المسيلة، باتنة...)'
                  : 'ابحث برقم الموضوع المقترح (1 إلى 30)...'
              }
              className="glass-input w-full rounded-xl pr-10 pl-3.5 py-2.5 text-xs sm:text-sm"
            />
          </div>

          {/* قائمة الولايات / المواضيع التجريبية */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {activeMockPool.map((m) => {
              const active = currentMock?.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    playFeedback('tap');
                    setSelectedMockId(m.id);
                    setMockSection('s1');
                  }}
                  style={
                    active
                      ? {
                          background: 'var(--btn-emerald-bg)',
                          color: 'var(--btn-emerald-text)',
                          borderColor: 'var(--accent-islamic-border)',
                        }
                      : {
                          backgroundColor: 'var(--bg-surface-subtle)',
                          color: 'var(--text-secondary)',
                          borderColor: 'var(--border-subtle)',
                        }
                  }
                  className="tactile-press shrink-0 rounded-full px-3 py-1.5 text-xs font-bold border transition inline-flex items-center gap-1"
                >
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span>{m.place}</span>
                </button>
              );
            })}
          </div>

          {currentMock ? (
            <>
              <GlassCard goldBorder className="p-3.5 space-y-2.5">
                <div>
                  <h3
                    className="font-display text-sm sm:text-base font-extrabold"
                    style={{ color: 'var(--accent-gold-text)' }}
                  >
                    {currentMock.place} — {currentMock.school}
                  </h3>
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    صفحات أصلية مرتّبة بالتسلسل • اضغط على أي صفحة للتكبير والتنقّل أو التحميل الموقّع
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      setMockSection('s1');
                    }}
                    style={
                      mockSection === 's1'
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
                    className="tactile-press py-2 px-2 rounded-xl border text-xs font-bold transition"
                  >
                    الموضوع 1 ({currentMock.s1.length})
                  </button>

                  {currentMock.s2.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        playFeedback('tap');
                        setMockSection('s2');
                      }}
                      style={
                        mockSection === 's2'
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
                      className="tactile-press py-2 px-2 rounded-xl border text-xs font-bold transition"
                    >
                      الموضوع 2 ({currentMock.s2.length})
                    </button>
                  )}

                  {currentMock.key.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        playFeedback('tap');
                        setMockSection('key');
                      }}
                      style={
                        mockSection === 'key'
                          ? {
                              background: 'var(--btn-emerald-bg)',
                              color: 'var(--btn-emerald-text)',
                              borderColor: 'var(--accent-islamic-border)',
                            }
                          : {
                              backgroundColor: 'var(--bg-surface-subtle)',
                              color: 'var(--text-secondary)',
                              borderColor: 'var(--border-subtle)',
                            }
                      }
                      className="tactile-press py-2 px-2 rounded-xl border text-xs font-bold transition inline-flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>التصحيح ({currentMock.key.length})</span>
                    </button>
                  )}
                </div>
              </GlassCard>

              <ExamPagesStrip
                pages={mockPages}
                sectionTitle={`${currentMock.place} — ${mockSectionTitle}`}
                onOpenPage={(idx) =>
                  setLightboxState({
                    open: true,
                    title: `${currentMock.place} — ${mockSectionTitle}`,
                    pages: mockPages,
                    initialIndex: idx,
                  })
                }
              />
            </>
          ) : (
            <GlassCard className="p-6 text-center text-xs">
              <span style={{ color: 'var(--text-secondary)' }}>
                لا توجد نماذج تجريبية مطابقة للبحث الحالي.
              </span>
            </GlassCard>
          )}
        </div>
      ) : mode === 'annals' ? (
        <>
          {/* أدوات البحث والتصفية لأسئلة البكالوريا المصنفة حسب الوحدة */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search
                className="w-4 h-4 absolute right-3.5 top-3.5 pointer-events-none"
                style={{ color: 'var(--accent-gold)' }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث بسنة البكالوريا، الآية، المصطلح، أو سؤال معين..."
                className="glass-input w-full rounded-xl pr-10 pl-3.5 py-2.5 text-xs sm:text-sm"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => {
                  playFeedback('tap');
                  setSelectedYear(0);
                }}
                style={
                  selectedYear === 0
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
                className="tactile-press shrink-0 rounded-full px-3 py-1 text-xs font-bold border transition"
              >
                كل الدورات
              </button>

              {years.map((y) => {
                const active = selectedYear === y;
                return (
                  <button
                    key={y}
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      setSelectedYear(y);
                    }}
                    style={
                      active
                        ? {
                            background: 'var(--btn-emerald-bg)',
                            color: 'var(--btn-emerald-text)',
                            borderColor: 'var(--accent-islamic-border)',
                          }
                        : {
                            backgroundColor: 'var(--bg-surface-subtle)',
                            color: 'var(--text-secondary)',
                            borderColor: 'var(--border-subtle)',
                          }
                    }
                    className="tactile-press shrink-0 rounded-full px-3 py-1 text-xs font-bold border transition"
                  >
                    {y}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={lessonFilter}
                onChange={(e) => setLessonFilter(Number(e.target.value))}
                className="glass-input rounded-xl px-3 py-2 text-xs"
              >
                <option value={0}>جميع الوحدات ({lessons3.length} وحدة)</option>
                {lessons3.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.display}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    [0, 'الكل'],
                    [1, 'موضوع 1'],
                    [2, 'موضوع 2'],
                  ] as const
                ).map(([s, lbl]) => {
                  const active = subjectFilter === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        playFeedback('tap');
                        setSubjectFilter(s);
                      }}
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--accent-islamic-soft)',
                              color: 'var(--accent-islamic-text)',
                              borderColor: 'var(--accent-islamic-border)',
                            }
                          : {
                              backgroundColor: 'var(--bg-surface-subtle)',
                              color: 'var(--text-secondary)',
                              borderColor: 'var(--border-subtle)',
                            }
                      }
                      className="tactile-press py-2 rounded-xl border text-xs font-bold transition"
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs px-1">
            <span style={{ color: 'var(--text-secondary)' }}>
              النتائج المطابقة: <strong>{filteredItems.length}</strong> سؤال بكالوريا
            </span>
          </div>

          <div className="space-y-3">
            {filteredItems.slice(0, visibleCount).map((item, idx) => (
              <CollapsibleModelAnswerCard
                key={`${item.year}-${item.subject}-${item.lessonId}-${idx}`}
                badge={`بكالوريا ${item.year} • الموضوع ${item.subject === 1 ? 'الأول' : 'الثاني'} • ${item.lessonTitle}`}
                officialBadge={item.official ? 'تصحيح رسمي' : 'إجابة مقترحة'}
                question={item.question}
                answer={item.answer}
              />
            ))}

            {filteredItems.length === 0 && (
              <GlassCard className="p-6 text-center text-xs">
                <span style={{ color: 'var(--text-secondary)' }}>
                  لا توجد أسئلة تطابق معايير البحث الحالية.
                </span>
              </GlassCard>
            )}

            {visibleCount < filteredItems.length && (
              <ActionButton
                variant="outline"
                fullWidth
                onClick={() => setVisibleCount((c) => c + 25)}
              >
                <BookOpen className="w-4 h-4" />
                <span>
                  عرض المزيد ({filteredItems.length - visibleCount} سؤالاً متبقياً)
                </span>
              </ActionButton>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-xs font-bold" style={{ color: 'var(--accent-gold-text)' }}>
              جولة من 20 سؤالاً عشوائياً (من أصل {quizPool.length} سؤال)
            </span>
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                setQuizSeed((s) => s + 1);
              }}
              className="tactile-press text-xs font-bold hover:underline"
              style={{ color: 'var(--accent-islamic-text)' }}
            >
              توليد جولة جديدة ↻
            </button>
          </div>

          <IslamicQcmRunner
            key={quizSeed}
            questions={sessionQuestions}
            storageKey="3:comprehensive-bac"
            title="التحدي الشامل للبكالوريا"
          />
        </div>
      )}

      {/* عارض الصور الموحّد (Zoom & Pan + التالي/السابق + التحميل الموقّع) */}
      <SignedImageLightbox
        open={lightboxState.open}
        title={lightboxState.title}
        pages={lightboxState.pages}
        initialIndex={lightboxState.initialIndex}
        onClose={() => setLightboxState((prev) => ({ ...prev, open: false }))}
      />

      <SupervisorFooter />
    </div>
  );
};
