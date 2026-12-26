import React, { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, Download, RefreshCw, Save, Settings2 } from 'lucide-react';
import { useTheme } from '../app/ThemeContext';
import {
  fetchAppConfig,
  getCachedAppConfig,
  updateAdminAppConfig,
} from '../services/appConfigAndEncouragement';
import { APP_VERSION } from '../services/appPlatform';
import type { AppConfigRecord } from '../types';
import { ActionButton, GlassCard, StatusAlert } from './GlassUI';

function toLocalDateInput(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '2027-06-15';
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  } catch {
    return '2027-06-15';
  }
}

export const AdminAppConfigManager: React.FC = () => {
  const { playFeedback } = useTheme();
  const [config, setConfig] = useState<AppConfigRecord>(() => getCachedAppConfig());
  const [examDateInput, setExamDateInput] = useState<string>(() =>
    toLocalDateInput(getCachedAppConfig().bacExamDate),
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    void fetchAppConfig()
      .then((cfg) => {
        if (!active) return;
        setConfig(cfg);
        setExamDateInput(toLocalDateInput(cfg.bacExamDate));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    playFeedback('tap');
    try {
      const isoDate = `${examDateInput}T08:00:00+01:00`;
      const saved = await updateAdminAppConfig({
        ...config,
        bacExamDate: isoDate,
      });
      setConfig(saved);
      playFeedback('success');
      setStatus({
        type: 'success',
        text: 'تم حفظ الإعدادات ونشرها فوراً لجميع التلاميذ في النسختين (الويب، تيليغرام، وتطبيق أندرويد APK) ✅',
      });
    } catch (err) {
      playFeedback('error');
      setStatus({
        type: 'error',
        text: (err as Error).message || 'تعذّر حفظ الإعدادات',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3.5">
      {status && (
        <StatusAlert
          type={status.type}
          message={status.text}
          onClose={() => setStatus(null)}
        />
      )}

      <GlassCard goldBorder className="p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Settings2 className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
            <div>
              <h3 className="font-display text-sm font-extrabold">
                إعدادات العدّ التنازلي للبكالوريا وتحديثات التطبيق
              </h3>
              <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                أي تعديل هنا ينعكس تلقائياً لدى جميع التلاميذ المتصلين بالإنترنت (جدول `app_config` الموحد)
              </p>
            </div>
          </div>
          {loading && <RefreshCw className="w-4 h-4 animate-spin opacity-60" />}
        </div>

        <form onSubmit={handleSave} className="space-y-3.5">
          {/* قسم 1: العدّ التنازلي ليوم البكالوريا */}
          <div
            className="rounded-2xl border p-3.5 space-y-3"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div
              className="flex items-center gap-1.5 text-xs font-extrabold"
              style={{ color: 'var(--accent-gold-text)' }}
            >
              <CalendarClock className="w-4 h-4" />
              <span>1. العدّ التنازلي لامتحان شهادة البكالوريا</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold mb-1">
                  تاريخ انطلاق البكالوريا
                </label>
                <input
                  type="date"
                  required
                  value={examDateInput}
                  onChange={(e) => setExamDateInput(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold mb-1">
                  عنوان بطاقة العدّ التنازلي
                </label>
                <input
                  type="text"
                  required
                  value={config.bacExamLabel}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, bacExamLabel: e.target.value }))
                  }
                  placeholder="امتحان شهادة البكالوريا — دورة جوان 2027"
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          {/* قسم 2: إشعار تحديث التطبيق (PWA + Android APK) */}
          <div
            className="rounded-2xl border p-3.5 space-y-3"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div
              className="flex items-center justify-between gap-2 text-xs font-extrabold"
              style={{ color: 'var(--accent-islamic-text)' }}
            >
              <span className="inline-flex items-center gap-1.5">
                <Download className="w-4 h-4" />
                <span>2. إشعار التحديث التلقائي للتلاميذ (PWA + Android APK)</span>
              </span>
              <span className="text-[10px] font-mono opacity-80">
                المثبت حالياً: v{APP_VERSION}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold mb-1">
                  أحدث إصدار للنسخة الثانية (العلوم الإسلامية APK/PWA)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={config.latestVersion}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, latestVersion: e.target.value }))
                  }
                  placeholder="1.2.0"
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold mb-1">
                  أحدث إصدار للنسخة الأولى (الشاملة)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={config.v1LatestVersion}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, v1LatestVersion: e.target.value }))
                  }
                  placeholder="2.7.0"
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-1">
                رابط تحميل أحدث ملف APK (GitHub Releases / رابط مباشر)
              </label>
              <input
                type="url"
                dir="ltr"
                required
                value={config.apkDownloadUrl}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, apkDownloadUrl: e.target.value }))
                }
                placeholder="https://github.com/charefzakaria-png/islamic-secondary-app/releases/latest/download/islamic-secondary-app-charef.apk"
                className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-1">
                ملاحظات التحديث الظاهرة للتلاميذ
              </label>
              <textarea
                rows={2}
                value={config.updateNotes}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, updateNotes: e.target.value }))
                }
                placeholder="دروس جديدة، تحسينات الأداء، وميزات إضافية..."
                className="glass-input w-full rounded-xl px-3 py-2 text-xs leading-relaxed"
              />
            </div>
          </div>

          <ActionButton type="submit" variant="gold" fullWidth disabled={saving}>
            {saving ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{saving ? 'جاري الحفظ والمزامنة...' : 'حفظ ونشر الإعدادات فوراً'}</span>
          </ActionButton>
        </form>

        {config.updatedAt && (
          <div
            className="flex items-center justify-center gap-1.5 text-[10px]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <CheckCircle2 className="w-3 h-3" style={{ color: 'var(--success-badge)' }} />
            <span>آخر تحديث: {new Date(config.updatedAt).toLocaleString('ar-DZ')}</span>
          </div>
        )}
      </GlassCard>
    </div>
  );
};
