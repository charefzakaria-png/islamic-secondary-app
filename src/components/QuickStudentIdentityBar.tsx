import React, { useEffect, useState } from 'react';
import { Check, Edit3, Send, UserCheck } from 'lucide-react';
import { useApp } from '../app/AppContext';
import { useTheme } from '../app/ThemeContext';
import {
  getSavedStudentIdentity,
  saveStudentIdentity,
} from '../services/studentSubmissions';

interface QuickStudentIdentityBarProps {
  compact?: boolean;
}

export const QuickStudentIdentityBar: React.FC<QuickStudentIdentityBarProps> = ({
  compact = false,
}) => {
  const { student } = useApp();
  const { playFeedback } = useTheme();
  const [identity, setIdentity] = useState(() => getSavedStudentIdentity(student));
  const [editing, setEditing] = useState(() => !getSavedStudentIdentity(student).hasExplicitName);
  const [fullName, setFullName] = useState(() => getSavedStudentIdentity(student).fullName);
  const [classGroup, setClassGroup] = useState(() => getSavedStudentIdentity(student).classGroup);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    const fresh = getSavedStudentIdentity(student);
    setIdentity(fresh);
    setFullName(fresh.fullName);
    setClassGroup(fresh.classGroup);
    if (fresh.hasExplicitName) {
      setEditing(false);
    }
  }, [student]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    playFeedback('success');
    const updated = saveStudentIdentity({ fullName, classGroup });
    setIdentity(updated);
    setEditing(false);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  if (!editing && identity.hasExplicitName) {
    return (
      <div
        className={`rounded-2xl border flex items-center justify-between gap-2 flex-wrap ${
          compact ? 'px-3 py-2' : 'px-3.5 py-2.5'
        }`}
        style={{
          backgroundColor: 'var(--accent-islamic-soft)',
          borderColor: 'var(--accent-islamic-border)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <UserCheck
            className="w-4 h-4 shrink-0"
            style={{ color: 'var(--accent-islamic-text)' }}
          />
          <div className="text-xs min-w-0">
            <span style={{ color: 'var(--text-secondary)' }}>المشارك: </span>
            <strong className="font-bold" style={{ color: 'var(--text-primary)' }}>
              {identity.fullName}
            </strong>
            {identity.telegramUsername && (
              <span
                dir="ltr"
                className="mr-1.5 text-[11px] font-semibold"
                style={{ color: 'var(--accent-gold-text)' }}
              >
                @{identity.telegramUsername}
              </span>
            )}
            {identity.classGroup && (
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                {' '}
                • {identity.classGroup}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {savedNotice && (
            <span
              className="text-[11px] font-bold inline-flex items-center gap-1"
              style={{ color: 'var(--success-badge)' }}
            >
              <Check className="w-3.5 h-3.5" />
              تم الحفظ
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              playFeedback('tap');
              setEditing(true);
            }}
            className="tactile-press inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--accent-gold-text)',
            }}
          >
            <Edit3 className="w-3 h-3" />
            <span>تعديل</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSave}
      className="rounded-2xl border p-3.5 space-y-2.5"
      style={{
        backgroundColor: 'var(--bg-surface-subtle)',
        borderColor: 'var(--border-gold)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--accent-gold-text)' }}>
          <Send className="w-3.5 h-3.5 shrink-0" />
          <span>سجّل اسمك لتصل نتيجتك مباشرة للأستاذ شارف زكرياء</span>
        </div>
        {identity.hasExplicitName && (
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="text-[11px] font-bold hover:underline"
            style={{ color: 'var(--text-secondary)' }}
          >
            إلغاء
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <input
          type="text"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="الاسم واللقب (مثال: محمد أمين بن علي)"
          className="glass-input rounded-xl px-3 py-2 text-xs"
        />
        <input
          type="text"
          value={classGroup}
          onChange={(e) => setClassGroup(e.target.value)}
          placeholder="القسم أو الولاية (مثال: 3 ع ت – باتنة)"
          className="glass-input rounded-xl px-3 py-2 text-xs"
        />
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
          يُحفظ اسمك تلقائياً على جهازك فلا تحتاج لإدخاله كل مرة.
        </span>
        <button
          type="submit"
          disabled={!fullName.trim()}
          className="tactile-press rounded-xl px-4 py-1.5 text-xs font-bold disabled:opacity-50"
          style={{
            background: 'var(--btn-emerald-bg)',
            color: 'var(--btn-emerald-text)',
          }}
        >
          حفظ الاسم
        </button>
      </div>
    </form>
  );
};
