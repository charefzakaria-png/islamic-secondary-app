import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpenCheck,
  CheckCircle2,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useTheme } from '../app/ThemeContext';
import { recordQuestionAnswered } from '../services/dailyStreak';
import { addMistakeToBank } from '../services/mistakesBank';
import { recordStudentSubmission } from '../services/studentSubmissions';
import type { ReaderFontScale } from '../services/studyProgress';
import { saveQcmBestScore } from '../services/studyProgress';
import type {
  IslamicComparisonTable,
  IslamicQcmItem,
} from '../types/islamicLibrary';
import { ActionButton, GlassCard } from './GlassUI';
import { ConfettiBurst, RippleOverlay, useRipple } from './MicroInteractions';
import { ParentsDuaCard } from './ParentsDuaCard';
import { QuickStudentIdentityBar } from './QuickStudentIdentityBar';

const FONT_SCALE_BODY: Record<ReaderFontScale, string> = {
  sm: 'text-xs leading-relaxed',
  md: 'text-sm leading-relaxed',
  lg: 'text-base leading-loose',
  xl: 'text-[17px] sm:text-lg leading-loose',
};

const FONT_SCALE_QURAN: Record<ReaderFontScale, string> = {
  sm: 'text-base leading-loose',
  md: 'text-lg leading-loose',
  lg: 'text-xl leading-loose',
  xl: 'text-2xl leading-[2.2]',
};

type Segment =
  | { kind: 'text'; value: string }
  | { kind: 'quran'; value: string }
  | { kind: 'hadith'; value: string };

function tokenizeInline(line: string): Segment[] {
  const regex = /(﴿[^﴾]+﴾|\{[^}]{3,}\}|«[^»]{8,}»)/g;
  const parts: Segment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ kind: 'text', value: line.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('﴿') || token.startsWith('{')) {
      parts.push({ kind: 'quran', value: token });
    } else {
      parts.push({ kind: 'hadith', value: token });
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    parts.push({ kind: 'text', value: line.slice(lastIndex) });
  }
  return parts;
}

const renderTextWithKeyword = (text: string): React.ReactNode => {
  const colonIdx = text.indexOf(':');
  if (colonIdx >= 2 && colonIdx <= 46) {
    const label = text.slice(0, colonIdx + 1);
    const rest = text.slice(colonIdx + 1);
    return (
      <>
        <span
          className="font-bold px-1.5 py-0.5 rounded-md ml-1 inline-block"
          style={{
            backgroundColor: 'var(--accent-gold-soft)',
            color: 'var(--accent-gold-text)',
          }}
        >
          {label}
        </span>
        <span>{rest}</span>
      </>
    );
  }
  return text;
};

export const RichIslamicText: React.FC<{
  text: string;
  fontScale?: ReaderFontScale;
}> = ({ text, fontScale = 'md' }) => {
  const lines = useMemo(() => String(text || '').split('\n'), [text]);
  const bodyCls = FONT_SCALE_BODY[fontScale];
  const quranCls = FONT_SCALE_QURAN[fontScale];

  return (
    <div className={`font-question space-y-2 ${bodyCls}`} style={{ color: 'var(--text-primary)' }}>
      {lines.map((raw, idx) => {
        const line = raw.trim();
        if (!line) return null;

        if (line.startsWith('### ')) {
          return (
            <h5
              key={idx}
              className="font-display text-sm sm:text-base font-bold pt-2 flex items-center gap-2"
              style={{ color: 'var(--accent-islamic-text)' }}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--accent-gold)' }}
              />
              <span>{line.slice(4)}</span>
            </h5>
          );
        }

        if (line.startsWith('## ')) {
          return (
            <h4
              key={idx}
              className="font-display text-sm sm:text-base font-extrabold pt-2.5 pb-1 pr-3 border-r-[3px]"
              style={{
                borderRightColor: 'var(--accent-gold)',
                color: 'var(--accent-gold-text)',
              }}
            >
              {line.slice(3)}
            </h4>
          );
        }

        const isStandaloneQuran =
          /^(?:قَالَ(?:\s+اللَّهُ)?\s+تَعَالَى\s*:?\s*)?(?:﴿[^﴾]+﴾|\{[^}]+\})\s*(?:\[[^\]]+\])?[.\s]*$/.test(
            line,
          );
        if (isStandaloneQuran) {
          return (
            <div
              key={idx}
              className="rounded-xl border px-3.5 py-3 my-1.5 text-center"
              style={{
                backgroundColor: 'var(--accent-islamic-soft)',
                borderColor: 'var(--accent-islamic-border)',
              }}
            >
              <p
                className={`font-quran font-semibold ${quranCls}`}
                style={{ color: 'var(--text-primary)' }}
              >
                {line}
              </p>
            </div>
          );
        }

        const isStandaloneHadith =
          /^(?:•\s*نص الحديث\s*:\s*)?(?:عن\s+.*?)?«[^»]{12,}»(?:\s*\[[^\]]+\])?[.\s]*$/i.test(
            line,
          );
        if (isStandaloneHadith) {
          return (
            <div
              key={idx}
              className="rounded-xl border px-3.5 py-3 my-1.5"
              style={{
                backgroundColor: 'var(--accent-gold-soft)',
                borderColor: 'var(--border-gold)',
              }}
            >
              <div
                className="text-[11px] font-bold mb-1 flex items-center gap-1"
                style={{ color: 'var(--accent-gold-text)' }}
              >
                <BookOpenCheck className="w-3.5 h-3.5" />
                <span>الحديث النبوي الشريف</span>
              </div>
              <p className="leading-loose font-medium" style={{ color: 'var(--text-primary)' }}>
                {line}
              </p>
            </div>
          );
        }

        const segments = tokenizeInline(line);
        const isBullet = line.startsWith('•') || line.startsWith('- ');

        return (
          <p
            key={idx}
            className={isBullet ? 'pr-2' : ''}
            style={{ color: 'var(--text-primary)' }}
          >
            {segments.map((seg, sIdx) => {
              if (seg.kind === 'quran') {
                return (
                  <span
                    key={sIdx}
                    className="font-quran font-bold px-1 rounded"
                    style={{
                      color: 'var(--accent-islamic-text)',
                      backgroundColor: 'var(--accent-islamic-soft)',
                    }}
                  >
                    {seg.value}
                  </span>
                );
              }
              if (seg.kind === 'hadith') {
                return (
                  <span
                    key={sIdx}
                    className="font-semibold px-1 rounded"
                    style={{
                      color: 'var(--accent-gold-text)',
                      backgroundColor: 'var(--accent-gold-soft)',
                    }}
                  >
                    {seg.value}
                  </span>
                );
              }
              return (
                <React.Fragment key={sIdx}>
                  {sIdx === 0 && !isBullet ? renderTextWithKeyword(seg.value) : renderTextWithKeyword(seg.value)}
                </React.Fragment>
              );
            })}
          </p>
        );
      })}
    </div>
  );
};

export const IslamicComparisonTableView: React.FC<{
  table: IslamicComparisonTable;
}> = ({ table }) => (
  <GlassCard goldBorder className="p-3.5 space-y-2.5">
    <h4
      className="font-display text-xs sm:text-sm font-bold flex items-center gap-2 pr-2.5 border-r-4"
      style={{
        borderRightColor: 'var(--accent-gold)',
        color: 'var(--accent-gold-text)',
      }}
    >
      <span>{table.title}</span>
    </h4>
    <div
      className="overflow-x-auto rounded-xl border"
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      <table className="w-full min-w-[520px] text-right border-collapse text-xs">
        <thead>
          <tr
            style={{
              backgroundColor: 'var(--accent-islamic-soft)',
              color: 'var(--accent-islamic-text)',
            }}
          >
            {table.headers.map((head, hIdx) => (
              <th
                key={hIdx}
                className="font-display font-bold px-3 py-2.5 border-b whitespace-nowrap"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, rIdx) => (
            <tr
              key={rIdx}
              style={{
                backgroundColor:
                  rIdx % 2 === 0 ? 'transparent' : 'var(--bg-surface-subtle)',
              }}
            >
              {row.map((cell, cIdx) => (
                <td
                  key={cIdx}
                  className={`font-question px-3 py-2.5 border-b align-top leading-relaxed ${
                    cIdx === 0 ? 'font-bold whitespace-nowrap' : ''
                  }`}
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: cIdx === 0 ? 'var(--accent-gold-text)' : 'var(--text-primary)',
                  }}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </GlassCard>
);

const QCM_LABELS = ['أ', 'ب', 'ج', 'د'];

interface QcmOptionBtnProps {
  idx: number;
  label: string;
  answered: boolean;
  isRight: boolean;
  isPickedWrong: boolean;
  shouldShake: boolean;
  onPick: () => void;
}

const QcmOptionBtn: React.FC<QcmOptionBtnProps> = ({
  idx,
  label,
  answered,
  isRight,
  isPickedWrong,
  shouldShake,
  onPick,
}) => {
  const { ripples, spawnRipple } = useRipple();

  let style: React.CSSProperties = {
    backgroundColor: 'var(--bg-surface-subtle)',
    borderColor: 'var(--border-subtle)',
    color: 'var(--text-primary)',
  };
  let badgeStyle: React.CSSProperties = {
    backgroundColor: 'var(--bg-card-elevated)',
    color: 'var(--accent-gold-text)',
    borderColor: 'var(--border-gold)',
  };

  if (answered) {
    if (isRight) {
      style = {
        backgroundColor: 'var(--success-bg)',
        borderColor: 'var(--success-border)',
        color: 'var(--success-text)',
      };
      badgeStyle = {
        backgroundColor: 'var(--success-border)',
        color: '#FFFFFF',
        borderColor: 'var(--success-border)',
      };
    } else if (isPickedWrong) {
      style = {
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
      style = {
        backgroundColor: 'var(--bg-surface-subtle)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-secondary)',
        opacity: 0.72,
      };
    }
  }

  return (
    <button
      type="button"
      disabled={answered}
      onClick={(e) => {
        if (answered) return;
        spawnRipple(e);
        onPick();
      }}
      style={style}
      className={
        'tactile-press relative overflow-hidden w-full min-h-[50px] text-right p-3 rounded-xl border transition-all flex items-start gap-2.5 ' +
        (answered && isRight ? 'animate-success-glow ' : '') +
        (shouldShake ? 'animate-shake-x ' : '')
      }
    >
      <RippleOverlay ripples={ripples} />
      <span
        style={badgeStyle}
        className="relative z-10 w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 border"
      >
        {QCM_LABELS[idx] || idx + 1}
      </span>
      <span className="relative z-10 font-question flex-1 text-xs sm:text-sm leading-relaxed">
        {label}
      </span>
      {answered && isRight && (
        <CheckCircle2
          className="relative z-10 w-4 h-4 shrink-0 mt-0.5"
          style={{ color: 'var(--success-badge)' }}
        />
      )}
      {answered && isPickedWrong && (
        <XCircle
          className="relative z-10 w-4 h-4 shrink-0 mt-0.5"
          style={{ color: 'var(--error-badge)' }}
        />
      )}
    </button>
  );
};

export const IslamicQcmRunner: React.FC<{
  questions: IslamicQcmItem[];
  storageKey: string;
  title?: string;
  lessonTitle?: string;
  groupCode?: string;
  onExit?: () => void;
}> = ({ questions, storageKey, title, lessonTitle, groupCode, onExit }) => {
  const { playFeedback } = useTheme();
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);
  const [shakeIdx, setShakeIdx] = useState<number | null>(null);
  const [wrongItems, setWrongItems] = useState<
    Array<{ item: IslamicQcmItem; chosenText: string }>
  >([]);
  const [done, setDone] = useState(false);
  const startedAtRef = useRef<number>(Date.now());

  if (!questions || questions.length === 0) {
    return (
      <GlassCard className="p-5 text-center text-xs">
        <span style={{ color: 'var(--text-secondary)' }}>
          لا توجد أسئلة QCM مسجلة لهذه الوحدة حالياً.
        </span>
      </GlassCard>
    );
  }

  const currentQ = questions[index] || questions[0];
  const answered = picked !== null;

  const handlePick = (optIdx: number) => {
    if (answered) return;
    setPicked(optIdx);
    recordQuestionAnswered(1);
    if (optIdx === currentQ.correctIndex) {
      setScore((s) => s + 1);
      setStreak((st) => st + 1);
      setConfettiKey((k) => k + 1);
      playFeedback('success');
    } else {
      setStreak(0);
      setShakeIdx(optIdx);
      setWrongItems((prev) => [
        ...prev,
        { item: currentQ, chosenText: currentQ.answers[optIdx] || 'غير محدد' },
      ]);
      const optMap = {
        A: currentQ.answers[0] || '',
        B: currentQ.answers[1] || '',
        C: currentQ.answers[2] || '',
        D: currentQ.answers[3] || '',
      };
      const keys = ['A', 'B', 'C', 'D'] as const;
      addMistakeToBank({
        subject: 'islamic',
        lessonName: lessonTitle || title || 'تدريب QCM',
        questionCode: `${groupCode || storageKey}-Q${index + 1}`,
        questionText: currentQ.question,
        options: optMap,
        correctOption: keys[currentQ.correctIndex] || 'A',
        explanation: currentQ.rationale || '',
        lastChosenOption: keys[optIdx] || null,
      });
      playFeedback('error');
      window.setTimeout(() => setShakeIdx(null), 500);
    }
  };

  const handleNext = () => {
    playFeedback('tap');
    if (index < questions.length - 1) {
      setIndex((i) => i + 1);
      setPicked(null);
      setShakeIdx(null);
    } else {
      saveQcmBestScore(storageKey, score, questions.length);
      const durationSec = Math.max(
        1,
        Math.round((Date.now() - startedAtRef.current) / 1000),
      );
      recordStudentSubmission({
        subject: 'islamic',
        lessonOrChallenge: lessonTitle || title || `تدريب QCM (${storageKey})`,
        groupCode: groupCode || `QCM-${storageKey}`,
        correctCount: score,
        totalQuestions: questions.length,
        durationSec,
        wrongAnswers: wrongItems.map(({ item, chosenText }) => ({
          questionText: item.question,
          chosenText,
          correctText: item.answers[item.correctIndex] || '',
          lessonName: lessonTitle || title,
          explanation: item.rationale || undefined,
        })),
      });
      setDone(true);
    }
  };

  const handleRetry = () => {
    playFeedback('tap');
    setIndex(0);
    setPicked(null);
    setScore(0);
    setStreak(0);
    setWrongItems([]);
    startedAtRef.current = Date.now();
    setDone(false);
  };

  if (done) {
    const pct = Math.round((score / questions.length) * 100);
    return (
      <GlassCard goldBorder className="p-5 space-y-4 text-center">
        <Trophy
          className="w-10 h-10 mx-auto"
          style={{ color: 'var(--accent-gold)' }}
        />
        <div className="space-y-1">
          <h3 className="font-display text-lg font-extrabold">انتهى التدريب!</h3>
          <p className="text-sm font-bold" style={{ color: 'var(--accent-islamic-text)' }}>
            النتيجة: {score} من {questions.length} ({pct}%)
          </p>
        </div>

        {wrongItems.length > 0 && (
          <div className="space-y-2 text-right pt-2">
            <h4
              className="font-display text-xs font-bold"
              style={{ color: 'var(--error-badge)' }}
            >
              تصحيح الأخطاء للمراجعة ({wrongItems.length}):
            </h4>
            {wrongItems.map(({ item: w, chosenText }, wIdx) => (
              <div
                key={wIdx}
                className="rounded-xl border p-3 space-y-1 text-xs"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <p className="font-question font-bold">{w.question}</p>
                <p style={{ color: 'var(--error-badge)' }}>
                  ✗ اختيارك: {chosenText}
                </p>
                <p style={{ color: 'var(--success-badge)' }}>
                  ✓ الصواب: {w.answers[w.correctIndex]}
                </p>
                {w.rationale && (
                  <p style={{ color: 'var(--text-secondary)' }}>
                    <strong>التعليل: </strong>
                    {w.rationale}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
          <ActionButton variant="emerald" fullWidth onClick={handleRetry}>
            <RotateCcw className="w-4 h-4" />
            <span>إعادة التدريب</span>
          </ActionButton>
          {onExit && (
            <ActionButton variant="outline" fullWidth onClick={onExit}>
              <span>العودة</span>
            </ActionButton>
          )}
        </div>
      </GlassCard>
    );
  }

  return (
    <div className="space-y-3">
      <QuickStudentIdentityBar compact />
      <GlassCard className="p-4 space-y-3.5 relative">
      <ConfettiBurst burstKey={confettiKey} intense={streak >= 2} />

      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-bold" style={{ color: 'var(--accent-gold-text)' }}>
          {title ? `${title} • ` : ''}السؤال {index + 1} من {questions.length}
        </span>
        <div className="flex items-center gap-1.5">
          {streak >= 2 && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold"
              style={{
                backgroundColor: 'var(--success-bg)',
                borderColor: 'var(--success-border)',
                color: 'var(--success-badge)',
              }}
            >
              <Sparkles className="w-3 h-3" />
              سلسلة {streak}
            </span>
          )}
          <span
            className="px-2 py-0.5 rounded-full border font-bold text-[11px]"
            style={{
              backgroundColor: 'var(--accent-islamic-soft)',
              borderColor: 'var(--accent-islamic-border)',
              color: 'var(--accent-islamic-text)',
            }}
          >
            النقاط: {score}
          </span>
        </div>
      </div>

      <p className="font-question text-sm sm:text-base font-bold leading-relaxed">
        {currentQ.question}
      </p>

      {!answered && currentQ.hint && (
        <div
          className="rounded-xl border px-3 py-2 text-[11px] flex items-center gap-1.5"
          style={{
            backgroundColor: 'var(--accent-gold-soft)',
            borderColor: 'var(--border-gold)',
            color: 'var(--accent-gold-text)',
          }}
        >
          <Lightbulb className="w-3.5 h-3.5 shrink-0" />
          <span>تلميح: {currentQ.hint}</span>
        </div>
      )}

      <div className="space-y-2">
        {currentQ.answers.map((ans, optIdx) => (
          <QcmOptionBtn
            key={optIdx}
            idx={optIdx}
            label={ans}
            answered={answered}
            isRight={answered && optIdx === currentQ.correctIndex}
            isPickedWrong={answered && optIdx === picked && optIdx !== currentQ.correctIndex}
            shouldShake={shakeIdx === optIdx}
            onPick={() => handlePick(optIdx)}
          />
        ))}
      </div>

      {answered && (
        <div
          className="animate-fade-slide-up rounded-xl border p-3 space-y-1.5 text-xs"
          style={{
            backgroundColor:
              picked === currentQ.correctIndex ? 'var(--success-bg)' : 'var(--info-bg)',
            borderColor:
              picked === currentQ.correctIndex
                ? 'var(--success-border)'
                : 'var(--info-border)',
          }}
        >
          <div
            className="font-bold flex items-center gap-1.5"
            style={{
              color:
                picked === currentQ.correctIndex
                  ? 'var(--success-badge)'
                  : 'var(--accent-gold-text)',
            }}
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>
              {picked === currentQ.correctIndex
                ? 'إجابة صحيحة — أحسنت!'
                : `الصواب: ${currentQ.answers[currentQ.correctIndex]}`}
            </span>
          </div>
          {currentQ.rationale && (
            <p className="font-question leading-relaxed">{currentQ.rationale}</p>
          )}
        </div>
      )}

      {answered && (
        <ActionButton variant="emerald" fullWidth onClick={handleNext}>
          <span>{index === questions.length - 1 ? 'عرض النتيجة النهائية' : 'السؤال التالي'}</span>
        </ActionButton>
      )}
    </GlassCard>
    </div>
  );
};

export const SupervisorFooter: React.FC = () => (
  <footer
    className="mt-4 pt-3 pb-2 border-t text-center text-[11px] space-y-2"
    style={{
      borderColor: 'var(--border-subtle)',
      color: 'var(--text-secondary)',
    }}
  >
    <ParentsDuaCard compact />
    <div className="space-y-0.5">
      <p className="font-bold" style={{ color: 'var(--accent-gold-text)' }}>
        إعداد وإشراف: الأستاذ شارف زكرياء
      </p>
      <p>منصة العلوم الإسلامية للتعليم الثانوي • ثانوية الشهيد محمد الطاهر قدوري – عين التوتة، باتنة</p>
    </div>
  </footer>
);
