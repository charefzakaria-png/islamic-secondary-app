import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, MessageCircleHeart, Sparkles, X } from 'lucide-react';
import { useApp } from '../app/AppContext';
import { useTheme } from '../app/ThemeContext';
import {
  fetchStudentEncouragements,
  getSavedStudentEncouragements,
  getSeenEncouragementIds,
  markEncouragementSeen,
} from '../services/appConfigAndEncouragement';
import { getSavedStudentIdentity } from '../services/studentSubmissions';
import type { TeacherEncouragementRecord } from '../types';
import { formatArabicDate } from '../utils/formatters';
import { ConfettiBurst } from './MicroInteractions';

export const TeacherEncouragementBanner: React.FC = () => {
  const { student } = useApp();
  const { playFeedback } = useTheme();
  const [unread, setUnread] = useState<TeacherEncouragementRecord[]>([]);
  const [confettiKey, setConfettiKey] = useState(0);

  useEffect(() => {
    let mounted = true;
    const identity = getSavedStudentIdentity(student);
    const name = student?.fullName || identity.fullName || '';
    const tgId = student?.telegramId || identity.telegramId || '';
    if (!tgId && name.length < 2) return;

    void fetchStudentEncouragements({ telegramId: tgId, studentName: name }).then(
      (list) => {
        if (!mounted || list.length === 0) return;
        const seenSet = new Set(getSeenEncouragementIds());
        const fresh = list.filter((item) => !seenSet.has(item.id));
        if (fresh.length > 0) {
          setUnread(fresh);
          setConfettiKey((k) => k + 1);
          playFeedback('success');
        }
      },
    );

    return () => {
      mounted = false;
    };
  }, [student?.fullName, student?.telegramId, playFeedback]);

  if (unread.length === 0) return null;

  const active = unread[0];

  const handleDismiss = () => {
    playFeedback('tap');
    markEncouragementSeen(active.id);
    setUnread((prev) => prev.slice(1));
  };

  return (
    <div
      className="animate-fade-slide-up relative overflow-hidden rounded-2xl border-2 p-4 space-y-2.5 shadow-xl"
      style={{
        background: 'var(--banner-islamic-bg)',
        borderColor: 'var(--accent-gold)',
      }}
    >
      <ConfettiBurst burstKey={confettiKey} intense />

      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--accent-gold-soft)',
              borderColor: 'var(--border-gold)',
              color: 'var(--accent-gold-text)',
            }}
          >
            <Award className="w-5 h-5" />
          </div>
          <div>
            <div
              className="font-display text-xs sm:text-sm font-extrabold flex items-center gap-1"
              style={{ color: 'var(--accent-gold-text)' }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>رسالة تشجيع من الأستاذ شارف زكرياء</span>
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              على مشاركتك في: {active.lessonOrChallenge} ({active.score20}/20)
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          className="p-1 opacity-75 hover:opacity-100"
          style={{ color: 'var(--text-secondary)' }}
          aria-label="إغلاق"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {active.teacherBadge && (
        <div
          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold"
          style={{
            backgroundColor: 'var(--accent-gold-soft)',
            borderColor: 'var(--border-gold)',
            color: 'var(--accent-gold-text)',
          }}
        >
          <span>{active.teacherBadge}</span>
        </div>
      )}

      {active.teacherEncouragement && (
        <p
          className="font-question text-xs sm:text-sm leading-relaxed rounded-xl border p-3"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          «{active.teacherEncouragement}»
        </p>
      )}

      <div className="flex items-center justify-between gap-2 pt-1">
        <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
          تم حفظ هذه الرسالة في سجل «إنجازاتي»
          {unread.length > 1 ? ` • (+${unread.length - 1} رسائل أخرى)` : ''}
        </span>
        <button
          type="button"
          onClick={handleDismiss}
          className="tactile-press inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-extrabold"
          style={{
            background: 'var(--btn-gold-bg)',
            color: 'var(--btn-gold-text)',
          }}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>شكراً أستاذ!</span>
        </button>
      </div>
    </div>
  );
};

export const EncouragementsHistorySection: React.FC = () => {
  const { student } = useApp();
  const [items, setItems] = useState<TeacherEncouragementRecord[]>(() =>
    getSavedStudentEncouragements(),
  );

  useEffect(() => {
    let mounted = true;
    const identity = getSavedStudentIdentity(student);
    const name = student?.fullName || identity.fullName || '';
    const tgId = student?.telegramId || identity.telegramId || '';
    if (!tgId && name.length < 2) return;

    void fetchStudentEncouragements({ telegramId: tgId, studentName: name }).then((list) => {
      if (mounted) setItems(list);
    });
    return () => {
      mounted = false;
    };
  }, [student?.fullName, student?.telegramId]);

  if (items.length === 0) return null;

  return (
    <div className="space-y-2.5">
      <h3
        className="font-display text-sm sm:text-base font-bold flex items-center gap-1.5"
        style={{ color: 'var(--accent-gold-text)' }}
      >
        <MessageCircleHeart className="w-4 h-4" />
        <span>أوسمة ورسائل تشجيع الأستاذ شارف زكرياء ({items.length})</span>
      </h3>

      {items.map((item) => (
        <div
          key={item.id}
          className="rounded-2xl border p-3.5 space-y-2"
          style={{
            background: 'var(--banner-islamic-bg)',
            borderColor: 'var(--border-gold)',
          }}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {item.teacherBadge && (
              <span
                className="text-xs font-extrabold px-2.5 py-0.5 rounded-full border"
                style={{
                  backgroundColor: 'var(--accent-gold-soft)',
                  borderColor: 'var(--border-gold)',
                  color: 'var(--accent-gold-text)',
                }}
              >
                {item.teacherBadge}
              </span>
            )}
            <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
              {formatArabicDate(item.encouragedAt)}
            </span>
          </div>

          <div className="text-xs font-bold" style={{ color: 'var(--accent-islamic-text)' }}>
            {item.lessonOrChallenge} — العلامة: {item.score20}/20
          </div>

          {item.teacherEncouragement && (
            <p
              className="font-question text-xs leading-relaxed rounded-xl border p-2.5"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              «{item.teacherEncouragement}»
            </p>
          )}
        </div>
      ))}
    </div>
  );
};
