import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BookOpen,
  CheckCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Globe,
  Lock,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings2,
  Smartphone,
  Trash2,
  Unlock,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../app/AppContext';
import { useTheme } from '../app/ThemeContext';
import { AdminAppConfigManager } from '../components/AdminAppConfigManager';
import { AdminCurriculumManager } from '../components/AdminCurriculumManager';
import { AdminReelsManager } from '../components/AdminReelsManager';
import { AdminSubmissionsManager } from '../components/AdminSubmissionsManager';
import {
  formatEditionLabel,
  formatSourcePlatformLabel,
} from '../services/appPlatform';
import {
  clearAdminSessionPin,
  fetchAdminVisitsStatsRpc,
  getAdminSessionPin,
  setAdminSessionPin,
  type VisitPlatformStatRow,
} from '../services/appConfigAndEncouragement';
import {
  ActionButton,
  GlassCard,
  IslamicArchBanner,
  StatusAlert,
} from '../components/GlassUI';
import {
  adminDeleteQuestion,
  adminDeleteVisit,
  adminMarkVisitsRead,
  adminSaveGroup,
  adminSaveQuestion,
  adminToggleGroup,
  fetchAdminDashboardData,
  loginAdminWithPasscode,
} from '../services/api';
import type {
  AdminOverviewStats,
  AdminParticipantResult,
  ExamCategory,
  ExamGroup,
  OptionKey,
  PlatformVisitNotification,
  QuestionDifficulty,
  QuestionRecord,
  QuestionType,
  SubjectId,
} from '../types';
import {
  exportResultsToExcel,
  formatArabicDate,
  formatDurationArabic,
} from '../utils/formatters';

function formatRelativeArabicTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'الآن';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return mins === 1 ? 'منذ دقيقة' : mins === 2 ? 'منذ دقيقتين' : `منذ ${mins} دقيقة`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs === 1 ? 'منذ ساعة' : hrs === 2 ? 'منذ ساعتين' : `منذ ${hrs} ساعات`;
  const days = Math.floor(hrs / 24);
  return days === 1 ? 'منذ يوم' : days === 2 ? 'منذ يومين' : `منذ ${days} أيام`;
}

// =========================================================
// الشاشة 13: لوحة تحكم الأستاذ (Admin Dashboard Screen)
// =========================================================
export const AdminDashboardScreen: React.FC = () => {
  const { role, navigate, refreshPlatform, setUnreadVisitsCount } = useApp();
  const { playFeedback } = useTheme();
  const [tab, setTab] = useState<'overview' | 'submissions' | 'config' | 'reels' | 'visits' | 'curriculum' | 'groups'>('submissions');
  const [subjectFilter, setSubjectFilter] = useState<'all' | SubjectId>('all');
  const [visitFilter, setVisitFilter] = useState<'all' | 'unread' | 'telegram' | 'android_apk' | 'pwa' | 'web'>('all');
  const [visitSearch, setVisitSearch] = useState('');
  const [hideAdminVisits, setHideAdminVisits] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshingVisits, setRefreshingVisits] = useState(false);
  const [alert, setAlert] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);

  const [overview, setOverview] = useState<AdminOverviewStats | null>(null);
  const [groups, setGroups] = useState<ExamGroup[]>([]);
  const [participants, setParticipants] = useState<AdminParticipantResult[]>([]);
  const [visits, setVisits] = useState<PlatformVisitNotification[]>([]);
  const [rpcVisitStats, setRpcVisitStats] = useState<VisitPlatformStatRow[]>([]);
  const [sessionPinInput, setSessionPinInput] = useState('');
  const [hasSessionPin, setHasSessionPin] = useState<boolean>(() => {
    try {
      return Boolean(getAdminSessionPin() || localStorage.getItem('bac_islamiya_jwt'));
    } catch {
      return Boolean(getAdminSessionPin());
    }
  });
  const [verifyingPin, setVerifyingPin] = useState(false);

  // نموذج إضافة/تعديل مجموعة
  const [editingGroup, setEditingGroup] = useState<Partial<ExamGroup> | null>(null);

  const loadData = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshingVisits(true);
      try {
        const data = await fetchAdminDashboardData();
        setOverview(data.overview);
        setGroups(data.groups);
        setParticipants(data.participants);
        setVisits(data.visits);
        const unread = data.visits.filter((v) => !v.isRead && !v.isAdminVisit).length;
        setUnreadVisitsCount(unread);
        if (getAdminSessionPin()) {
          try {
            const statsRows = await fetchAdminVisitsStatsRpc();
            setRpcVisitStats(statsRows);
            setHasSessionPin(true);
          } catch {
            // نعرض البيانات المتاحة حتى يعيد الأستاذ تأكيد الرمز السري
          }
        }
      } catch (err) {
        if (!silent) setAlert({ type: 'error', text: (err as Error).message });
      } finally {
        setLoading(false);
        setRefreshingVisits(false);
      }
    },
    [setUnreadVisitsCount],
  );

  useEffect(() => {
    if (role !== 'admin') return;
    loadData(false);
    const intervalId = window.setInterval(() => {
      void loadData(true);
    }, 30000);
    return () => window.clearInterval(intervalId);
  }, [role, loadData]);

  const filteredParticipants = useMemo(() => {
    if (subjectFilter === 'all') return participants;
    return participants.filter((p) => (p.subject || 'islamic') === subjectFilter);
  }, [participants, subjectFilter]);

  const visibleVisitsPool = useMemo(
    () => (hideAdminVisits ? visits.filter((v) => !v.isAdminVisit) : visits),
    [visits, hideAdminVisits],
  );

  const unreadVisitsCountLocal = useMemo(
    () => visits.filter((v) => !v.isRead && !v.isAdminVisit).length,
    [visits],
  );

  const visitStats = useMemo(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const uniqueAccounts = new Set(visibleVisitsPool.map((v) => v.telegramId)).size;
    const todayCount = visibleVisitsPool.filter(
      (v) => v.visitedAt.slice(0, 10) === todayKey,
    ).length;

    const sumRpc = (pred: (r: VisitPlatformStatRow) => boolean) =>
      rpcVisitStats.filter(pred).reduce((acc, r) => acc + r.total_visits, 0);
    const hasRpc = rpcVisitStats.length > 0;

    const tgCount = hasRpc
      ? sumRpc((r) => r.source_platform === 'telegram')
      : visibleVisitsPool.filter(
          (v) => (v.sourcePlatform || v.source) === 'telegram',
        ).length;
    const apkCount = hasRpc
      ? sumRpc((r) => r.source_platform === 'android_apk')
      : visibleVisitsPool.filter(
          (v) => v.sourcePlatform === 'android_apk',
        ).length;
    const pwaCount = hasRpc
      ? sumRpc((r) => r.source_platform === 'pwa')
      : visibleVisitsPool.filter((v) => v.sourcePlatform === 'pwa').length;
    const webCount = hasRpc
      ? sumRpc((r) => r.source_platform === 'web')
      : visibleVisitsPool.filter(
          (v) => (v.sourcePlatform || v.source) === 'web',
        ).length;
    const v1Count = hasRpc
      ? sumRpc((r) => r.app_edition === 'v1_all')
      : visibleVisitsPool.filter(
          (v) => (v.appEdition || 'v1_all') === 'v1_all',
        ).length;
    const v2Count = hasRpc
      ? sumRpc((r) => r.app_edition === 'v2_islamic')
      : visibleVisitsPool.filter(
          (v) => v.appEdition === 'v2_islamic',
        ).length;
    const totalAll = hasRpc
      ? sumRpc(() => true)
      : visibleVisitsPool.length;
    return {
      total: totalAll,
      uniqueAccounts,
      todayCount,
      unread: unreadVisitsCountLocal,
      tgCount,
      apkCount,
      pwaCount,
      webCount,
      v1Count,
      v2Count,
    };
  }, [visibleVisitsPool, unreadVisitsCountLocal, rpcVisitStats]);

  const handleConfirmSessionPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sessionPinInput.trim();
    if (!clean) return;
    setVerifyingPin(true);
    setAlert(null);
    try {
      const loggedIn = await loginAdminWithPasscode(clean);
      const rows = await fetchAdminVisitsStatsRpc(clean).catch(() => []);
      if (!loggedIn && rows.length === 0) {
        throw new Error('الرمز السري غير صحيح');
      }
      setAdminSessionPin(clean);
      setHasSessionPin(true);
      if (rows.length > 0) setRpcVisitStats(rows);
      setSessionPinInput('');
      playFeedback('success');
      await loadData(true);
      setAlert({
        type: 'success',
        text: 'تم تفعيل الجلسة السحابية للأستاذ بنجاح — تعمل جميع دوال التشجيع والحذف والإعدادات مباشرة دون طلب الرمز مجدداً ✅',
      });
    } catch (err) {
      clearAdminSessionPin();
      setHasSessionPin(false);
      playFeedback('error');
      setAlert({
        type: 'error',
        text: (err as Error).message || 'الرمز السري غير صحيح',
      });
    } finally {
      setVerifyingPin(false);
    }
  };

  const filteredVisits = useMemo(() => {
    const q = visitSearch.trim().toLowerCase();
    return visibleVisitsPool.filter((v) => {
      const plat = v.sourcePlatform || (v.source === 'telegram' ? 'telegram' : 'web');
      if (visitFilter === 'unread' && v.isRead) return false;
      if (visitFilter === 'telegram' && plat !== 'telegram') return false;
      if (visitFilter === 'android_apk' && plat !== 'android_apk') return false;
      if (visitFilter === 'pwa' && plat !== 'pwa') return false;
      if (visitFilter === 'web' && plat !== 'web') return false;
      if (!q) return true;
      return `${v.accountName} ${v.telegramUsername} ${v.studentName} ${v.classGroup} ${v.telegramId}`
        .toLowerCase()
        .includes(q);
    });
  }, [visibleVisitsPool, visitFilter, visitSearch]);

  if (role !== 'admin') {
    return (
      <GlassCard className="p-6 text-center space-y-3">
        <p className="text-sm font-bold" style={{ color: 'var(--error-badge)' }}>
          هذه الصفحة مخصصة للأستاذ المشرف فقط.
        </p>
        <ActionButton variant="outline" onClick={() => navigate('about')}>
          <span>الانتقال إلى بوابة تسجيل دخول الأستاذ</span>
        </ActionButton>
      </GlassCard>
    );
  }

  const handleToggle = async (
    groupId: string,
    field: 'is_published' | 'is_open',
    value: boolean,
  ) => {
    try {
      setAlert(null);
      await adminToggleGroup(groupId, field, value);
      await loadData();
      await refreshPlatform();
      setAlert({ type: 'success', text: 'تم تحديث حالة المجموعة بنجاح.' });
    } catch (err) {
      setAlert({ type: 'error', text: (err as Error).message });
    }
  };

  const handleSaveGroupForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGroup?.title || !editingGroup?.code) return;
    try {
      await adminSaveGroup(editingGroup);
      setEditingGroup(null);
      await loadData();
      await refreshPlatform();
      setAlert({ type: 'success', text: 'تم حفظ بيانات المجموعة بنجاح.' });
    } catch (err) {
      setAlert({ type: 'error', text: (err as Error).message });
    }
  };

  const handleMarkVisitsRead = async (visitId?: string) => {
    try {
      playFeedback('tap');
      await adminMarkVisitsRead(visitId);
      setVisits((prev) => {
        const next = prev.map((v) =>
          !visitId || v.id === visitId ? { ...v, isRead: true } : v,
        );
        setUnreadVisitsCount(next.filter((v) => !v.isRead && !v.isAdminVisit).length);
        return next;
      });
    } catch (err) {
      setAlert({ type: 'error', text: (err as Error).message });
    }
  };

  const handleDeleteVisit = async (visitId: string) => {
    try {
      playFeedback('tap');
      await adminDeleteVisit(visitId);
      setVisits((prev) => {
        const next = prev.filter((v) => v.id !== visitId);
        setUnreadVisitsCount(next.filter((v) => !v.isRead && !v.isAdminVisit).length);
        return next;
      });
    } catch (err) {
      setAlert({ type: 'error', text: (err as Error).message });
    }
  };

  return (
    <div className="space-y-4">
      <IslamicArchBanner
        badge="الإدارة التربوية والإشراف"
        title="لوحة تحكم الأستاذ شارف زكرياء"
        subtitle="إدارة المجموعات الاختبارية، مراقبة نتائج التلاميذ، وتصدير الكشوفات"
      >
        <div className="mt-3">
          <ActionButton
            variant="gold"
            onClick={() => navigate('admin_questions')}
          >
            <BookOpen className="w-4 h-4" />
            <span>إدارة بنك الأسئلة ({overview?.totalQuestions ?? 380} سؤال)</span>
          </ActionButton>
        </div>
      </IslamicArchBanner>

      {alert && (
        <StatusAlert
          type={alert.type}
          message={alert.text}
          onClose={() => setAlert(null)}
        />
      )}

      {/* شريط تفعيل الرمز السري (PIN) المؤقت في sessionStorage لتشغيل دوال RPC المحمية */}
      {!hasSessionPin && (
        <GlassCard goldBorder className="p-3.5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-extrabold" style={{ color: 'var(--accent-gold-text)' }}>
            <Lock className="w-4 h-4 shrink-0" />
            <span>أدخل الرمز السري للأستاذ (PIN) لتفعيل دوال التشجيع، الحذف، الإحصائيات وتعديل البكالوريا (يُحفظ مؤقتاً للجلسة فقط)</span>
          </div>
          <form onSubmit={handleConfirmSessionPin} className="flex items-center gap-2">
            <input
              type="password"
              value={sessionPinInput}
              onChange={(e) => setSessionPinInput(e.target.value)}
              placeholder="الرمز السري (PIN)..."
              className="glass-input flex-1 rounded-xl px-3 py-2 text-xs"
            />
            <ActionButton type="submit" variant="gold" disabled={verifyingPin || !sessionPinInput.trim()}>
              <span>{verifyingPin ? 'جاري التحقق...' : 'تفعيل الجلسة'}</span>
            </ActionButton>
          </form>
        </GlassCard>
      )}

      {/* تنبيه إشعارات الزيارات الجديدة (للمسؤول فقط) */}
      {unreadVisitsCountLocal > 0 && tab !== 'visits' && (
        <GlassCard goldBorder className="p-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-bold">
              <span
                className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'rgba(239, 68, 68, 0.16)',
                  color: '#EF4444',
                }}
              >
                <Bell className="w-4 h-4" />
              </span>
              <span style={{ color: 'var(--text-primary)' }}>
                لديك{' '}
                <strong style={{ color: 'var(--accent-gold-text)' }}>
                  {unreadVisitsCountLocal}
                </strong>{' '}
                {unreadVisitsCountLocal === 1
                  ? 'إشعار زيارة جديد للمنصة'
                  : 'إشعارات زيارات جديدة للمنصة'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                setTab('visits');
              }}
              className="tactile-press rounded-xl px-3 py-1.5 text-xs font-bold"
              style={{
                background: 'var(--btn-gold-bg)',
                color: 'var(--btn-gold-text)',
              }}
            >
              عرض الزوار الآن
            </button>
          </div>
        </GlassCard>
      )}

      {/* بطاقات الإحصائيات العامة */}
      {overview && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <GlassCard className="p-3 text-center">
            <Users
              className="w-4 h-4 mx-auto mb-1"
              style={{ color: 'var(--accent-gold)' }}
            />
            <div
              className="font-display text-lg font-extrabold"
              style={{ color: 'var(--text-primary)' }}
            >
              {overview.totalStudents}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              تلميذ مسجل
            </div>
          </GlassCard>

          <GlassCard className="p-3 text-center">
            <CheckCircle2
              className="w-4 h-4 mx-auto mb-1"
              style={{ color: 'var(--accent-islamic)' }}
            />
            <div
              className="font-display text-lg font-extrabold"
              style={{ color: 'var(--text-primary)' }}
            >
              {overview.totalAttempts}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              محاولة منجزة
            </div>
          </GlassCard>

          <GlassCard className="p-3 text-center">
            <div
              className="font-display text-lg font-extrabold pt-1"
              style={{ color: 'var(--accent-gold-text)' }}
            >
              {overview.averageScore20}/20
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              المعدل العام
            </div>
          </GlassCard>

          <GlassCard className="p-3 text-center">
            <div
              className="font-display text-lg font-extrabold pt-1"
              style={{ color: 'var(--accent-info-text)' }}
            >
              {overview.passRatePercent}%
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              نسبة النجاح
            </div>
          </GlassCard>
        </div>
      )}

      {/* التبويبات */}
      <div
        className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 p-1.5 rounded-2xl border"
        style={{
          backgroundColor: 'var(--bg-surface-subtle)',
          borderColor: 'var(--border-gold)',
        }}
      >
        <button
          onClick={() => {
            playFeedback('tap');
            setTab('submissions');
          }}
          style={
            tab === 'submissions'
              ? {
                  background: 'var(--btn-gold-bg)',
                  color: 'var(--btn-gold-text)',
                }
              : { color: 'var(--text-secondary)' }
          }
          className="tactile-press py-2 px-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition shadow-sm inline-flex items-center justify-center gap-1"
        >
          <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
          <span>مشاركات التلاميذ</span>
        </button>

        <button
          onClick={() => {
            playFeedback('tap');
            setTab('reels');
          }}
          style={
            tab === 'reels'
              ? {
                  background: 'var(--btn-emerald-bg)',
                  color: 'var(--btn-emerald-text)',
                }
              : { color: 'var(--text-secondary)' }
          }
          className="tactile-press py-2 px-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition shadow-sm inline-flex items-center justify-center gap-1"
        >
          <PlayCircle className="w-3.5 h-3.5 shrink-0" />
          <span>إدارة الريلز</span>
        </button>

        <button
          onClick={() => {
            playFeedback('tap');
            setTab('overview');
          }}
          style={
            tab === 'overview'
              ? {
                  background: 'var(--btn-emerald-bg)',
                  color: 'var(--btn-emerald-text)',
                }
              : { color: 'var(--text-secondary)' }
          }
          className="tactile-press py-2 px-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition shadow-sm"
        >
          النتائج ({participants.length})
        </button>

        <button
          onClick={() => {
            playFeedback('tap');
            setTab('visits');
          }}
          style={
            tab === 'visits'
              ? {
                  background: 'var(--btn-emerald-bg)',
                  color: 'var(--btn-emerald-text)',
                }
              : { color: 'var(--text-secondary)' }
          }
          className="tactile-press py-2 px-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition shadow-sm inline-flex items-center justify-center gap-1"
        >
          <Bell className="w-3.5 h-3.5 shrink-0" />
          <span>الزوار</span>
          {unreadVisitsCountLocal > 0 ? (
            <span
              className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-extrabold text-white"
              style={{ backgroundColor: '#EF4444' }}
            >
              {unreadVisitsCountLocal}
            </span>
          ) : (
            <span className="opacity-80">({visitStats.total})</span>
          )}
        </button>

        <button
          onClick={() => {
            playFeedback('tap');
            setTab('curriculum');
          }}
          style={
            tab === 'curriculum'
              ? {
                  background: 'var(--btn-emerald-bg)',
                  color: 'var(--btn-emerald-text)',
                }
              : { color: 'var(--text-secondary)' }
          }
          className="tactile-press py-2 px-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition shadow-sm"
        >
          الدروس والمخططات
        </button>

        <button
          onClick={() => {
            playFeedback('tap');
            setTab('groups');
          }}
          style={
            tab === 'groups'
              ? {
                  background: 'var(--btn-gold-bg)',
                  color: 'var(--btn-gold-text)',
                }
              : { color: 'var(--text-secondary)' }
          }
          className="tactile-press py-2 px-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition shadow-sm"
        >
          المجموعات ({groups.length})
        </button>

        <button
          onClick={() => {
            playFeedback('tap');
            setTab('config');
          }}
          style={
            tab === 'config'
              ? {
                  background: 'var(--btn-gold-bg)',
                  color: 'var(--btn-gold-text)',
                }
              : { color: 'var(--text-secondary)' }
          }
          className="tactile-press col-span-2 sm:col-span-3 py-2 px-2 rounded-xl text-[11px] sm:text-xs font-bold transition shadow-sm inline-flex items-center justify-center gap-1.5"
        >
          <Settings2 className="w-3.5 h-3.5 shrink-0" />
          <span>البكالوريا والتحديثات (app_config)</span>
        </button>
      </div>

      {loading ? (
        <GlassCard className="p-6 text-center text-xs">
          <span style={{ color: 'var(--text-secondary)' }}>
            جاري تحميل بيانات لوحة التحكم...
          </span>
        </GlassCard>
      ) : tab === 'overview' ? (
        <div className="space-y-3">
          {/* تنبيه سريع: جميع مشاركات الأيام السابقة مدمجة في تبويب المشاركات للتشجيع الفردي أو الجماعي */}
          <GlassCard goldBorder className="p-3 flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-bold" style={{ color: 'var(--accent-gold-text)' }}>
              🏅 لتشجيع مشاركات الأيام السابقة أو «تشجيع الكل» دفعة واحدة افتح تبويب «مشاركات التلاميذ»
            </span>
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                setTab('submissions');
              }}
              className="tactile-press rounded-xl px-3 py-1.5 text-xs font-extrabold"
              style={{
                background: 'var(--btn-gold-bg)',
                color: 'var(--btn-gold-text)',
              }}
            >
              فتح مشاركات التلاميذ للتشجيع 🏅
            </button>
          </GlassCard>

          {/* تصفية النتائج حسب المادة */}
          <div
            className="grid grid-cols-3 gap-1.5 p-1 rounded-xl border text-xs"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                setSubjectFilter('all');
              }}
              style={
                subjectFilter === 'all'
                  ? {
                      background: 'var(--btn-gold-bg)',
                      color: 'var(--btn-gold-text)',
                    }
                  : { color: 'var(--text-secondary)' }
              }
              className="tactile-press py-1.5 rounded-lg font-bold transition"
            >
              الكل ({participants.length})
            </button>
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                setSubjectFilter('islamic');
              }}
              style={
                subjectFilter === 'islamic'
                  ? {
                      background: 'var(--btn-emerald-bg)',
                      color: 'var(--btn-emerald-text)',
                    }
                  : { color: 'var(--text-secondary)' }
              }
              className="tactile-press py-1.5 rounded-lg font-bold transition"
            >
              العلوم الإسلامية
            </button>
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                setSubjectFilter('history_geo');
              }}
              style={
                subjectFilter === 'history_geo'
                  ? {
                      background: 'var(--btn-amber-bg)',
                      color: 'var(--btn-amber-text)',
                    }
                  : { color: 'var(--text-secondary)' }
              }
              className="tactile-press py-1.5 rounded-lg font-bold transition"
            >
              التاريخ والجغرافيا
            </button>
          </div>

          {/* أزرار تصدير النتائج */}
          <div className="grid grid-cols-2 gap-2">
            <ActionButton
              variant="emerald"
              disabled={filteredParticipants.length === 0}
              onClick={() => exportResultsToExcel(filteredParticipants, 'xlsx')}
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>تصدير Excel (.xlsx)</span>
            </ActionButton>
            <ActionButton
              variant="outline"
              disabled={filteredParticipants.length === 0}
              onClick={() => exportResultsToExcel(filteredParticipants, 'csv')}
            >
              <Download className="w-4 h-4" />
              <span>تصدير CSV</span>
            </ActionButton>
          </div>

          {filteredParticipants.length === 0 ? (
            <GlassCard className="p-6 text-center text-xs">
              <span style={{ color: 'var(--text-secondary)' }}>
                لا توجد نتائج مسجلة في هذا التصنيف بعد.
              </span>
            </GlassCard>
          ) : (
            filteredParticipants.map((p) => (
              <GlassCard
                key={p.resultId}
                navyAccent={p.subject === 'history_geo'}
                className="p-3.5 space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h4
                        className="font-display text-sm font-bold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {p.studentName}
                      </h4>
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                        style={
                          p.subject === 'history_geo'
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
                        {p.subject === 'history_geo' ? 'التاريخ والجغرافيا' : 'العلوم الإسلامية'}
                      </span>
                    </div>
                    <p
                      className="text-[11px] mt-0.5"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {p.classGroup} • {p.examTitle}
                    </p>
                  </div>
                  <div className="text-left shrink-0">
                    <span
                      className="font-display text-base font-extrabold"
                      style={{ color: 'var(--accent-gold-text)' }}
                    >
                      {p.score20}/20
                    </span>
                    <span
                      className="block text-[10px] font-semibold"
                      style={{ color: 'var(--success-badge)' }}
                    >
                      {formatDurationArabic(p.durationSec)}
                    </span>
                  </div>
                </div>
                <div
                  className="flex items-center justify-between text-[10px] pt-1 border-t"
                  style={{
                    color: 'var(--text-secondary)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <span>الشهادة: {p.certCode}</span>
                  <span>{formatArabicDate(p.createdAt)}</span>
                </div>
              </GlassCard>
            ))
          )}
        </div>
      ) : tab === 'visits' ? (
        <div className="space-y-3">
          {/* إحصائيات الزيارات والإشعارات (للمسؤول فقط) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <GlassCard className="p-2.5 text-center">
              <div
                className="font-display text-base font-extrabold"
                style={{ color: 'var(--text-primary)' }}
              >
                {visitStats.total}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                إجمالي الزيارات
              </div>
            </GlassCard>
            <GlassCard className="p-2.5 text-center">
              <div
                className="font-display text-base font-extrabold"
                style={{ color: 'var(--accent-islamic-text)' }}
              >
                {visitStats.uniqueAccounts}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                حسابات فريدة
              </div>
            </GlassCard>
            <GlassCard className="p-2.5 text-center">
              <div
                className="font-display text-base font-extrabold"
                style={{ color: 'var(--accent-gold-text)' }}
              >
                {visitStats.todayCount}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                زيارات اليوم
              </div>
            </GlassCard>
            <GlassCard className="p-2.5 text-center">
              <div
                className="font-display text-base font-extrabold"
                style={{ color: visitStats.unread > 0 ? '#EF4444' : 'var(--accent-info-text)' }}
              >
                {visitStats.unread}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                إشعارات جديدة
              </div>
            </GlassCard>
          </div>

          {/* شريط الأدوات: تحديث + تحديد الكل كمقروء + بحث وتصفية */}
          <GlassCard className="p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void loadData(true)}
                  disabled={refreshingVisits}
                  className="tactile-press inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--bg-surface-subtle)',
                    borderColor: 'var(--border-gold)',
                    color: 'var(--accent-gold-text)',
                  }}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingVisits ? 'animate-spin' : ''}`} />
                  <span>تحديث</span>
                </button>

                {unreadVisitsCountLocal > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleMarkVisitsRead()}
                    className="tactile-press inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold"
                    style={{
                      background: 'var(--btn-emerald-bg)',
                      color: 'var(--btn-emerald-text)',
                    }}
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>تحديد الكل كمقروء</span>
                  </button>
                )}
              </div>

              <label
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer select-none"
                style={{ color: 'var(--text-secondary)' }}
              >
                <input
                  type="checkbox"
                  checked={hideAdminVisits}
                  onChange={(e) => setHideAdminVisits(e.target.checked)}
                />
                <span>إخفاء زيارات المشرف</span>
              </label>
            </div>

            <div className="relative">
              <Search
                className="w-4 h-4 absolute right-3 top-2.5 pointer-events-none"
                style={{ color: 'var(--accent-gold)' }}
              />
              <input
                type="text"
                value={visitSearch}
                onChange={(e) => setVisitSearch(e.target.value)}
                placeholder="ابحث باسم الحساب، @username، الاسم المسجل أو القسم..."
                className="glass-input w-full rounded-xl pr-9 pl-3 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center pt-1">
              {[
                { label: 'تيليغرام', val: visitStats.tgCount },
                { label: 'تطبيق APK', val: visitStats.apkCount },
                { label: 'PWA', val: visitStats.pwaCount },
                { label: 'ويب', val: visitStats.webCount },
                { label: 'النسخة 1', val: visitStats.v1Count },
                { label: 'النسخة 2', val: visitStats.v2Count },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-lg border py-1.5 px-1"
                  style={{
                    backgroundColor: 'var(--bg-surface-subtle)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="font-display text-xs font-extrabold" style={{ color: 'var(--accent-gold-text)' }}>
                    {s.val}
                  </div>
                  <div className="text-[9px]" style={{ color: 'var(--text-secondary)' }}>
                    {s.label}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-[11px]">
              {(
                [
                  ['all', 'الكل'],
                  ['unread', `جديد (${visitStats.unread})`],
                  ['telegram', 'تيليغرام'],
                  ['android_apk', 'تطبيق APK'],
                  ['pwa', 'PWA'],
                  ['web', 'المتصفح'],
                ] as const
              ).map(([fKey, fLbl]) => {
                const active = visitFilter === fKey;
                return (
                  <button
                    key={fKey}
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      setVisitFilter(fKey);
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
                    className="tactile-press py-1.5 rounded-lg border font-bold transition"
                  >
                    {fLbl}
                  </button>
                );
              })}
            </div>
          </GlassCard>

          {/* قائمة إشعارات الزوار بأسماء الحسابات */}
          {filteredVisits.length === 0 ? (
            <GlassCard className="p-6 text-center text-xs space-y-1">
              <Bell
                className="w-6 h-6 mx-auto opacity-60"
                style={{ color: 'var(--accent-gold)' }}
              />
              <div className="font-bold" style={{ color: 'var(--text-primary)' }}>
                لا توجد إشعارات زيارات مطابقة حالياً
              </div>
              <p style={{ color: 'var(--text-secondary)' }}>
                ستظهر هنا فوراً أسماء الحسابات التي تزور المنصة عبر تيليغرام أو المتصفح.
              </p>
            </GlassCard>
          ) : (
            <div className="space-y-2.5">
              {filteredVisits.map((v) => {
                const isUnread = !v.isRead && !v.isAdminVisit;
                return (
                  <GlassCard
                    key={v.id}
                    goldBorder={isUnread}
                    className="p-3.5 space-y-2 transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {isUnread && (
                            <span
                              className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-extrabold text-white"
                              style={{ backgroundColor: '#EF4444' }}
                            >
                              جديد
                            </span>
                          )}
                          <span
                            className="font-display text-sm font-extrabold"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {v.accountName}
                          </span>
                          {v.telegramUsername && (
                            <a
                              href={`https://t.me/${v.telegramUsername}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold border hover:underline"
                              style={{
                                backgroundColor: 'var(--accent-info-soft, var(--bg-surface-subtle))',
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--accent-info-text, var(--accent-gold-text))',
                              }}
                            >
                              <span dir="ltr">@{v.telegramUsername}</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                        </div>

                        {v.studentName && v.studentName !== v.accountName && (
                          <div
                            className="text-xs flex items-center gap-1"
                            style={{ color: 'var(--accent-islamic-text)' }}
                          >
                            <UserCheck className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              الاسم المسجّل: <strong>{v.studentName}</strong>
                              {v.classGroup ? ` • ${v.classGroup}` : ''}
                            </span>
                          </div>
                        )}

                        {(!v.studentName || v.studentName === v.accountName) && v.classGroup && (
                          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                            القسم: {v.classGroup}
                          </div>
                        )}
                      </div>

                      <div className="shrink-0 flex flex-col items-end gap-1">
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold border"
                          style={
                            (v.sourcePlatform || v.source) === 'telegram'
                              ? {
                                  backgroundColor: 'var(--accent-islamic-soft)',
                                  borderColor: 'var(--accent-islamic-border)',
                                  color: 'var(--accent-islamic-text)',
                                }
                              : {
                                  backgroundColor: 'var(--accent-gold-soft)',
                                  borderColor: 'var(--border-gold)',
                                  color: 'var(--accent-gold-text)',
                                }
                          }
                        >
                          {(v.sourcePlatform || v.source) === 'telegram' ? (
                            <Send className="w-2.5 h-2.5" />
                          ) : v.sourcePlatform === 'android_apk' || v.sourcePlatform === 'pwa' ? (
                            <Smartphone className="w-2.5 h-2.5" />
                          ) : (
                            <Globe className="w-2.5 h-2.5" />
                          )}
                          <span>{formatSourcePlatformLabel(v.sourcePlatform || v.source)}</span>
                        </span>
                        <span
                          className="text-[9px] font-bold px-2 py-0.5 rounded-full border"
                          style={{
                            backgroundColor: 'var(--bg-surface-subtle)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {formatEditionLabel(v.appEdition)}
                        </span>
                      </div>
                    </div>

                    <div
                      className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-[11px]"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Clock className="w-3 h-3" style={{ color: 'var(--accent-gold)' }} />
                          <span>{formatRelativeArabicTime(v.lastSeenAt || v.visitedAt)}</span>
                        </span>
                        <span>• {formatArabicDate(v.visitedAt)}</span>
                        {v.source === 'telegram' && (
                          <span dir="ltr" className="opacity-75">
                            ID: {v.telegramId}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {isUnread && (
                          <button
                            type="button"
                            onClick={() => void handleMarkVisitsRead(v.id)}
                            className="tactile-press font-bold hover:underline"
                            style={{ color: 'var(--accent-islamic-text)' }}
                          >
                            تم الاطّلاع ✓
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDeleteVisit(v.id)}
                          aria-label="حذف الإشعار"
                          className="tactile-press p-1 rounded-lg opacity-70 hover:opacity-100"
                          style={{ color: 'var(--error-badge)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </GlassCard>
                );
              })}
            </div>
          )}
        </div>
      ) : tab === 'submissions' ? (
        <AdminSubmissionsManager />
      ) : tab === 'config' ? (
        <AdminAppConfigManager />
      ) : tab === 'reels' ? (
        <AdminReelsManager />
      ) : tab === 'curriculum' ? (
        <AdminCurriculumManager />
      ) : (
        <div className="space-y-3">
          <ActionButton
            variant="gold"
            fullWidth
            onClick={() =>
              setEditingGroup({
                code: `G${String(groups.length + 1).padStart(2, '0')}`,
                title: '',
                subtitle: '',
                description: '',
                category: 'lesson',
                difficulty: 'متوسط',
                durationMin: 20,
                sortOrder: groups.length + 1,
              })
            }
          >
            <Plus className="w-4 h-4" />
            <span>إنشاء مجموعة اختبار جديدة</span>
          </ActionButton>

          {editingGroup && (
            <GlassCard goldBorder className="p-4 space-y-3">
              <h4
                className="font-display text-sm font-bold"
                style={{ color: 'var(--accent-gold-text)' }}
              >
                {editingGroup.id ? 'تعديل المجموعة' : 'مجموعة اختبار جديدة'}
              </h4>
              <form onSubmit={handleSaveGroupForm} className="space-y-2.5">
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="الرمز (G14)"
                    value={editingGroup.code || ''}
                    onChange={(e) =>
                      setEditingGroup({ ...editingGroup, code: e.target.value })
                    }
                    className="glass-input rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    min={5}
                    max={120}
                    placeholder="المدة (د)"
                    value={editingGroup.durationMin || 20}
                    onChange={(e) =>
                      setEditingGroup({
                        ...editingGroup,
                        durationMin: Number(e.target.value),
                      })
                    }
                    className="glass-input rounded-xl px-3 py-2 text-xs"
                  />
                  <select
                    value={editingGroup.category || 'lesson'}
                    onChange={(e) =>
                      setEditingGroup({
                        ...editingGroup,
                        category: e.target.value as ExamCategory,
                      })
                    }
                    className="glass-input rounded-xl px-2 py-2 text-xs"
                  >
                    <option value="lesson">درس</option>
                    <option value="comprehensive">شاملة</option>
                    <option value="applied">تطبيقية</option>
                    <option value="analytical">تحليلية</option>
                    <option value="simulation">بكالوريا</option>
                    <option value="challenge">تحدي</option>
                  </select>
                </div>

                <input
                  type="text"
                  required
                  placeholder="عنوان المجموعة..."
                  value={editingGroup.title || ''}
                  onChange={(e) =>
                    setEditingGroup({ ...editingGroup, title: e.target.value })
                  }
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                />

                <input
                  type="text"
                  placeholder="العنوان الفرعي والمذكرة..."
                  value={editingGroup.subtitle || ''}
                  onChange={(e) =>
                    setEditingGroup({ ...editingGroup, subtitle: e.target.value })
                  }
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                />

                <div className="grid grid-cols-2 gap-2">
                  <ActionButton
                    type="button"
                    variant="outline"
                    onClick={() => setEditingGroup(null)}
                  >
                    <span>إلغاء</span>
                  </ActionButton>
                  <ActionButton type="submit" variant="gold">
                    <span>حفظ المجموعة</span>
                  </ActionButton>
                </div>
              </form>
            </GlassCard>
          )}

          {groups.map((grp) => (
            <GlassCard key={grp.id} className="p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className="text-[11px] font-bold"
                    style={{ color: 'var(--accent-gold-text)' }}
                  >
                    {grp.code} • {grp.questionCount} سؤالاً • {grp.durationMin} د
                  </span>
                  <h4
                    className="font-display text-sm font-bold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {grp.title}
                  </h4>
                </div>
                <button
                  onClick={() => {
                    playFeedback('tap');
                    setEditingGroup(grp);
                  }}
                  style={{
                    backgroundColor: 'var(--bg-surface-subtle)',
                    borderColor: 'var(--border-gold)',
                    color: 'var(--accent-gold)',
                  }}
                  className="tactile-press p-1.5 rounded-lg border"
                  title="تعديل المجموعة"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={() => {
                    playFeedback('tap');
                    handleToggle(grp.id, 'is_published', !grp.isPublished);
                  }}
                  style={
                    grp.isPublished
                      ? {
                          backgroundColor: 'var(--success-bg)',
                          borderColor: 'var(--success-border)',
                          color: 'var(--success-badge)',
                        }
                      : {
                          backgroundColor: 'var(--bg-surface-subtle)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }
                  }
                  className="tactile-press flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border transition"
                >
                  {grp.isPublished ? (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>منشور للتلاميذ</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>مسودة مخفية</span>
                    </>
                  )}
                </button>

                <button
                  onClick={() => {
                    playFeedback('tap');
                    handleToggle(grp.id, 'is_open', !grp.isOpen);
                  }}
                  style={
                    grp.isOpen
                      ? {
                          backgroundColor: 'var(--accent-gold-soft)',
                          borderColor: 'var(--border-gold)',
                          color: 'var(--accent-gold-text)',
                        }
                      : {
                          backgroundColor: 'var(--error-bg)',
                          borderColor: 'var(--error-border)',
                          color: 'var(--error-badge)',
                        }
                  }
                  className="tactile-press flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border transition"
                >
                  {grp.isOpen ? (
                    <>
                      <Unlock className="w-3.5 h-3.5" />
                      <span>مفتوح للإجابة</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>مغلق مؤقتاً</span>
                    </>
                  )}
                </button>
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
};

// =========================================================
// الشاشة 14: إدارة بنك الأسئلة (Admin Questions Screen)
// =========================================================
const QUESTION_TYPES: QuestionType[] = [
  'تعريفات ومصطلحات',
  'فهم واستيعاب',
  'تحليل',
  'استنتاج',
  'تطبيق واقعي',
  'أحكام وفوائد',
  'نصوص شرعية',
  'مقارنة وتمييز',
  'ربط الدليل بالحكم',
  'وجه الدلالة',
  'شخصيات تاريخية',
  'تواريخ ومعالم',
  'مصطلحات ومفاهيم',
  'جغرافيا واقتصاد',
];

const DIFFICULTIES: QuestionDifficulty[] = ['سهل', 'متوسط', 'متقدم', 'تحدي'];

export const AdminQuestionsScreen: React.FC = () => {
  const { role, navigate, refreshPlatform } = useApp();
  const { playFeedback } = useTheme();
  const [groups, setGroups] = useState<ExamGroup[]>([]);
  const [questions, setQuestions] = useState<QuestionRecord[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [alert, setAlert] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);
  const [editingQ, setEditingQ] = useState<Partial<QuestionRecord> | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const data = await fetchAdminDashboardData();
      setGroups(data.groups);
      setQuestions(data.questions);
    } catch (err) {
      setAlert({ type: 'error', text: (err as Error).message });
    }
  }, []);

  useEffect(() => {
    if (role === 'admin') loadAll();
  }, [role, loadAll]);

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      const matchGrp = selectedGroupId === 'all' || q.groupId === selectedGroupId;
      const term = search.trim();
      const matchSearch =
        !term ||
        q.questionText.includes(term) ||
        q.lessonName.includes(term) ||
        q.code.toLowerCase().includes(term.toLowerCase());
      return matchGrp && matchSearch;
    });
  }, [questions, selectedGroupId, search]);

  if (role !== 'admin') {
    return (
      <GlassCard className="p-6 text-center space-y-3">
        <p className="text-sm font-bold" style={{ color: 'var(--error-badge)' }}>
          صلاحيات الأستاذ مطلوبة.
        </p>
        <ActionButton variant="outline" onClick={() => navigate('home')}>
          <span>العودة للرئيسية</span>
        </ActionButton>
      </GlassCard>
    );
  }

  const openNewQuestionForm = () => {
    const defaultGrp =
      selectedGroupId !== 'all' ? selectedGroupId : groups[0]?.id || '';
    setEditingQ({
      groupId: defaultGrp,
      code: `Q-${questions.length + 1}`,
      lessonName: '',
      questionType: 'فهم واستيعاب',
      difficulty: 'متوسط',
      questionText: '',
      options: { A: '', B: '', C: '', D: '' },
      correctOption: 'A',
      explanation: '',
      wrongOptionsNote: '',
      referenceSource: 'مذكرات السنة الثالثة ثانوي – المقطع الأول',
      pageNumber: '',
      isReviewed: true,
    });
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQ?.questionText || !editingQ?.explanation) return;
    try {
      await adminSaveQuestion(editingQ);
      setEditingQ(null);
      await loadAll();
      await refreshPlatform();
      setAlert({ type: 'success', text: 'تم حفظ السؤال في بنك الأسئلة بنجاح.' });
    } catch (err) {
      setAlert({ type: 'error', text: (err as Error).message });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminDeleteQuestion(id);
      await loadAll();
      await refreshPlatform();
      setAlert({ type: 'success', text: 'تم حذف السؤال.' });
    } catch (err) {
      setAlert({ type: 'error', text: (err as Error).message });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button
          onClick={() => {
            playFeedback('tap');
            navigate('admin_dashboard');
          }}
          style={{ color: 'var(--accent-gold-text)' }}
          className="tactile-press inline-flex items-center gap-1.5 text-xs hover:underline font-bold"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة إلى لوحة التحكم</span>
        </button>
        <span className="text-xs font-bold" style={{ color: 'var(--accent-gold-text)' }}>
          الإجمالي: {filteredQuestions.length} سؤال
        </span>
      </div>

      {alert && (
        <StatusAlert
          type={alert.type}
          message={alert.text}
          onClose={() => setAlert(null)}
        />
      )}

      <ActionButton variant="gold" fullWidth onClick={openNewQuestionForm}>
        <Plus className="w-4 h-4" />
        <span>إضافة سؤال جديد إلى البنك</span>
      </ActionButton>

      {/* نموذج إضافة أو تعديل سؤال */}
      {editingQ && (
        <GlassCard goldBorder className="p-4 space-y-3">
          <h3
            className="font-display text-sm font-bold"
            style={{ color: 'var(--accent-gold-text)' }}
          >
            {editingQ.id ? `تعديل السؤال (${editingQ.code})` : 'إضافة سؤال جديد'}
          </h3>

          <form onSubmit={handleSaveQuestion} className="space-y-2.5 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <select
                required
                value={editingQ.groupId || ''}
                onChange={(e) =>
                  setEditingQ({ ...editingQ, groupId: e.target.value })
                }
                className="glass-input rounded-xl px-2.5 py-2"
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.code} - {g.title.slice(0, 28)}
                  </option>
                ))}
              </select>

              <input
                type="text"
                required
                placeholder="رمز السؤال (G01-21)"
                value={editingQ.code || ''}
                onChange={(e) =>
                  setEditingQ({ ...editingQ, code: e.target.value })
                }
                className="glass-input rounded-xl px-2.5 py-2"
              />
            </div>

            <input
              type="text"
              required
              placeholder="عنوان الدرس (مثال: العقيدة الإسلامية وأثرها على الفرد والمجتمع)"
              value={editingQ.lessonName || ''}
              onChange={(e) =>
                setEditingQ({ ...editingQ, lessonName: e.target.value })
              }
              className="glass-input w-full rounded-xl px-3 py-2"
            />

            <div className="grid grid-cols-2 gap-2">
              <select
                value={editingQ.questionType || 'فهم واستيعاب'}
                onChange={(e) =>
                  setEditingQ({
                    ...editingQ,
                    questionType: e.target.value as QuestionType,
                  })
                }
                className="glass-input rounded-xl px-2.5 py-2"
              >
                {QUESTION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <select
                value={editingQ.difficulty || 'متوسط'}
                onChange={(e) =>
                  setEditingQ({
                    ...editingQ,
                    difficulty: e.target.value as QuestionDifficulty,
                  })
                }
                className="glass-input rounded-xl px-2.5 py-2"
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <textarea
              required
              rows={2}
              placeholder="نص السؤال..."
              value={editingQ.questionText || ''}
              onChange={(e) =>
                setEditingQ({ ...editingQ, questionText: e.target.value })
              }
              className="glass-input w-full rounded-xl px-3 py-2"
            />

            {(['A', 'B', 'C', 'D'] as OptionKey[]).map((key) => (
              <div key={key} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="correctOption"
                  checked={editingQ.correctOption === key}
                  onChange={() =>
                    setEditingQ({ ...editingQ, correctOption: key })
                  }
                  title="تعيين كإجابة صحيحة"
                />
                <input
                  type="text"
                  required
                  placeholder={`الخيار (${key})`}
                  value={editingQ.options?.[key] || ''}
                  onChange={(e) =>
                    setEditingQ({
                      ...editingQ,
                      options: {
                        ...(editingQ.options || { A: '', B: '', C: '', D: '' }),
                        [key]: e.target.value,
                      },
                    })
                  }
                  className="glass-input flex-1 rounded-xl px-3 py-1.5"
                />
              </div>
            ))}

            <textarea
              required
              rows={2}
              placeholder="التفسير الشرعي والمنهجي للإجابة الصحيحة..."
              value={editingQ.explanation || ''}
              onChange={(e) =>
                setEditingQ({ ...editingQ, explanation: e.target.value })
              }
              className="glass-input w-full rounded-xl px-3 py-2"
            />

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="المرجع (المذكرة)"
                value={editingQ.referenceSource || ''}
                onChange={(e) =>
                  setEditingQ({ ...editingQ, referenceSource: e.target.value })
                }
                className="glass-input rounded-xl px-2.5 py-2"
              />
              <input
                type="text"
                placeholder="رقم الصفحة (ص 2)"
                value={editingQ.pageNumber || ''}
                onChange={(e) =>
                  setEditingQ({ ...editingQ, pageNumber: e.target.value })
                }
                className="glass-input rounded-xl px-2.5 py-2"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <ActionButton
                type="button"
                variant="outline"
                onClick={() => setEditingQ(null)}
              >
                <span>إلغاء</span>
              </ActionButton>
              <ActionButton type="submit" variant="gold">
                <span>حفظ السؤال</span>
              </ActionButton>
            </div>
          </form>
        </GlassCard>
      )}

      {/* أدوات البحث والتصفية */}
      <div className="space-y-2">
        <select
          value={selectedGroupId}
          onChange={(e) => setSelectedGroupId(e.target.value)}
          className="glass-input w-full rounded-xl px-3 py-2.5 text-xs"
        >
          <option value="all">
            جميع المجموعات ({questions.length} سؤال)
          </option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.code} • {g.title} ({g.questionCount})
            </option>
          ))}
        </select>

        <div className="relative">
          <Search
            className="w-4 h-4 absolute right-3.5 top-3 pointer-events-none"
            style={{ color: 'var(--accent-gold)' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث في نص السؤال أو الدرس أو الرمز..."
            className="glass-input w-full rounded-xl pr-10 pl-3.5 py-2 text-xs"
          />
        </div>
      </div>

      {/* قائمة الأسئلة */}
      <div className="space-y-2.5">
        {filteredQuestions.slice(0, 40).map((q) => (
          <GlassCard key={q.id} className="p-3.5 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <span
                className="text-[11px] font-bold"
                style={{ color: 'var(--accent-gold-text)' }}
              >
                {q.code} • {q.lessonName}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => {
                    playFeedback('tap');
                    setEditingQ(q);
                  }}
                  style={{
                    backgroundColor: 'var(--bg-surface-subtle)',
                    borderColor: 'var(--border-gold)',
                    color: 'var(--accent-gold)',
                  }}
                  className="tactile-press p-1.5 rounded-lg border"
                  title="تعديل"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => {
                    playFeedback('tap');
                    handleDelete(q.id);
                  }}
                  style={{
                    backgroundColor: 'var(--error-bg)',
                    borderColor: 'var(--error-border)',
                    color: 'var(--error-badge)',
                  }}
                  className="tactile-press p-1.5 rounded-lg border"
                  title="حذف"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <p
              className="font-question text-xs sm:text-sm font-semibold"
              style={{ color: 'var(--text-primary)' }}
            >
              {q.questionText}
            </p>

            <div
              className="font-question text-[11px] border rounded-lg px-2.5 py-1.5"
              style={{
                backgroundColor: 'var(--success-bg)',
                borderColor: 'var(--success-border)',
                color: 'var(--success-text)',
              }}
            >
              <strong>الإجابة الصحيحة ({q.correctOption}): </strong>
              {q.options[q.correctOption]}
            </div>
          </GlassCard>
        ))}

        {filteredQuestions.length > 40 && (
          <p
            className="text-center text-xs py-2"
            style={{ color: 'var(--text-secondary)' }}
          >
            يُعرض أول 40 سؤالاً — استخدم التصفية حسب المجموعة أو البحث للوصول السريع.
          </p>
        )}
      </div>
    </div>
  );
};