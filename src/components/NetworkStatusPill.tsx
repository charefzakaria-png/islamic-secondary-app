import React, { useEffect, useState } from 'react';
import { CheckCircle2, CloudOff, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import {
  flushPendingSubmissions,
  getPendingSubmissionsCount,
  subscribeOfflineSyncEvents,
} from '../services/studentSubmissions';

export const NetworkStatusPill: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [pendingCount, setPendingCount] = useState<number>(() =>
    getPendingSubmissionsCount(),
  );
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<{ kind: 'queued' | 'synced'; text: string } | null>(
    null,
  );

  useEffect(() => {
    const showTempToast = (kind: 'queued' | 'synced', text: string) => {
      setToast({ kind, text });
      window.setTimeout(() => {
        setToast((cur) => (cur?.text === text ? null : cur));
      }, 4200);
    };

    const runFlush = async () => {
      if (!navigator.onLine || getPendingSubmissionsCount() === 0) return;
      setSyncing(true);
      try {
        await flushPendingSubmissions();
      } finally {
        setSyncing(false);
        setPendingCount(getPendingSubmissionsCount());
      }
    };

    const onOnline = () => {
      setIsOnline(true);
      void runFlush();
    };
    const onOffline = () => {
      setIsOnline(false);
      setPendingCount(getPendingSubmissionsCount());
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const unsub = subscribeOfflineSyncEvents((ev) => {
      setPendingCount(ev.pendingCount);
      if (ev.type === 'queued') {
        showTempToast(
          'queued',
          'تم حفظ نتيجتك محلياً وستُرسل للأستاذ تلقائياً فور اتصالك بالإنترنت',
        );
      } else if (ev.type === 'synced' && ev.syncedCount > 0) {
        showTempToast('synced', 'تمت مزامنة نتائجك مع الأستاذ بنجاح ✅');
      }
    });

    // محاولة مزامنة أي مشاركات معلقة عند فتح التطبيق مع توفر الإنترنت
    void runFlush();

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      unsub();
    };
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (isOnline && pendingCount > 0 && !syncing) {
            setSyncing(true);
            void flushPendingSubmissions().finally(() => {
              setSyncing(false);
              setPendingCount(getPendingSubmissionsCount());
            });
          }
        }}
        title={
          isOnline
            ? pendingCount > 0
              ? `متصل — ${pendingCount} نتائج قيد المزامنة`
              : 'متصل بالإنترنت'
            : 'وضع العمل بدون إنترنت (أوفلاين)'
        }
        className="inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-[10px] font-extrabold transition"
        style={
          isOnline
            ? {
                backgroundColor: 'var(--success-bg)',
                borderColor: 'var(--success-border)',
                color: 'var(--success-badge)',
              }
            : {
                backgroundColor: 'var(--warning-bg)',
                borderColor: 'var(--warning-border)',
                color: 'var(--warning-text)',
              }
        }
      >
        {syncing ? (
          <RefreshCw className="w-3 h-3 animate-spin shrink-0" />
        ) : isOnline ? (
          <Wifi className="w-3 h-3 shrink-0" />
        ) : (
          <WifiOff className="w-3 h-3 shrink-0" />
        )}
        <span>
          {syncing
            ? 'مزامنة...'
            : isOnline
              ? pendingCount > 0
                ? `متصل (${pendingCount})`
                : 'متصل'
              : pendingCount > 0
                ? `أوفلاين (${pendingCount})`
                : 'أوفلاين'}
        </span>
      </button>

      {toast && (
        <div
          className="animate-fade-slide-up fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[92vw] max-w-md rounded-2xl border px-3.5 py-2.5 text-xs font-bold shadow-2xl flex items-center gap-2"
          style={
            toast.kind === 'synced'
              ? {
                  backgroundColor: 'var(--bg-card-elevated)',
                  borderColor: 'var(--success-border)',
                  color: 'var(--success-badge)',
                }
              : {
                  backgroundColor: 'var(--bg-card-elevated)',
                  borderColor: 'var(--warning-border)',
                  color: 'var(--warning-text)',
                }
          }
        >
          {toast.kind === 'synced' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <CloudOff className="w-4 h-4 shrink-0" />
          )}
          <span className="leading-snug">{toast.text}</span>
        </div>
      )}
    </>
  );
};
