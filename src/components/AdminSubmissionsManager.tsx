import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  Globe,
  MessageSquareHeart,
  RefreshCw,
  Search,
  Send,
  Smartphone,
  Trash2,
  Trophy,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useTheme } from '../app/ThemeContext';
import {
  PRESET_TEACHER_BADGES,
  sendBulkTeacherEncouragement,
  sendTeacherEncouragement,
} from '../services/appConfigAndEncouragement';
import {
  formatEditionLabel,
  formatSourcePlatformLabel,
} from '../services/appPlatform';
import {
  deleteAdminSubmission,
  exportSubmissionsToCsv,
  fetchAdminSubmissions,
} from '../services/studentSubmissions';
import type { AppEdition, SourcePlatform, StudentSubmissionRecord } from '../types';
import { formatArabicDate, formatDurationArabic } from '../utils/formatters';
import { ActionButton, GlassCard, StatusAlert } from './GlassUI';

export const AdminSubmissionsManager: React.FC = () => {
  const { playFeedback } = useTheme();
  const [submissions, setSubmissions] = useState<StudentSubmissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [editionFilter, setEditionFilter] = useState<'all' | 'islamic_archive' | AppEdition>('all');
  const [platformFilter, setPlatformFilter] = useState<'all' | SourcePlatform>('all');
  const [lessonFilter, setLessonFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // نافذة تشجيع التلميذ (🏅 / 💬) + تشجيع الكل دفعة واحدة
  const [encouragingTarget, setEncouragingTarget] = useState<StudentSubmissionRecord | null>(null);
  const [bulkEncourageOpen, setBulkEncourageOpen] = useState(false);
  const [bulkOnlyUnencouraged, setBulkOnlyUnencouraged] = useState(true);
  const [badgeDraft, setBadgeDraft] = useState<string>(PRESET_TEACHER_BADGES[0]);
  const [noteDraft, setNoteDraft] = useState<string>('');
  const [savingEncourage, setSavingEncourage] = useState(false);
  const [encourageToast, setEncourageToast] = useState<string | null>(null);

  const loadSubmissions = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError(null);
    try {
      const list = await fetchAdminSubmissions();
      setSubmissions(list);
    } catch (err) {
      setError((err as Error).message || 'تعذّر تحميل مشاركات التلاميذ');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadSubmissions(false);
  }, [loadSubmissions]);

  const lessonOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of submissions) {
      if (item.lessonOrChallenge) set.add(item.lessonOrChallenge);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [submissions]);

  const kpis = useMemo(() => {
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const todayCount = submissions.filter((s) =>
      s.submittedAt.startsWith(todayPrefix),
    ).length;

    const avgPct =
      submissions.length > 0
        ? Math.round(
            submissions.reduce((acc, s) => acc + s.percentage, 0) / submissions.length,
          )
        : 0;

    const avgScore20 =
      submissions.length > 0
        ? Number(
            (
              submissions.reduce((acc, s) => acc + s.score20, 0) / submissions.length
            ).toFixed(2),
          )
        : 0;

    const lessonErrors = new Map<string, number>();
    for (const s of submissions) {
      for (const w of s.wrongAnswers) {
        const key = (w.lessonName || s.lessonOrChallenge || 'غير محدد').trim();
        lessonErrors.set(key, (lessonErrors.get(key) || 0) + 1);
      }
    }

    let hardestLesson = 'لا توجد أخطاء مسجلة بعد';
    let hardestCount = 0;
    for (const [lesson, count] of lessonErrors.entries()) {
      if (count > hardestCount) {
        hardestLesson = lesson;
        hardestCount = count;
      }
    }

    const perfectCount = submissions.filter((s) => s.isPerfectScore).length;
    const v1Count = submissions.filter((s) => (s.appEdition || 'v1_all') === 'v1_all').length;
    const v2Count = submissions.filter((s) => s.appEdition === 'v2_islamic').length;
    const tgCount = submissions.filter((s) => (s.sourcePlatform || s.source) === 'telegram').length;
    const apkCount = submissions.filter((s) => s.sourcePlatform === 'android_apk').length;
    const pwaCount = submissions.filter((s) => s.sourcePlatform === 'pwa').length;
    const webCount = submissions.filter((s) => (s.sourcePlatform || s.source) === 'web').length;

    return {
      todayCount,
      avgPct,
      avgScore20,
      hardestLesson,
      hardestCount,
      perfectCount,
      v1Count,
      v2Count,
      tgCount,
      apkCount,
      pwaCount,
      webCount,
    };
  }, [submissions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const nowMs = Date.now();
    const todayPrefix = new Date().toISOString().slice(0, 10);

    return submissions.filter((s) => {
      const ed: AppEdition = s.appEdition === 'v2_islamic' ? 'v2_islamic' : 'v1_all';
      const plat: SourcePlatform = s.sourcePlatform || (s.source === 'telegram' ? 'telegram' : 'web');

      if (editionFilter === 'islamic_archive' && s.subject !== 'islamic') return false;
      if ((editionFilter === 'v1_all' || editionFilter === 'v2_islamic') && ed !== editionFilter) {
        return false;
      }
      if (platformFilter !== 'all' && plat !== platformFilter) return false;
      if (lessonFilter !== 'all' && s.lessonOrChallenge !== lessonFilter) return false;

      if (dateFilter === 'today' && !s.submittedAt.startsWith(todayPrefix)) return false;
      if (dateFilter === '7d') {
        const ts = Date.parse(s.submittedAt);
        if (Number.isFinite(ts) && nowMs - ts > 7 * 24 * 60 * 60 * 1000) return false;
      }
      if (dateFilter === '30d') {
        const ts = Date.parse(s.submittedAt);
        if (Number.isFinite(ts) && nowMs - ts > 30 * 24 * 60 * 60 * 1000) return false;
      }

      if (!q) return true;
      const haystack =
        `${s.studentName} ${s.telegramUsername} ${s.telegramId} ${s.classGroup} ${s.lessonOrChallenge} ${s.groupCode}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [submissions, search, editionFilter, platformFilter, lessonFilter, dateFilter]);

  const openEncourageModal = (item: StudentSubmissionRecord) => {
    playFeedback('tap');
    setBulkEncourageOpen(false);
    setEncouragingTarget(item);
    setBadgeDraft(item.teacherBadge || PRESET_TEACHER_BADGES[0]);
    setNoteDraft(item.teacherEncouragement || '');
  };

  const unencouragedFiltered = useMemo(
    () => filtered.filter((s) => !s.encouragedAt),
    [filtered],
  );

  const openBulkEncourageModal = () => {
    playFeedback('tap');
    setEncouragingTarget(null);
    setBulkOnlyUnencouraged(unencouragedFiltered.length > 0);
    setBadgeDraft(PRESET_TEACHER_BADGES[0]);
    setNoteDraft('أحسنتم يا أبطال البكالوريا! فخور بمثابرتكم، واصلوا المراجعة بهذا العزم نحو الامتياز.');
    setBulkEncourageOpen(true);
  };

  const handleSendBulkEncouragement = async (e: React.FormEvent) => {
    e.preventDefault();
    const targets = bulkOnlyUnencouraged ? unencouragedFiltered : filtered;
    if (targets.length === 0) return;
    setSavingEncourage(true);
    setError(null);
    try {
      const saved = await sendBulkTeacherEncouragement({
        submissionIds: targets.map((t) => t.id),
        onlyUnencouraged: bulkOnlyUnencouraged,
        teacherBadge: badgeDraft,
        teacherEncouragement: noteDraft,
      });
      const updatedSet = new Set(saved.updatedIds.length > 0 ? saved.updatedIds : targets.map((t) => t.id));
      setSubmissions((prev) =>
        prev.map((item) =>
          updatedSet.has(item.id)
            ? {
                ...item,
                teacherBadge: saved.teacherBadge,
                teacherEncouragement: saved.teacherEncouragement,
                encouragedAt: saved.encouragedAt,
              }
            : item,
        ),
      );
      playFeedback('success');
      setEncourageToast(`تم إرسال التشجيع الجماعي إلى ${saved.updatedCount || targets.length} مشاركة بنجاح 🏅`);
      window.setTimeout(() => setEncourageToast(null), 4500);
      setBulkEncourageOpen(false);
    } catch (err) {
      playFeedback('error');
      setError((err as Error).message || 'تعذّر إرسال التشجيع الجماعي');
    } finally {
      setSavingEncourage(false);
    }
  };

  const handleSendEncouragement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!encouragingTarget) return;
    setSavingEncourage(true);
    setError(null);
    try {
      const saved = await sendTeacherEncouragement({
        submissionId: encouragingTarget.id,
        teacherBadge: badgeDraft,
        teacherEncouragement: noteDraft,
      });
      setSubmissions((prev) =>
        prev.map((item) =>
          item.id === encouragingTarget.id
            ? {
                ...item,
                teacherBadge: saved.teacherBadge,
                teacherEncouragement: saved.teacherEncouragement,
                encouragedAt: saved.encouragedAt,
              }
            : item,
        ),
      );
      playFeedback('success');
      setEncourageToast(`تم إرسال رسالة التشجيع إلى ${encouragingTarget.studentName} بنجاح 🏅`);
      window.setTimeout(() => setEncourageToast(null), 3500);
      setEncouragingTarget(null);
    } catch (err) {
      playFeedback('error');
      setError((err as Error).message || 'تعذّر إرسال رسالة التشجيع');
    } finally {
      setSavingEncourage(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setError(null);
    try {
      playFeedback('tap');
      await deleteAdminSubmission(id);
      setSubmissions((prev) => prev.filter((item) => item.id !== id));
      if (expandedId === id) setExpandedId(null);
      playFeedback('success');
      setEncourageToast('تم حذف مشاركة التلميذ بنجاح عبر دالة الأمان (RPC) ✅');
      window.setTimeout(() => setEncourageToast(null), 3500);
    } catch (err) {
      playFeedback('error');
      setError((err as Error).message || 'تعذّر حذف المشاركة');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-3.5">
      {error && (
        <StatusAlert type="error" message={error} onClose={() => setError(null)} />
      )}
      {encourageToast && (
        <StatusAlert
          type="success"
          message={encourageToast}
          onClose={() => setEncourageToast(null)}
        />
      )}

      {/* 3 بطاقات إحصائية سريعة */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <GlassCard goldBorder className="p-3.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold" style={{ color: 'var(--text-secondary)' }}>
              إجمالي المشاركات اليوم
            </span>
            <Users className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
          </div>
          <div
            className="font-display text-xl font-extrabold"
            style={{ color: 'var(--text-primary)' }}
          >
            {kpis.todayCount}
            <span className="text-xs font-normal mr-1.5" style={{ color: 'var(--text-secondary)' }}>
              من أصل {submissions.length}
            </span>
          </div>
          {kpis.perfectCount > 0 && (
            <div className="text-[10px] font-bold" style={{ color: 'var(--success-badge)' }}>
              🏆 {kpis.perfectCount} علامة كاملة (100%)
            </div>
          )}
        </GlassCard>

        <GlassCard className="p-3.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold" style={{ color: 'var(--text-secondary)' }}>
              متوسط العلامات
            </span>
            <TrendingUp className="w-4 h-4" style={{ color: 'var(--accent-islamic)' }} />
          </div>
          <div
            className="font-display text-xl font-extrabold"
            style={{ color: 'var(--accent-islamic-text)' }}
          >
            {kpis.avgScore20}/20
            <span className="text-xs font-bold mr-1.5" style={{ color: 'var(--accent-gold-text)' }}>
              ({kpis.avgPct}%)
            </span>
          </div>
          <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
            معدل جميع المشاركات المسجلة
          </div>
        </GlassCard>

        <GlassCard className="p-3.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold" style={{ color: 'var(--text-secondary)' }}>
              أكثر درس يخطئ فيه التلاميذ
            </span>
            <AlertCircle className="w-4 h-4" style={{ color: 'var(--error-badge)' }} />
          </div>
          <div
            className="font-display text-xs sm:text-sm font-extrabold line-clamp-2 leading-snug"
            style={{ color: 'var(--text-primary)' }}
          >
            {kpis.hardestLesson}
          </div>
          {kpis.hardestCount > 0 && (
            <div className="text-[10px] font-bold" style={{ color: 'var(--error-badge)' }}>
              {kpis.hardestCount} إجابة خاطئة مسجّلة
            </div>
          )}
        </GlassCard>
      </div>

      {/* إحصائيات تفصيلية حسب المنصة والنسخة (لوحة التحكم الموحدة) */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5 text-center">
        {[
          { label: 'تيليغرام', val: kpis.tgCount, color: 'var(--accent-info-text)' },
          { label: 'تطبيق APK', val: kpis.apkCount, color: 'var(--accent-islamic-text)' },
          { label: 'تطبيق PWA', val: kpis.pwaCount, color: 'var(--accent-gold-text)' },
          { label: 'متصفح الويب', val: kpis.webCount, color: 'var(--text-primary)' },
          { label: 'النسخة 1 (v1)', val: kpis.v1Count, color: 'var(--accent-gold-text)' },
          { label: 'النسخة 2 (v2)', val: kpis.v2Count, color: 'var(--accent-islamic-text)' },
        ].map((stat) => (
          <GlassCard key={stat.label} className="p-2">
            <div className="font-display text-sm font-extrabold" style={{ color: stat.color }}>
              {stat.val}
            </div>
            <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
              {stat.label}
            </div>
          </GlassCard>
        ))}
      </div>

      {/* شريط البحث والفلترة والتصدير */}
      <GlassCard className="p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-bold" style={{ color: 'var(--accent-gold-text)' }}>
            مشاركات التلاميذ ({filtered.length})
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                void loadSubmissions(true);
              }}
              className="tactile-press inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
            <ActionButton
              variant="gold"
              disabled={filtered.length === 0}
              onClick={openBulkEncourageModal}
            >
              <MessageSquareHeart className="w-3.5 h-3.5" />
              <span>
                تشجيع الكل ({unencouragedFiltered.length > 0 ? unencouragedFiltered.length : filtered.length}) 🏅
              </span>
            </ActionButton>
            <ActionButton
              variant="emerald"
              disabled={filtered.length === 0}
              onClick={() => {
                playFeedback('success');
                exportSubmissionsToCsv(filtered);
              }}
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير CSV (Excel)</span>
            </ActionButton>
          </div>
        </div>

        <div className="relative">
          <Search
            className="w-4 h-4 absolute right-3 top-2.5 pointer-events-none"
            style={{ color: 'var(--accent-gold)' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم التلميذ، حساب تيليغرام، القسم، أو اسم الدرس..."
            className="glass-input w-full rounded-xl pr-9 pl-3 py-2 text-xs"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <select
            value={editionFilter}
            onChange={(e) =>
              setEditionFilter(e.target.value as 'all' | 'islamic_archive' | AppEdition)
            }
            className="glass-input rounded-xl px-3 py-2 text-xs"
          >
            <option value="all">الكل (لوحة موحدة v1 + v2)</option>
            <option value="islamic_archive">أرشيف العلوم الإسلامية (v1 + v2)</option>
            <option value="v2_islamic">النسخة 2 (العلوم الإسلامية)</option>
            <option value="v1_all">النسخة 1 (الشاملة)</option>
          </select>

          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as 'all' | SourcePlatform)}
            className="glass-input rounded-xl px-3 py-2 text-xs"
          >
            <option value="all">كل المنصات</option>
            <option value="telegram">تيليغرام</option>
            <option value="android_apk">تطبيق أندرويد (APK)</option>
            <option value="pwa">تطبيق ويب (PWA)</option>
            <option value="web">متصفح الويب</option>
          </select>

          <select
            value={lessonFilter}
            onChange={(e) => setLessonFilter(e.target.value)}
            className="glass-input rounded-xl px-3 py-2 text-xs"
          >
            <option value="all">جميع الدروس والتحديات</option>
            {lessonOptions.map((lesson) => (
              <option key={lesson} value={lesson}>
                {lesson}
              </option>
            ))}
          </select>

          <select
            value={dateFilter}
            onChange={(e) =>
              setDateFilter(e.target.value as 'all' | 'today' | '7d' | '30d')
            }
            className="glass-input rounded-xl px-3 py-2 text-xs"
          >
            <option value="all">كل التواريخ</option>
            <option value="today">اليوم فقط</option>
            <option value="7d">آخر 7 أيام</option>
            <option value="30d">آخر 30 يوماً</option>
          </select>
        </div>
      </GlassCard>

      {/* قائمة المشاركات */}
      {loading ? (
        <GlassCard className="p-6 text-center text-xs">
          <span style={{ color: 'var(--text-secondary)' }}>
            جاري تحميل مشاركات التلاميذ...
          </span>
        </GlassCard>
      ) : filtered.length === 0 ? (
        <GlassCard className="p-6 text-center space-y-1.5">
          <p className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
            لا توجد مشاركات مطابقة للبحث حالياً
          </p>
          <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            ستظهر هنا تلقائياً نتيجة كل تلميذ فور إنهائه لأي تحدٍّ أو تدريب في المنصة.
          </p>
        </GlassCard>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const expanded = expandedId === item.id;
            const passed = item.percentage >= 50;

            return (
              <GlassCard
                key={item.id}
                goldBorder={item.isPerfectScore}
                navyAccent={item.subject === 'history_geo'}
                className="p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      setExpandedId(expanded ? null : item.id);
                    }}
                    className="flex-1 text-right space-y-1 min-w-0"
                  >
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="font-display text-sm font-extrabold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {item.studentName}
                      </span>

                      {item.isPerfectScore && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border"
                          style={{
                            backgroundColor: 'var(--accent-gold-soft)',
                            borderColor: 'var(--border-gold)',
                            color: 'var(--accent-gold-text)',
                          }}
                        >
                          <Trophy className="w-3 h-3" />
                          علامة كاملة
                        </span>
                      )}

                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                        style={
                          item.subject === 'history_geo'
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
                        {item.subject === 'history_geo'
                          ? 'التاريخ والجغرافيا'
                          : 'العلوم الإسلامية'}
                      </span>

                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border"
                        style={{
                          backgroundColor: 'var(--bg-surface-subtle)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {(item.sourcePlatform || item.source) === 'telegram' ? (
                          <Send className="w-2.5 h-2.5" />
                        ) : item.sourcePlatform === 'android_apk' || item.sourcePlatform === 'pwa' ? (
                          <Smartphone className="w-2.5 h-2.5" />
                        ) : (
                          <Globe className="w-2.5 h-2.5" />
                        )}
                        {formatSourcePlatformLabel(item.sourcePlatform || item.source)}
                      </span>

                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                        style={{
                          backgroundColor:
                            item.appEdition === 'v2_islamic'
                              ? 'var(--accent-islamic-soft)'
                              : 'var(--accent-gold-soft)',
                          borderColor:
                            item.appEdition === 'v2_islamic'
                              ? 'var(--accent-islamic-border)'
                              : 'var(--border-gold)',
                          color:
                            item.appEdition === 'v2_islamic'
                              ? 'var(--accent-islamic-text)'
                              : 'var(--accent-gold-text)',
                        }}
                      >
                        {formatEditionLabel(item.appEdition)}
                      </span>
                    </div>

                    {(item.teacherBadge || item.teacherEncouragement) && (
                      <div
                        className="mt-1 inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[10px] font-bold"
                        style={{
                          backgroundColor: 'var(--accent-gold-soft)',
                          borderColor: 'var(--border-gold)',
                          color: 'var(--accent-gold-text)',
                        }}
                      >
                        <Award className="w-3 h-3 shrink-0" />
                        <span>
                          {item.teacherBadge}
                          {item.teacherEncouragement ? ` — «${item.teacherEncouragement}»` : ''}
                        </span>
                      </div>
                    )}

                    <div
                      className="text-xs font-semibold line-clamp-1"
                      style={{ color: 'var(--accent-gold-text)' }}
                    >
                      {item.groupCode ? `[${item.groupCode}] ` : ''}
                      {item.lessonOrChallenge}
                    </div>

                    <div
                      className="flex items-center gap-2.5 flex-wrap text-[11px]"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {item.classGroup && <span>{item.classGroup}</span>}
                      {item.telegramUsername && (
                        <a
                          href={`https://t.me/${item.telegramUsername}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-0.5 hover:underline font-semibold"
                          style={{ color: 'var(--accent-info-text, var(--accent-gold-text))' }}
                        >
                          <span dir="ltr">@{item.telegramUsername}</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatArabicDate(item.submittedAt)}
                      </span>
                      {item.durationSec > 0 && (
                        <span>المدة: {formatDurationArabic(item.durationSec)}</span>
                      )}
                    </div>
                  </button>

                  <div className="shrink-0 text-left flex flex-col items-end gap-1.5">
                    <div
                      className="rounded-xl border px-2.5 py-1 text-center"
                      style={
                        passed
                          ? {
                              backgroundColor: 'var(--success-bg)',
                              borderColor: 'var(--success-border)',
                              color: 'var(--success-badge)',
                            }
                          : {
                              backgroundColor: 'var(--error-bg)',
                              borderColor: 'var(--error-border)',
                              color: 'var(--error-badge)',
                            }
                      }
                    >
                      <div className="font-display text-sm font-extrabold leading-none">
                        {item.correctCount}/{item.totalQuestions}
                      </div>
                      <div className="text-[10px] font-bold mt-0.5">
                        {item.percentage}% ({item.score20}/20)
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEncourageModal(item)}
                        title="تشجيع التلميذ بوسام وتعليق"
                        className="tactile-press inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-extrabold"
                        style={{
                          backgroundColor: 'var(--accent-gold-soft)',
                          borderColor: 'var(--border-gold)',
                          color: 'var(--accent-gold-text)',
                        }}
                      >
                        <MessageSquareHeart className="w-3 h-3" />
                        <span>{item.encouragedAt ? 'تم التشجيع' : 'تشجيع 🏅'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          playFeedback('tap');
                          setExpandedId(expanded ? null : item.id);
                        }}
                        className="tactile-press inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold"
                        style={{
                          backgroundColor: 'var(--bg-surface-subtle)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <span>
                          {item.wrongAnswers.length > 0
                            ? `الأخطاء (${item.wrongAnswers.length})`
                            : 'التفاصيل'}
                        </span>
                        {expanded ? (
                          <ChevronUp className="w-3 h-3" />
                        ) : (
                          <ChevronDown className="w-3 h-3" />
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => handleDelete(item.id)}
                        title="حذف المشاركة"
                        className="tactile-press p-1.5 rounded-lg border disabled:opacity-50"
                        style={{
                          backgroundColor: 'var(--error-bg)',
                          borderColor: 'var(--error-border)',
                          color: 'var(--error-badge)',
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* تفاصيل الإجابات الخاطئة */}
                {expanded && (
                  <div
                    className="animate-fade-slide-up pt-2.5 border-t space-y-2"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    {item.wrongAnswers.length === 0 ? (
                      <div
                        className="rounded-xl border p-3 text-xs font-bold text-center"
                        style={{
                          backgroundColor: 'var(--success-bg)',
                          borderColor: 'var(--success-border)',
                          color: 'var(--success-badge)',
                        }}
                      >
                        أداء ممتاز! أجاب التلميذ على جميع الأسئلة بشكل صحيح دون أي خطأ.
                      </div>
                    ) : (
                      <>
                        <div
                          className="text-xs font-bold"
                          style={{ color: 'var(--error-badge)' }}
                        >
                          الأسئلة التي أخطأ فيها التلميذ ({item.wrongAnswers.length}):
                        </div>
                        <div className="space-y-2">
                          {item.wrongAnswers.map((w, idx) => (
                            <div
                              key={idx}
                              className="rounded-xl border p-3 space-y-1 text-xs"
                              style={{
                                backgroundColor: 'var(--bg-surface-subtle)',
                                borderColor: 'var(--border-subtle)',
                              }}
                            >
                              <div className="font-question font-bold leading-relaxed">
                                {idx + 1}. {w.questionText}
                              </div>
                              <div style={{ color: 'var(--error-badge)' }}>
                                ✗ إجابة التلميذ: {w.chosenText || 'لم يُجب'}
                              </div>
                              <div style={{ color: 'var(--success-badge)' }}>
                                ✓ الإجابة الصحيحة: {w.correctText}
                              </div>
                              {w.explanation && (
                                <div
                                  className="text-[11px] pt-1 border-t leading-relaxed"
                                  style={{
                                    borderColor: 'var(--border-subtle)',
                                    color: 'var(--text-secondary)',
                                  }}
                                >
                                  <strong>التعليل: </strong>
                                  {w.explanation}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>
      )}

      {/* نافذة إرسال وسام وتعليق تشجيعي من الأستاذ للتلميذ */}
      {encouragingTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(2, 6, 23, 0.72)' }}
          onClick={() => setEncouragingTarget(null)}
        >
          <div
            className="animate-fade-slide-up w-full max-w-md rounded-2xl border-2 p-4 space-y-3 shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-card-elevated)',
              borderColor: 'var(--accent-gold)',
              color: 'var(--text-primary)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
                <div>
                  <h4 className="font-display text-sm font-extrabold">
                    تشجيع التلميذ: {encouragingTarget.studentName}
                  </h4>
                  <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    {encouragingTarget.lessonOrChallenge} ({encouragingTarget.score20}/20)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEncouragingTarget(null)}
                className="p-1 opacity-75 hover:opacity-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendEncouragement} className="space-y-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold" style={{ color: 'var(--accent-gold-text)' }}>
                  اختر وساماً تحفيزياً جاهزاً:
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_TEACHER_BADGES.map((b) => {
                    const active = badgeDraft === b;
                    return (
                      <button
                        key={b}
                        type="button"
                        onClick={() => {
                          playFeedback('tap');
                          setBadgeDraft(b);
                        }}
                        className="tactile-press rounded-full border px-2.5 py-1 text-xs font-bold transition"
                        style={
                          active
                            ? {
                                background: 'var(--btn-gold-bg)',
                                color: 'var(--btn-gold-text)',
                                borderColor: 'transparent',
                              }
                            : {
                                backgroundColor: 'var(--bg-surface-subtle)',
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--text-primary)',
                              }
                        }
                      >
                        {b}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold" style={{ color: 'var(--accent-gold-text)' }}>
                  تعليق تشجيعي خاص من الأستاذ شارف زكرياء:
                </label>
                <textarea
                  rows={3}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="مثال: أحسنت يا بطل! مستوى رائع في العقيدة الإسلامية، واصل بهذا العزم نحو الامتياز في البكالوريا..."
                  className="glass-input w-full rounded-xl p-3 text-xs leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <ActionButton
                  type="button"
                  variant="outline"
                  onClick={() => setEncouragingTarget(null)}
                >
                  <span>إلغاء</span>
                </ActionButton>
                <ActionButton type="submit" variant="gold" disabled={savingEncourage}>
                  <Award className="w-4 h-4" />
                  <span>{savingEncourage ? 'جاري الإرسال...' : 'إرسال التشجيع الآن'}</span>
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* نافذة التشجيع الجماعي لجميع المشاركات (بما فيها الأيام السابقة) */}
      {bulkEncourageOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(2, 6, 23, 0.72)' }}
          onClick={() => setBulkEncourageOpen(false)}
        >
          <div
            className="animate-fade-slide-up w-full max-w-md rounded-2xl border-2 p-4 space-y-3 shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-card-elevated)',
              borderColor: 'var(--accent-gold)',
              color: 'var(--text-primary)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
                <div>
                  <h4 className="font-display text-sm font-extrabold">
                    تشجيع جماعي لمشاركات التلاميذ 🏅
                  </h4>
                  <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    يشمل جميع المشاركات الظاهرة بما فيها الأيام السابقة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBulkEncourageOpen(false)}
                className="p-1 opacity-75 hover:opacity-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendBulkEncouragement} className="space-y-3">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setBulkOnlyUnencouraged(true)}
                  className="tactile-press rounded-xl border p-2 font-bold text-center"
                  style={
                    bulkOnlyUnencouraged
                      ? {
                          background: 'var(--btn-gold-bg)',
                          color: 'var(--btn-gold-text)',
                          borderColor: 'transparent',
                        }
                      : {
                          backgroundColor: 'var(--bg-surface-subtle)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }
                  }
                >
                  غير المشجّعين فقط ({unencouragedFiltered.length})
                </button>
                <button
                  type="button"
                  onClick={() => setBulkOnlyUnencouraged(false)}
                  className="tactile-press rounded-xl border p-2 font-bold text-center"
                  style={
                    !bulkOnlyUnencouraged
                      ? {
                          background: 'var(--btn-emerald-bg)',
                          color: 'var(--btn-emerald-text)',
                          borderColor: 'transparent',
                        }
                      : {
                          backgroundColor: 'var(--bg-surface-subtle)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }
                  }
                >
                  كل المشاركات الظاهرة ({filtered.length})
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold" style={{ color: 'var(--accent-gold-text)' }}>
                  اختر الوسام الجماعي:
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_TEACHER_BADGES.map((b) => {
                    const active = badgeDraft === b;
                    return (
                      <button
                        key={b}
                        type="button"
                        onClick={() => {
                          playFeedback('tap');
                          setBadgeDraft(b);
                        }}
                        className="tactile-press rounded-full border px-2.5 py-1 text-xs font-bold transition"
                        style={
                          active
                            ? {
                                background: 'var(--btn-gold-bg)',
                                color: 'var(--btn-gold-text)',
                                borderColor: 'transparent',
                              }
                            : {
                                backgroundColor: 'var(--bg-surface-subtle)',
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--text-primary)',
                              }
                        }
                      >
                        {b}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold" style={{ color: 'var(--accent-gold-text)' }}>
                  رسالة تشجيعية من الأستاذ شارف زكرياء:
                </label>
                <textarea
                  rows={3}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="أحسنتم يا أبطال البكالوريا! واصلوا التألق نحو الامتياز..."
                  className="glass-input w-full rounded-xl p-3 text-xs leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <ActionButton
                  type="button"
                  variant="outline"
                  onClick={() => setBulkEncourageOpen(false)}
                >
                  <span>إلغاء</span>
                </ActionButton>
                <ActionButton
                  type="submit"
                  variant="gold"
                  disabled={
                    savingEncourage ||
                    (bulkOnlyUnencouraged ? unencouragedFiltered.length : filtered.length) === 0
                  }
                >
                  <Award className="w-4 h-4" />
                  <span>
                    {savingEncourage
                      ? 'جاري الإرسال...'
                      : `تشجيع (${bulkOnlyUnencouraged ? unencouragedFiltered.length : filtered.length}) الآن`}
                  </span>
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
