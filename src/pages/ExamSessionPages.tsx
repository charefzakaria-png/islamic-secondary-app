import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  FileSearch,
  Home,
  Lightbulb,
  Send,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useApp } from '../app/AppContext';
import { useTheme } from '../app/ThemeContext';
import {
  ActionButton,
  GlassCard,
  IslamicArchBanner,
  ScoreRing,
  StatusAlert,
} from '../components/GlassUI';
import {
  ConfettiBurst,
  RippleOverlay,
  useRipple,
} from '../components/MicroInteractions';
import type { OptionKey } from '../types';
import {
  formatDurationArabic,
  formatTimerClock,
  getGradeAppreciation,
} from '../utils/formatters';

const OPTION_ARABIC_LABEL: Record<OptionKey, string> = {
  A: 'أ',
  B: 'ب',
  C: 'ج',
  D: 'د',
};

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

interface ExamOptionButtonProps {
  optionKey: OptionKey;
  text: string;
  selected: boolean;
  locked: boolean;
  isInstant: boolean;
  isHistoryGeo: boolean;
  isRevealedRight: boolean;
  isRevealedChosenWrong: boolean;
  shouldShake: boolean;
  onSelect: () => void;
}

const ExamOptionButton: React.FC<ExamOptionButtonProps> = ({
  optionKey,
  text,
  selected,
  locked,
  isInstant,
  isHistoryGeo,
  isRevealedRight,
  isRevealedChosenWrong,
  shouldShake,
  onSelect,
}) => {
  const { playFeedback } = useTheme();
  const { ripples, spawnRipple } = useRipple();

  let cardStyle: React.CSSProperties = {
    backgroundColor: 'var(--bg-surface-subtle)',
    borderColor: 'var(--border-subtle)',
    color: 'var(--text-primary)',
  };
  let badgeStyle: React.CSSProperties = {
    backgroundColor: 'var(--bg-card-elevated)',
    color: isHistoryGeo ? 'var(--accent-hg-text)' : 'var(--accent-gold-text)',
    borderColor: isHistoryGeo ? 'var(--accent-hg-border)' : 'var(--border-gold)',
  };

  if (locked) {
    if (isRevealedRight) {
      cardStyle = {
        backgroundColor: 'var(--success-bg)',
        borderColor: 'var(--success-border)',
        color: 'var(--success-text)',
      };
      badgeStyle = {
        backgroundColor: 'var(--success-border)',
        color: '#FFFFFF',
        borderColor: 'var(--success-border)',
      };
    } else if (isRevealedChosenWrong) {
      cardStyle = {
        backgroundColor: 'var(--error-bg)',
        borderColor: 'var(--error-border)',
        color: 'var(--error-text)',
      };
      badgeStyle = {
        backgroundColor: 'var(--error-border)',
        color: '#FFFFFF',
        borderColor: 'var(--error-border)',
      };
    } else {
      cardStyle = {
        backgroundColor: 'var(--bg-surface-subtle)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-secondary)',
        opacity: 0.72,
      };
      badgeStyle = {
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-secondary)',
      };
    }
  } else if (selected) {
    cardStyle = {
      backgroundColor: isHistoryGeo
        ? 'var(--accent-hg-soft)'
        : 'var(--accent-islamic-soft)',
      borderColor: isHistoryGeo ? 'var(--accent-hg)' : 'var(--accent-gold)',
      color: 'var(--text-primary)',
      boxShadow: 'var(--shadow-card)',
    };
    badgeStyle = {
      background: isHistoryGeo ? 'var(--btn-amber-bg)' : 'var(--btn-gold-bg)',
      color: isHistoryGeo ? 'var(--btn-amber-text)' : 'var(--btn-gold-text)',
      borderColor: 'transparent',
    };
  }

  return (
    <button
      type="button"
      disabled={locked}
      onClick={(e) => {
        if (locked) return;
        spawnRipple(e);
        if (!isInstant) {
          playFeedback('tap');
        }
        onSelect();
      }}
      style={cardStyle}
      className={
        'tactile-press relative overflow-hidden w-full min-h-[54px] text-right p-3.5 rounded-xl border transition-all flex items-start gap-3 ' +
        (locked && isRevealedRight ? 'animate-success-glow ' : '') +
        (shouldShake ? 'animate-shake-x ' : '')
      }
    >
      <RippleOverlay ripples={ripples} />
      <span
        style={badgeStyle}
        className="relative z-10 w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 border"
      >
        {OPTION_ARABIC_LABEL[optionKey]}
      </span>
      <span className="relative z-10 font-question flex-1 text-xs sm:text-sm leading-relaxed pt-0.5">
        {text}
      </span>
      {locked && isRevealedRight && (
        <span
          className="relative z-10 inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 mt-0.5 border"
          style={{
            backgroundColor: 'var(--accent-islamic-soft)',
            color: 'var(--success-badge)',
            borderColor: 'var(--success-border)',
          }}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>الصواب</span>
        </span>
      )}
      {locked && isRevealedChosenWrong && (
        <span
          className="relative z-10 inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 mt-0.5 border"
          style={{
            backgroundColor: 'var(--error-bg)',
            color: 'var(--error-badge)',
            borderColor: 'var(--error-border)',
          }}
        >
          <XCircle className="w-3.5 h-3.5" />
          <span>اختيارك</span>
        </span>
      )}
    </button>
  );
};

export const ActiveExamScreen: React.FC = () => {
  const { activeAttempt, recordAnswer, submitExam, navigate, error, clearError } =
    useApp();
  const { playFeedback } = useTheme();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [remainingSec, setRemainingSec] = useState<number>(() => {
    if (!activeAttempt) return 0;
    return Math.max(
      0,
      Math.floor((new Date(activeAttempt.expiresAt).getTime() - Date.now()) / 1000),
    );
  });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [streak, setStreak] = useState(0);
  const [confettiBurstKey, setConfettiBurstKey] = useState(0);
  const [shakeTarget, setShakeTarget] = useState<string | null>(null);
  const autoSubmittedRef = useRef(false);
  const handledFeedbackRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    autoSubmittedRef.current = false;
    setCurrentIndex(0);
    setConfirmOpen(false);
    setStreak(0);
    setConfettiBurstKey(0);
    setShakeTarget(null);
    handledFeedbackRef.current = new Set(
      Object.keys(activeAttempt?.revealedFeedback || {}),
    );
  }, [activeAttempt?.id]);

  const currentQuestionForFx = activeAttempt?.questions[currentIndex] || activeAttempt?.questions[0];
  const currentFeedbackForFx =
    currentQuestionForFx && activeAttempt?.revealedFeedback
      ? activeAttempt.revealedFeedback[currentQuestionForFx.id]
      : undefined;

  useEffect(() => {
    if (!activeAttempt || activeAttempt.feedbackMode !== 'instant') return;
    if (!currentQuestionForFx || !currentFeedbackForFx) return;
    if (handledFeedbackRef.current.has(currentQuestionForFx.id)) return;

    handledFeedbackRef.current.add(currentQuestionForFx.id);
    if (currentFeedbackForFx.isCorrect) {
      setStreak((prev) => prev + 1);
      setConfettiBurstKey((k) => k + 1);
      playFeedback('success');
    } else {
      setStreak(0);
      const token = `${currentQuestionForFx.id}:${currentFeedbackForFx.chosenOption}`;
      setShakeTarget(token);
      playFeedback('error');
      const timer = window.setTimeout(() => {
        setShakeTarget((cur) => (cur === token ? null : cur));
      }, 520);
      return () => window.clearTimeout(timer);
    }
  }, [activeAttempt, currentQuestionForFx, currentFeedbackForFx, playFeedback]);

  useEffect(() => {
    if (!activeAttempt) return;
    const updateClock = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(activeAttempt.expiresAt).getTime() - Date.now()) / 1000),
      );
      setRemainingSec(diff);
      if (diff === 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        setSubmitting(true);
        submitExam().finally(() => setSubmitting(false));
      }
    };
    updateClock();
    const timer = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(timer);
  }, [activeAttempt, submitExam]);

  if (!activeAttempt) {
    return (
      <GlassCard className="p-6 text-center space-y-3">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          لا توجد جلسة اختبار نشطة حالياً.
        </p>
        <ActionButton variant="emerald" onClick={() => navigate('home')}>
          <span>الانتقال إلى الرئيسية</span>
        </ActionButton>
      </GlassCard>
    );
  }

  const isInstant = activeAttempt.feedbackMode === 'instant';
  const isHistoryGeo = activeAttempt.subject === 'history_geo';
  const questions = activeAttempt.questions;
  const total = questions.length;
  const currentQ = questions[currentIndex] || questions[0];
  const answeredCount = Object.keys(activeAttempt.answers).length;
  const unansweredCount = Math.max(0, total - answeredCount);
  const isUrgent = remainingSec <= 60;
  const isWarning = remainingSec > 60 && remainingSec <= 180;

  const revealedMap = activeAttempt.revealedFeedback || {};
  const currentFeedback = currentQ ? revealedMap[currentQ.id] : undefined;
  const liveCorrectCount = Object.values(revealedMap).filter((f) => f.isCorrect).length;

  const handleFinalSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await submitExam();
    } finally {
      setSubmitting(false);
      setConfirmOpen(false);
    }
  };

  const handlePrimaryFinishClick = () => {
    if (isInstant && unansweredCount === 0) {
      handleFinalSubmit();
      return;
    }
    setConfirmOpen(true);
  };

  const timerStyleObj: React.CSSProperties = isUrgent
    ? {
        backgroundColor: 'var(--error-bg)',
        borderColor: 'var(--error-border)',
        color: 'var(--error-badge)',
      }
    : isWarning
      ? {
          backgroundColor: 'var(--warning-bg)',
          borderColor: 'var(--warning-border)',
          color: 'var(--warning-text)',
        }
      : {
          backgroundColor: 'var(--bg-surface-subtle)',
          borderColor: 'var(--border-gold)',
          color: 'var(--accent-gold-text)',
        };

  return (
    <div className="space-y-4 pb-6">
      {error && <StatusAlert type="error" message={error} onClose={clearError} />}

      <GlassCard goldBorder navyAccent={isHistoryGeo} className="p-3.5 sticky top-2 z-20">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span
              className="text-[11px] font-semibold block"
              style={{
                color: isHistoryGeo ? 'var(--accent-hg-text)' : 'var(--accent-gold-text)',
              }}
            >
              {activeAttempt.groupCode} • السؤال {currentIndex + 1} من {total}
            </span>
            <h2
              className="font-display text-xs sm:text-sm font-bold line-clamp-1"
              style={{ color: 'var(--text-primary)' }}
            >
              {activeAttempt.examTitle}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isInstant && (
              <div
                className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 border text-xs font-bold"
                style={{
                  backgroundColor: 'var(--success-bg)',
                  borderColor: 'var(--success-border)',
                  color: 'var(--success-badge)',
                }}
              >
                <Trophy
                  className="w-3.5 h-3.5"
                  style={{ color: 'var(--accent-hg)' }}
                />
                <span>
                  {liveCorrectCount}/{answeredCount}
                </span>
              </div>
            )}

            <div
              style={timerStyleObj}
              className={
                'flex items-center gap-1.5 rounded-xl px-3 py-1.5 border font-mono text-sm font-bold ' +
                (isUrgent ? 'animate-pulse' : '')
              }
            >
              <Clock className="w-4 h-4" />
              <span>{formatTimerClock(remainingSec)}</span>
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex items-center gap-2">
          <div
            className="flex-1 h-2 rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
          >
            <div
              className="h-full transition-all duration-300"
              style={{
                width: Math.round((answeredCount / total) * 100) + '%',
                background: isHistoryGeo
                  ? 'linear-gradient(270deg, var(--accent-hg), var(--accent-islamic))'
                  : 'linear-gradient(270deg, var(--accent-gold), var(--accent-islamic))',
              }}
            />
          </div>
          <span
            className="text-[11px] font-semibold shrink-0"
            style={{
              color: isHistoryGeo ? 'var(--accent-hg-text)' : 'var(--accent-islamic-text)',
            }}
          >
            أجبت على {answeredCount}/{total}
          </span>
        </div>
      </GlassCard>

      <div className="grid grid-cols-10 gap-1.5">
        {questions.map((q, idx) => {
          const fb = revealedMap[q.id];
          const isAnswered = Boolean(activeAttempt.answers[q.id]);
          const isCurrent = idx === currentIndex;

          let gridBtnStyle: React.CSSProperties = {
            backgroundColor: 'var(--bg-surface-subtle)',
            color: 'var(--text-secondary)',
            borderColor: 'var(--border-subtle)',
          };

          if (isCurrent) {
            gridBtnStyle = isHistoryGeo
              ? {
                  background: 'var(--btn-amber-bg)',
                  color: 'var(--btn-amber-text)',
                  borderColor: 'var(--accent-hg)',
                }
              : {
                  background: 'var(--btn-gold-bg)',
                  color: 'var(--btn-gold-text)',
                  borderColor: 'var(--accent-gold)',
                };
          } else if (isInstant && fb) {
            gridBtnStyle = fb.isCorrect
              ? {
                  backgroundColor: 'var(--success-bg)',
                  color: 'var(--success-badge)',
                  borderColor: 'var(--success-border)',
                }
              : {
                  backgroundColor: 'var(--error-bg)',
                  color: 'var(--error-badge)',
                  borderColor: 'var(--error-border)',
                };
          } else if (isAnswered) {
            gridBtnStyle = {
              backgroundColor: 'var(--accent-islamic-soft)',
              color: 'var(--accent-islamic-text)',
              borderColor: 'var(--accent-islamic-border)',
            };
          }

          return (
            <button
              key={q.id}
              onClick={() => {
                playFeedback('tap');
                setCurrentIndex(idx);
              }}
              style={gridBtnStyle}
              className={
                'tactile-press h-8 rounded-lg text-xs font-bold border transition ' +
                (isCurrent ? 'scale-105 shadow-sm' : '')
              }
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {currentQ && (
        <GlassCard navyAccent={isHistoryGeo} className="p-4 sm:p-5 space-y-4">
          <ConfettiBurst burstKey={confettiBurstKey} intense={streak >= 2} />

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span
              className="border px-2.5 py-0.5 rounded-full font-semibold"
              style={
                isHistoryGeo
                  ? {
                      backgroundColor: 'var(--accent-hg-soft)',
                      color: 'var(--accent-hg-text)',
                      borderColor: 'var(--accent-hg-border)',
                    }
                  : {
                      backgroundColor: 'var(--accent-islamic-soft)',
                      color: 'var(--accent-islamic-text)',
                      borderColor: 'var(--accent-islamic-border)',
                    }
              }
            >
              {currentQ.lessonName}
            </span>

            <div className="flex items-center gap-1.5">
              {isInstant && streak >= 2 && (
                <span
                  className="inline-flex items-center gap-1 border px-2 py-0.5 rounded-full font-bold"
                  style={{
                    backgroundColor: 'var(--success-bg)',
                    color: 'var(--success-badge)',
                    borderColor: 'var(--success-border)',
                  }}
                >
                  <Sparkles className="w-3 h-3" />
                  سلسلة: {streak}
                </span>
              )}

              <span
                className="border px-2.5 py-0.5 rounded-full font-semibold"
                style={{
                  backgroundColor: isHistoryGeo
                    ? 'var(--accent-hg-soft)'
                    : 'var(--accent-gold-soft)',
                  color: isHistoryGeo
                    ? 'var(--accent-hg-text)'
                    : 'var(--accent-gold-text)',
                  borderColor: isHistoryGeo
                    ? 'var(--accent-hg-border)'
                    : 'var(--border-gold)',
                }}
              >
                {currentQ.questionType} • {currentQ.difficulty}
              </span>
            </div>
          </div>

          <p
            className="font-question text-base sm:text-lg font-bold leading-relaxed"
            style={{ color: 'var(--text-primary)' }}
          >
            {currentIndex + 1}. {currentQ.questionText}
          </p>

          <div className="space-y-2.5 pt-1">
            {OPTION_KEYS.map((key) => {
              const selected = activeAttempt.answers[currentQ.id] === key;
              const locked = Boolean(isInstant && currentFeedback);
              const isRevealedRight = Boolean(
                currentFeedback && currentFeedback.correctOption === key,
              );
              const isRevealedChosenWrong = Boolean(
                currentFeedback &&
                  currentFeedback.chosenOption === key &&
                  !currentFeedback.isCorrect,
              );

              return (
                <ExamOptionButton
                  key={key}
                  optionKey={key}
                  text={currentQ.options[key]}
                  selected={selected}
                  locked={locked}
                  isInstant={isInstant}
                  isHistoryGeo={isHistoryGeo}
                  isRevealedRight={isRevealedRight}
                  isRevealedChosenWrong={isRevealedChosenWrong}
                  shouldShake={shakeTarget === `${currentQ.id}:${key}`}
                  onSelect={() => recordAnswer(currentQ.id, key)}
                />
              );
            })}
          </div>

          {/* بطاقة تعليل الإجابة الفورية */}
          {isInstant && currentFeedback && (
            <div
              className="animate-fade-slide-up rounded-2xl border p-4 space-y-2.5"
              style={
                currentFeedback.isCorrect
                  ? {
                      backgroundColor: 'var(--success-bg)',
                      borderColor: 'var(--success-border)',
                      color: 'var(--success-text)',
                    }
                  : {
                      backgroundColor: 'var(--info-bg)',
                      borderColor: 'var(--info-border)',
                      color: 'var(--info-text)',
                    }
              }
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className="flex items-center gap-2 font-display text-xs sm:text-sm font-bold"
                  style={{
                    color: currentFeedback.isCorrect
                      ? 'var(--success-badge)'
                      : 'var(--accent-hg-text)',
                  }}
                >
                  <Lightbulb className="w-4 h-4 shrink-0" />
                  <span>تعليل الإجابة</span>
                </div>

                {currentFeedback.isCorrect ? (
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-bold border px-2.5 py-0.5 rounded-full"
                    style={{
                      backgroundColor: 'var(--accent-islamic-soft)',
                      color: 'var(--success-badge)',
                      borderColor: 'var(--success-border)',
                    }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    إجابة صحيحة (+1)
                  </span>
                ) : (
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-bold border px-2.5 py-0.5 rounded-full"
                    style={{
                      backgroundColor: 'var(--error-bg)',
                      color: 'var(--error-badge)',
                      borderColor: 'var(--error-border)',
                    }}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    الصواب: [{OPTION_ARABIC_LABEL[currentFeedback.correctOption]}]
                  </span>
                )}
              </div>

              <p
                className="font-question text-xs sm:text-sm leading-relaxed"
                style={{
                  color: currentFeedback.isCorrect
                    ? 'var(--success-text)'
                    : 'var(--info-text)',
                }}
              >
                {currentFeedback.explanation}
              </p>

              {currentFeedback.wrongOptionsNote && (
                <p
                  className="font-question text-[11px] pt-1.5 border-t leading-relaxed"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <strong style={{ color: 'var(--accent-hg-text)' }}>
                    ملاحظة منهجية:{' '}
                  </strong>
                  {currentFeedback.wrongOptionsNote}
                </p>
              )}

              {currentFeedback.referenceSource && (
                <div
                  className="flex items-center gap-1.5 text-[11px] pt-0.5"
                  style={{ color: 'var(--accent-gold-text)' }}
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>{currentFeedback.referenceSource}</span>
                </div>
              )}
            </div>
          )}
        </GlassCard>
      )}

      {confirmOpen && (
        <GlassCard goldBorder navyAccent={isHistoryGeo} className="animate-fade-slide-up p-4 space-y-3 border-2">
          <div
            className="flex items-center gap-2"
            style={{ color: 'var(--accent-gold-text)' }}
          >
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h4 className="font-display text-sm font-bold">
              تأكيد تسليم ورقة الإجابة للتصحيح
            </h4>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            {unansweredCount > 0
              ? 'تنبيه: لا يزال لديك ' +
                unansweredCount +
                ' سؤالاً دون إجابة. هل تريد التسليم الآن أم العودة لإكمالها؟'
              : 'أجبت على جميع الأسئلة بنجاح! هل أنت مستعد لاعتماد النتيجة وإصدار الشهادة؟'}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <ActionButton
              variant="outline"
              disabled={submitting}
              onClick={() => setConfirmOpen(false)}
            >
              <span>مراجعة الإجابات</span>
            </ActionButton>
            <ActionButton
              variant={isHistoryGeo ? 'amber' : 'gold'}
              disabled={submitting}
              onClick={handleFinalSubmit}
            >
              <span>{submitting ? 'جاري التصحيح...' : 'نعم، سلّم الآن'}</span>
            </ActionButton>
          </div>
        </GlassCard>
      )}

      <div className="flex items-center justify-between gap-2.5">
        <ActionButton
          variant="outline"
          disabled={currentIndex === 0}
          onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
        >
          <ArrowRight className="w-4 h-4" />
          <span>السابق</span>
        </ActionButton>

        {currentIndex < total - 1 ? (
          <ActionButton
            variant={isHistoryGeo ? (currentFeedback ? 'amber' : 'outline') : 'emerald'}
            onClick={() => setCurrentIndex((i) => Math.min(total - 1, i + 1))}
          >
            <span>السؤال التالي</span>
            <ArrowLeft className="w-4 h-4" />
          </ActionButton>
        ) : (
          <ActionButton
            variant={isHistoryGeo ? 'amber' : 'gold'}
            disabled={submitting}
            onClick={handlePrimaryFinishClick}
          >
            <Send className="w-4 h-4" />
            <span>
              {submitting
                ? 'جاري التصحيح...'
                : isInstant
                  ? 'عرض النتيجة النهائية'
                  : 'تسليم الإجابات'}
            </span>
          </ActionButton>
        )}
      </div>

      {currentIndex < total - 1 && !confirmOpen && (
        <ActionButton
          variant={isHistoryGeo ? 'outline' : 'gold'}
          fullWidth
          disabled={submitting}
          onClick={handlePrimaryFinishClick}
        >
          <Send className="w-4 h-4" />
          <span>
            إنهاء وتسليم الاختبار ({answeredCount}/{total})
          </span>
        </ActionButton>
      )}
    </div>
  );
};

export const ExamResultScreen: React.FC = () => {
  const {
    latestResult,
    navigate,
    openReviewForResult,
    groups,
    selectGroupForDetails,
  } = useApp();

  if (!latestResult) {
    return (
      <GlassCard className="p-6 text-center space-y-3">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          لا توجد نتيجة معروضة حالياً.
        </p>
        <ActionButton variant="emerald" onClick={() => navigate('home')}>
          <span>العودة للرئيسية</span>
        </ActionButton>
      </GlassCard>
    );
  }

  const appreciation = getGradeAppreciation(latestResult.score20);
  const recommendedGroup = latestResult.recommendedGroupCode
    ? groups.find((g) => g.code === latestResult.recommendedGroupCode)
    : null;

  return (
    <div className="space-y-4">
      <IslamicArchBanner
        theme="emerald"
        badge={'شهادة رقم: ' + latestResult.certCode}
        title="نتيجة الاختبار التفاعلي"
        subtitle={latestResult.examTitle}
      >
        <div className="mt-3 flex flex-col items-center">
          <ScoreRing score20={latestResult.score20} size={132} />
          <span
            style={appreciation.badgeStyle}
            className={
              'mt-3 inline-block rounded-full border px-3.5 py-1 text-xs font-bold ' +
              appreciation.badgeBg
            }
          >
            {appreciation.label} ({latestResult.percentage}%)
          </span>
        </div>
      </IslamicArchBanner>

      <div className="grid grid-cols-3 gap-2">
        <GlassCard className="p-3 text-center">
          <CheckCircle2
            className="w-4 h-4 mx-auto mb-1"
            style={{ color: 'var(--success-badge)' }}
          />
          <div
            className="font-display text-base font-bold"
            style={{ color: 'var(--success-badge)' }}
          >
            {latestResult.correctCount}
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            إجابة صحيحة
          </div>
        </GlassCard>

        <GlassCard className="p-3 text-center">
          <XCircle
            className="w-4 h-4 mx-auto mb-1"
            style={{ color: 'var(--error-badge)' }}
          />
          <div
            className="font-display text-base font-bold"
            style={{ color: 'var(--error-badge)' }}
          >
            {latestResult.wrongCount}
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            إجابة خاطئة
          </div>
        </GlassCard>

        <GlassCard className="p-3 text-center">
          <Clock
            className="w-4 h-4 mx-auto mb-1"
            style={{ color: 'var(--accent-gold)' }}
          />
          <div
            className="font-display text-xs sm:text-sm font-bold pt-0.5"
            style={{ color: 'var(--accent-gold-text)' }}
          >
            {formatDurationArabic(latestResult.durationSec)}
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            مدة الإنجاز
          </div>
        </GlassCard>
      </div>

      <div
        className="rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
        style={{
          backgroundColor: 'var(--accent-islamic-soft)',
          borderColor: 'var(--accent-islamic-border)',
          color: 'var(--accent-islamic-text)',
        }}
      >
        <div className="flex items-center gap-2 font-bold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            تم تسجيل وإرسال مشاركتك ({latestResult.studentName}) إلى الأستاذ شارف زكرياء.
          </span>
        </div>
      </div>

      {(latestResult.strongLessons.length > 0 ||
        latestResult.weakLessons.length > 0) && (
        <GlassCard className="p-4 space-y-3">
          <h3
            className="font-display text-sm font-bold flex items-center gap-1.5"
            style={{ color: 'var(--accent-gold-text)' }}
          >
            <TrendingUp className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
            <span>التحليل التربوي حسب المحاور والدروس</span>
          </h3>

          {latestResult.strongLessons.length > 0 && (
            <div className="space-y-1.5">
              <span
                className="text-xs font-semibold block"
                style={{ color: 'var(--success-badge)' }}
              >
                نقاط القوة والإتقان (≥ 75%):
              </span>
              {latestResult.strongLessons.map((st) => (
                <div
                  key={st.lesson}
                  className="flex items-center justify-between text-xs border rounded-xl px-3 py-2"
                  style={{
                    backgroundColor: 'var(--success-bg)',
                    borderColor: 'var(--success-border)',
                    color: 'var(--success-text)',
                  }}
                >
                  <span>{st.lesson}</span>
                  <strong style={{ color: 'var(--success-badge)' }}>
                    {st.correct}/{st.total} ({st.percent}%)
                  </strong>
                </div>
              ))}
            </div>
          )}

          {latestResult.weakLessons.length > 0 && (
            <div className="space-y-1.5">
              <span
                className="text-xs font-semibold block"
                style={{ color: 'var(--accent-hg-text)' }}
              >
                محاور تحتاج إلى تثبيت ومراجعة (&lt; 60%):
              </span>
              {latestResult.weakLessons.map((wk) => (
                <div
                  key={wk.lesson}
                  className="flex items-center justify-between text-xs border rounded-xl px-3 py-2"
                  style={{
                    backgroundColor: 'var(--warning-bg)',
                    borderColor: 'var(--warning-border)',
                    color: 'var(--warning-text)',
                  }}
                >
                  <span>{wk.lesson}</span>
                  <strong>
                    {wk.correct}/{wk.total} ({wk.percent}%)
                  </strong>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      )}

      {recommendedGroup && (
        <GlassCard goldBorder className="p-4 space-y-2">
          <div
            className="flex items-center gap-1.5 text-xs font-bold"
            style={{ color: 'var(--accent-gold-text)' }}
          >
            <Target className="w-4 h-4" />
            <span>توصية الأستاذ للمرحلة القادمة:</span>
          </div>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            ننصحك بالانتقال إلى <strong>{recommendedGroup.title}</strong> لتعزيز مكتسباتك.
          </p>
          <ActionButton
            variant="outline"
            fullWidth
            onClick={() => selectGroupForDetails(recommendedGroup)}
          >
            <span>معاينة {recommendedGroup.code}</span>
          </ActionButton>
        </GlassCard>
      )}

      <div className="space-y-2.5">
        <ActionButton
          variant="emerald"
          fullWidth
          onClick={() => openReviewForResult(latestResult)}
        >
          <FileSearch className="w-4 h-4" />
          <span>
            {latestResult.wrongCount > 0
              ? `مراجعة الأخطاء والتعليل (${latestResult.wrongCount} أخطاء)`
              : 'عرض التصحيح النموذجي والتفسير المفصّل'}
          </span>
        </ActionButton>

        <ActionButton
          variant="gold"
          fullWidth
          onClick={() => navigate('certificates')}
        >
          <Award className="w-4 h-4" />
          <span>استخراج شهادة النجاح (PDF A4)</span>
        </ActionButton>

        <ActionButton
          variant="outline"
          fullWidth
          onClick={() => navigate('home')}
        >
          <Home className="w-4 h-4" />
          <span>العودة إلى الرئيسية</span>
        </ActionButton>
      </div>
    </div>
  );
};

export const ExamReviewScreen: React.FC = () => {
  const { latestResult, navigate } = useApp();
  const { playFeedback } = useTheme();
  const [filter, setFilter] = useState<'all' | 'wrong' | 'correct'>(() =>
    latestResult && latestResult.wrongCount > 0 ? 'wrong' : 'all',
  );

  useEffect(() => {
    if (latestResult) {
      setFilter(latestResult.wrongCount > 0 ? 'wrong' : 'all');
    }
  }, [latestResult?.id]);

  const items = useMemo(() => {
    if (!latestResult) return [];
    if (filter === 'wrong') return latestResult.review.filter((r) => !r.isCorrect);
    if (filter === 'correct') return latestResult.review.filter((r) => r.isCorrect);
    return latestResult.review;
  }, [latestResult, filter]);

  if (!latestResult) {
    return (
      <GlassCard className="p-6 text-center space-y-3">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          لا يوجد تصحيح متاح للعرض.
        </p>
        <ActionButton variant="emerald" onClick={() => navigate('achievements')}>
          <span>الانتقال إلى سجل الإنجازات</span>
        </ActionButton>
      </GlassCard>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button
          onClick={() => {
            playFeedback('tap');
            navigate('result');
          }}
          style={{ color: 'var(--accent-gold-text)' }}
          className="tactile-press inline-flex items-center gap-1.5 text-xs hover:underline font-bold"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة إلى النتيجة</span>
        </button>
        <span className="text-xs font-bold" style={{ color: 'var(--accent-gold-text)' }}>
          العلامة: {latestResult.score20}/20
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          onClick={() => {
            playFeedback('tap');
            setFilter('all');
          }}
          style={
            filter === 'all'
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
          className="tactile-press py-2 rounded-xl text-xs font-bold border transition"
        >
          الكل ({latestResult.review.length})
        </button>
        <button
          onClick={() => {
            playFeedback('tap');
            setFilter('wrong');
          }}
          style={
            filter === 'wrong'
              ? {
                  backgroundColor: 'var(--error-border)',
                  color: '#FFFFFF',
                  borderColor: 'var(--error-border)',
                }
              : {
                  backgroundColor: 'var(--error-bg)',
                  color: 'var(--error-badge)',
                  borderColor: 'var(--error-border)',
                }
          }
          className="tactile-press py-2 rounded-xl text-xs font-bold border transition"
        >
          الأخطاء ({latestResult.wrongCount})
        </button>
        <button
          onClick={() => {
            playFeedback('tap');
            setFilter('correct');
          }}
          style={
            filter === 'correct'
              ? {
                  backgroundColor: 'var(--success-border)',
                  color: '#FFFFFF',
                  borderColor: 'var(--success-border)',
                }
              : {
                  backgroundColor: 'var(--success-bg)',
                  color: 'var(--success-badge)',
                  borderColor: 'var(--success-border)',
                }
          }
          className="tactile-press py-2 rounded-xl text-xs font-bold border transition"
        >
          الصحيحة ({latestResult.correctCount})
        </button>
      </div>

      <div className="space-y-3.5">
        {items.length === 0 ? (
          <GlassCard className="p-6 text-center text-xs font-semibold">
            <span style={{ color: 'var(--success-badge)' }}>
              ممتاز! لا توجد أخطاء في هذا القسم.
            </span>
          </GlassCard>
        ) : (
          items.map((item, idx) => (
            <GlassCard key={item.questionId} className="p-4 space-y-3">
              <div
                className="pr-3 space-y-3 border-r-4"
                style={{
                  borderRightColor: item.isCorrect
                    ? 'var(--success-border)'
                    : 'var(--error-border)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-semibold"
                    style={{ color: 'var(--accent-gold-text)' }}
                  >
                    {item.code} • {item.lessonName}
                  </span>
                  {item.isCorrect ? (
                    <span
                      className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border"
                      style={{
                        backgroundColor: 'var(--success-bg)',
                        color: 'var(--success-badge)',
                        borderColor: 'var(--success-border)',
                      }}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      إجابة صحيحة
                    </span>
                  ) : (
                    <span
                      className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border"
                      style={{
                        backgroundColor: 'var(--error-bg)',
                        color: 'var(--error-badge)',
                        borderColor: 'var(--error-border)',
                      }}
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      {item.chosenOption ? 'إجابة خاطئة' : 'لم يُجب عنه'}
                    </span>
                  )}
                </div>

                <h4
                  className="font-question text-sm sm:text-base font-bold leading-relaxed"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {idx + 1}. {item.questionText}
                </h4>

                <div className="space-y-1.5">
                  {OPTION_KEYS.map((key) => {
                    const isRight = key === item.correctOption;
                    const isChosenWrong = key === item.chosenOption && !isRight;
                    const optStyle: React.CSSProperties = isRight
                      ? {
                          backgroundColor: 'var(--success-bg)',
                          borderColor: 'var(--success-border)',
                          color: 'var(--success-text)',
                        }
                      : isChosenWrong
                        ? {
                            backgroundColor: 'var(--error-bg)',
                            borderColor: 'var(--error-border)',
                            color: 'var(--error-text)',
                          }
                        : {
                            backgroundColor: 'var(--bg-surface-subtle)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-secondary)',
                          };

                    return (
                      <div
                        key={key}
                        style={optStyle}
                        className={
                          'font-question p-2.5 rounded-xl border text-xs flex items-start gap-2.5 ' +
                          (isRight ? 'font-semibold' : '')
                        }
                      >
                        <span className="font-bold shrink-0">
                          [{OPTION_ARABIC_LABEL[key]}]
                        </span>
                        <span className="flex-1">{item.options[key]}</span>
                        {isRight && (
                          <span
                            className="text-[10px] px-1.5 py-0.5 rounded shrink-0 font-bold"
                            style={{
                              backgroundColor: 'var(--accent-islamic-soft)',
                              color: 'var(--success-badge)',
                            }}
                          >
                            الصواب
                          </span>
                        )}
                        {isChosenWrong && (
                          <span
                            className="text-[10px] px-1.5 py-0.5 rounded shrink-0 font-bold"
                            style={{
                              backgroundColor: 'var(--error-bg)',
                              color: 'var(--error-badge)',
                            }}
                          >
                            اختيارك
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div
                  className="animate-fade-slide-up rounded-xl border p-3 space-y-1.5 text-xs"
                  style={{
                    backgroundColor: 'var(--info-bg)',
                    borderColor: 'var(--info-border)',
                    color: 'var(--info-text)',
                  }}
                >
                  <div
                    className="flex items-center gap-1.5 font-bold"
                    style={{ color: 'var(--accent-gold-text)' }}
                  >
                    <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-gold)' }} />
                    <span>التفسير والتعليل المنهجي:</span>
                  </div>
                  <p className="font-question leading-relaxed">{item.explanation}</p>

                  {item.wrongOptionsNote && (
                    <p
                      className="font-question text-[11px] pt-1 border-t"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <strong style={{ color: 'var(--accent-hg-text)' }}>
                        سبب استبعاد البدائل الأخرى:{' '}
                      </strong>
                      {item.wrongOptionsNote}
                    </p>
                  )}

                  {(item.referenceSource || item.pageNumber) && (
                    <div
                      className="flex items-center gap-1.5 text-[11px] pt-1"
                      style={{ color: 'var(--accent-gold-text)' }}
                    >
                      <BookOpen className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        المرجع: {item.referenceSource}
                        {item.pageNumber ? ' (' + item.pageNumber + ')' : ''}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </GlassCard>
          ))
        )}
      </div>
    </div>
  );
};
