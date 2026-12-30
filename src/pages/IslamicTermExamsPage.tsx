import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileCheck2,
  Lightbulb,
  Loader2,
  ZoomIn,
} from 'lucide-react';
import { useApp } from '../app/AppContext';
import { useTheme } from '../app/ThemeContext';
import { GlassCard, IslamicArchBanner } from '../components/GlassUI';
import { RichIslamicText, SupervisorFooter } from '../components/RichIslamicContent';
import { SignedImageLightbox } from '../components/SignedImageLightbox';
import {
  captureElementPreviewDataUrl,
  downloadSignedElementAsJpeg,
} from '../utils/signedImageDownload';
import {
  ISLAMIC_LEVELS,
  TERM_LABELS,
  loadIslamicLevelLessons,
} from '../data/islamic';
import { TERM_EXAMS_BANK } from '../data/islamic/termExams';
import { CollapsibleModelAnswerCard } from './IslamicLessonsPages';
import type {
  IslamicCurriculumLesson,
  StudyLevel,
  StudyTerm,
} from '../types/islamicLibrary';

export const IslamicTermExamsPage: React.FC = () => {
  const { navigate, selectedStudyLevel, setSelectedStudyLevel } = useApp();
  const { playFeedback } = useTheme();

  const [selectedTerm, setSelectedTerm] = useState<0 | StudyTerm>(0);
  const [selectedPaperId, setSelectedPaperId] = useState<string | null>(null);
  const [openSolutions, setOpenSolutions] = useState<Record<string, boolean>>({});
  const [level1Lessons, setLevel1Lessons] = useState<IslamicCurriculumLesson[]>([]);
  const [previewSrc, setPreviewSrc] = useState<string>('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [exportingAction, setExportingAction] = useState<'preview' | 'download' | null>(null);
  const paperCaptureRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (selectedStudyLevel === 1 && level1Lessons.length === 0) {
      loadIslamicLevelLessons(1)
        .then((list) => setLevel1Lessons(list))
        .catch(() => {});
    }
  }, [selectedStudyLevel, level1Lessons.length]);

  const papers = useMemo(() => {
    return TERM_EXAMS_BANK.filter(
      (p) =>
        p.level === selectedStudyLevel &&
        (selectedTerm === 0 || p.term === selectedTerm),
    );
  }, [selectedStudyLevel, selectedTerm]);

  useEffect(() => {
    setSelectedPaperId(papers[0]?.id || null);
    setOpenSolutions({});
  }, [selectedStudyLevel, selectedTerm, papers]);

  const activePaper = papers.find((p) => p.id === selectedPaperId) || papers[0] || null;

  const level1Assessments = useMemo(() => {
    if (selectedStudyLevel !== 1) return [];
    const items: Array<{
      id: string;
      term: StudyTerm;
      lessonTitle: string;
      title: string;
      question: string;
      answer: string;
    }> = [];
    for (const l of level1Lessons) {
      if (selectedTerm !== 0 && l.term !== selectedTerm) continue;
      for (const ex of l.exams || []) {
        items.push({
          id: `1as-ex-${l.id}`,
          term: l.term,
          lessonTitle: l.display,
          title: ex.title || 'نموذج فرض واختبار',
          question: ex.question,
          answer: ex.answer,
        });
      }
      for (const ap of l.applications || []) {
        items.push({
          id: `1as-ap-${l.id}`,
          term: l.term,
          lessonTitle: l.display,
          title: ap.title || 'تطبيق تقويمي',
          question: ap.question,
          answer: ap.answer,
        });
      }
    }
    return items;
  }, [selectedStudyLevel, level1Lessons, selectedTerm]);

  const toggleAnswer = (qid: string) => {
    playFeedback('tap');
    setOpenSolutions((prev) => ({ ...prev, [qid]: !prev[qid] }));
  };

  const handleOpenPaperPreview = async () => {
    if (!paperCaptureRef.current || !activePaper || exportingAction) return;
    playFeedback('tap');
    setExportingAction('preview');
    try {
      const dataUrl = await captureElementPreviewDataUrl(paperCaptureRef.current);
      setPreviewSrc(dataUrl);
      setPreviewOpen(true);
    } finally {
      setExportingAction(null);
    }
  };

  const handleDownloadSignedPaper = async () => {
    if (!paperCaptureRef.current || !activePaper || exportingAction) return;
    playFeedback('tap');
    setExportingAction('download');
    try {
      await downloadSignedElementAsJpeg(paperCaptureRef.current, activePaper.title);
    } finally {
      setExportingAction(null);
    }
  };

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
            backgroundColor: 'var(--accent-islamic-soft)',
            borderColor: 'var(--accent-islamic-border)',
            color: 'var(--accent-islamic-text)',
          }}
        >
          بنك الفروض والاختبارات
        </span>
      </div>

      <IslamicArchBanner
        backgroundImage="/images/portals/pdfs-hub.webp"
        badge="الفصل الأول • الفصل الثاني • الفصل الثالث"
        title="بنك الفروض والاختبارات الفصلية"
        subtitle="نماذج فصلية كاملة بمستوى البكالوريا والثانوي مع السلم والتصحيح النموذجي المعتمد"
      />

      {/* اختيار المستوى: 3 ثانوي أولاً كخيار بارز */}
      <div className="grid grid-cols-3 gap-2">
        {ISLAMIC_LEVELS.map((lvl) => {
          const active = selectedStudyLevel === lvl.level;
          return (
            <button
              key={lvl.level}
              type="button"
              onClick={() => {
                playFeedback('tap');
                setSelectedStudyLevel(lvl.level as StudyLevel);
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
              className="tactile-press rounded-2xl border py-2.5 px-2 text-center text-xs font-extrabold transition shadow-sm"
            >
              {lvl.shortTitle}
            </button>
          );
        })}
      </div>

      {/* تصفية حسب الفصل الدراسي */}
      <div className="grid grid-cols-4 gap-1.5">
        {([0, 1, 2, 3] as const).map((term) => {
          const active = selectedTerm === term;
          return (
            <button
              key={term}
              type="button"
              onClick={() => {
                playFeedback('tap');
                setSelectedTerm(term);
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
              className="tactile-press py-2 px-1 rounded-xl border text-[11px] font-bold transition"
            >
              {term === 0 ? 'جميع الفصول' : TERM_LABELS[term]}
            </button>
          );
        })}
      </div>

      {/* اختيار الورقة المتاحة في التصفية الحالية */}
      {papers.length > 1 && (
        <div className="space-y-2">
          {papers.map((paper) => {
            const active = activePaper?.id === paper.id;
            return (
              <GlassCard
                key={paper.id}
                goldBorder={active}
                onClick={() => setSelectedPaperId(paper.id)}
                className="p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                        style={{
                          backgroundColor: 'var(--accent-islamic-soft)',
                          borderColor: 'var(--accent-islamic-border)',
                          color: 'var(--accent-islamic-text)',
                        }}
                      >
                        {TERM_LABELS[paper.term]}
                      </span>
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                        style={{
                          backgroundColor: 'var(--accent-gold-soft)',
                          borderColor: 'var(--border-gold)',
                          color: 'var(--accent-gold-text)',
                        }}
                      >
                        {paper.kind === 'fard' ? 'نموذج فرض' : 'اختبار فصلي'}
                      </span>
                    </div>
                    <h3 className="font-display text-xs sm:text-sm font-bold truncate">
                      {paper.title}
                    </h3>
                  </div>

                  <span
                    className="inline-flex items-center gap-1 text-[11px] shrink-0 font-semibold"
                    style={{ color: 'var(--accent-gold-text)' }}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    {paper.duration}
                  </span>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}

      {/* عرض تفاصيل الورقة الامتحانية المختارة */}
      {activePaper && (
        <div className="space-y-3.5">
          <GlassCard goldBorder className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <FileCheck2 className="w-4 h-4" style={{ color: 'var(--accent-islamic)' }} />
                <h3 className="font-display text-sm sm:text-base font-extrabold">
                  {activePaper.title}
                </h3>
              </div>
              <span
                className="text-[11px] font-bold px-2.5 py-0.5 rounded-full border"
                style={{
                  backgroundColor: 'var(--accent-gold-soft)',
                  borderColor: 'var(--border-gold)',
                  color: 'var(--accent-gold-text)',
                }}
              >
                {activePaper.duration}
              </span>
            </div>

            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {activePaper.subtitle}
            </p>

            <div
              className="rounded-xl border p-3 text-xs flex items-start gap-2"
              style={{
                backgroundColor: 'var(--accent-gold-soft)',
                borderColor: 'var(--border-gold)',
                color: 'var(--accent-gold-text)',
              }}
            >
              <Lightbulb className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <strong>توجيه منهجي: </strong>
                {activePaper.methodologyTip}
              </div>
            </div>

            {/* أزرار معاينة الورقة كصورة (تكبير) + التحميل الموقّع عبر HTML5 Canvas */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={handleOpenPaperPreview}
                disabled={exportingAction !== null}
                className="tactile-press py-2 px-2.5 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-gold)',
                  color: 'var(--accent-gold-text)',
                }}
              >
                {exportingAction === 'preview' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ZoomIn className="w-3.5 h-3.5" />
                )}
                <span>معاينة وتكبير</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadSignedPaper}
                disabled={exportingAction !== null}
                className="tactile-press py-2 px-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 disabled:opacity-60"
                style={{
                  background: 'var(--btn-emerald-bg)',
                  color: 'var(--btn-emerald-text)',
                }}
              >
                {exportingAction === 'download' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{exportingAction === 'download' ? 'جاري التجهيز...' : 'تحميل كصورة'}</span>
              </button>
            </div>
          </GlassCard>

          <div ref={paperCaptureRef} className="space-y-3.5 rounded-2xl p-1">
            <div
              className="rounded-xl border px-3.5 py-2.5 text-center"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-gold)',
              }}
            >
              <div
                className="font-display text-xs sm:text-sm font-extrabold"
                style={{ color: 'var(--accent-gold-text)' }}
              >
                {activePaper.title}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                {TERM_LABELS[activePaper.term]} • المدة: {activePaper.duration}
              </div>
            </div>
          {activePaper.parts.map((part, pIdx) => (
            <GlassCard key={pIdx} className="p-4 space-y-3">
              <h4
                className="font-display text-sm font-extrabold pr-3 border-r-4"
                style={{
                  borderRightColor: 'var(--accent-islamic)',
                  color: 'var(--accent-islamic-text)',
                }}
              >
                {part.partTitle}
              </h4>

              {part.supportText && (
                <div
                  className="rounded-xl border p-3.5"
                  style={{
                    backgroundColor:
                      part.supportType === 'quran'
                        ? 'var(--accent-islamic-soft)'
                        : part.supportType === 'hadith'
                          ? 'var(--accent-gold-soft)'
                          : 'var(--bg-surface-subtle)',
                    borderColor:
                      part.supportType === 'quran'
                        ? 'var(--accent-islamic-border)'
                        : part.supportType === 'hadith'
                          ? 'var(--border-gold)'
                          : 'var(--border-subtle)',
                  }}
                >
                  <RichIslamicText text={part.supportText} />
                </div>
              )}

              <div className="space-y-3 pt-1">
                {part.questions.map((q) => {
                  const isOpen = Boolean(openSolutions[q.id]);
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border p-3.5 space-y-2"
                      style={{
                        backgroundColor: 'var(--bg-surface-subtle)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-question text-xs sm:text-sm font-semibold leading-relaxed whitespace-pre-line">
                          {q.prompt}
                        </p>
                        <span
                          className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border"
                          style={{
                            backgroundColor: 'var(--accent-gold-soft)',
                            borderColor: 'var(--border-gold)',
                            color: 'var(--accent-gold-text)',
                          }}
                        >
                          {q.points}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleAnswer(q.id)}
                        className="tactile-press inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
                        style={{ color: 'var(--accent-islamic-text)' }}
                      >
                        <span>{isOpen ? 'إخفاء التصحيح النموذجي' : 'إظهار التصحيح النموذجي'}</span>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>

                      {isOpen && (
                        <div
                          className="animate-fade-slide-up rounded-xl border p-3 text-xs font-question leading-relaxed whitespace-pre-line"
                          style={{
                            backgroundColor: 'var(--success-bg)',
                            borderColor: 'var(--success-border)',
                            color: 'var(--success-text)',
                          }}
                        >
                          {q.modelAnswer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </GlassCard>
          ))}
          </div>

          <SignedImageLightbox
            open={previewOpen}
            src={previewSrc}
            title={activePaper.title}
            downloadName={activePaper.title}
            onClose={() => setPreviewOpen(false)}
          />
        </div>
      )}

      {/* بنك تطبيقات واختبارات الدروس الـ 48 للسنة الأولى ثانوي */}
      {selectedStudyLevel === 1 && level1Assessments.length > 0 && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
            <h3 className="font-display text-sm font-bold">
              بنك تقويمات ونماذج الوحدات للسنة الأولى ({level1Assessments.length} موضوعاً)
            </h3>
          </div>

          {level1Assessments.map((item) => (
            <CollapsibleModelAnswerCard
              key={item.id}
              badge={`${TERM_LABELS[item.term]} • ${item.lessonTitle}`}
              officialBadge={item.title}
              question={item.question}
              answer={item.answer}
            />
          ))}
        </div>
      )}

      <SupervisorFooter />
    </div>
  );
};
