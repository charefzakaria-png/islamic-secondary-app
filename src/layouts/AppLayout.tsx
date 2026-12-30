import React from 'react';
import {
  Home,
  FileCheck2,
  Trophy,
  Award,
  UserCheck,
  ShieldCheck,
  Info,
} from 'lucide-react';
import { useTheme } from '../app/ThemeContext';
import { DailyStreakBadge } from '../components/DailyStreakBadge';
import { ThemeControlsBar } from '../components/MicroInteractions';
import { NetworkStatusPill } from '../components/NetworkStatusPill';
import { PwaControls } from '../components/PwaControls';
import { RemoteUpdateBanner } from '../components/RemoteUpdateBanner';
import { prefetchScreen } from '../utils/prefetch';
import type { SubjectId, UserRole } from '../types';

export type ScreenId =
  | 'splash'
  | 'home'
  | 'reels'
  | 'duel'
  | 'trap_hunter'
  | 'mistakes_bank'
  | 'islamic_home'
  | 'islamic_lessons'
  | 'islamic_lesson_detail'
  | 'islamic_term_exams'
  | 'islamic_bac_annals'
  | 'register'
  | 'groups'
  | 'exam_details'
  | 'exam_active'
  | 'result'
  | 'review'
  | 'leaderboard'
  | 'achievements'
  | 'certificates'
  | 'about'
  | 'admin_dashboard'
  | 'admin_questions';

interface AppLayoutProps {
  currentScreen: ScreenId;
  activeSubject: SubjectId;
  onNavigate: (screen: ScreenId) => void;
  onOpenSubject: (subject: SubjectId) => void;
  role: UserRole;
  unreadVisitsCount?: number;
  studentName?: string;
  hideChrome?: boolean;
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  currentScreen,
  onNavigate,
  role,
  unreadVisitsCount = 0,
  studentName,
  hideChrome = false,
  children,
}) => {
  const { playFeedback } = useTheme();

  if (hideChrome) {
    return (
      <div
        dir="rtl"
        style={{ minHeight: '100dvh' }}
        className="relative z-10 w-full max-w-2xl mx-auto px-4 py-4"
      >
        {currentScreen === 'exam_active' && (
          <div className="mb-3 flex items-center justify-between gap-2">
            <span
              className="text-[11px] font-bold"
              style={{ color: 'var(--text-secondary)' }}
            >
              المظهر والصوت
            </span>
            <ThemeControlsBar />
          </div>
        )}
        {children}
      </div>
    );
  }

  const examsTarget: ScreenId = 'groups';

  const navItems: {
    id: string;
    target: ScreenId;
    label: string;
    icon: React.ReactNode;
    isActive: boolean;
  }[] = [
    {
      id: 'home',
      target: 'home',
      label: 'الرئيسية',
      icon: <Home className="w-5 h-5" />,
      isActive:
        currentScreen === 'home' ||
        currentScreen === 'islamic_home' ||
        currentScreen === 'islamic_lessons' ||
        currentScreen === 'islamic_lesson_detail' ||
        currentScreen === 'islamic_term_exams' ||
        currentScreen === 'islamic_bac_annals' ||
        currentScreen === 'reels' ||
        currentScreen === 'duel' ||
        currentScreen === 'trap_hunter' ||
        currentScreen === 'mistakes_bank',
    },
    {
      id: 'exams',
      target: examsTarget,
      label: 'الاختبارات',
      icon: <FileCheck2 className="w-5 h-5" />,
      isActive:
        currentScreen === 'groups' ||
        currentScreen === 'exam_details' ||
        currentScreen === 'result' ||
        currentScreen === 'review',
    },
    {
      id: 'leaderboard',
      target: 'leaderboard',
      label: 'الترتيب',
      icon: <Trophy className="w-5 h-5" />,
      isActive: currentScreen === 'leaderboard',
    },
    {
      id: 'certificates',
      target: 'certificates',
      label: 'الشهادات',
      icon: <Award className="w-5 h-5" />,
      isActive: currentScreen === 'certificates',
    },
    {
      id: 'achievements',
      target: 'achievements',
      label: 'إنجازاتي',
      icon: <UserCheck className="w-5 h-5" />,
      isActive: currentScreen === 'achievements',
    },
  ];

  return (
    <div
      dir="rtl"
      style={{ minHeight: '100dvh' }}
      className="relative z-10 flex flex-col w-full max-w-2xl mx-auto"
    >
      <header
        className="no-print sticky top-0 z-30 backdrop-blur-xl px-4 py-2.5 border-b transition-colors duration-300"
        style={{
          backgroundColor: 'var(--bg-header)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div
            onClick={() => {
              playFeedback('tap');
              onNavigate('home');
            }}
            className="flex items-center gap-2.5 cursor-pointer min-w-0"
          >
            <img
              src="/logos/app-icon-192.png"
              alt="أيقونة منصة العلوم الإسلامية للتعليم الثانوي"
              className="w-9 h-9 rounded-xl object-cover shadow-sm shrink-0"
              style={{ border: '1px solid var(--border-gold)' }}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <div className="min-w-0">
              <h1
                className="font-display text-sm font-bold leading-tight truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                منصة العلوم الإسلامية للتعليم الثانوي
              </h1>
              <p
                className="text-[11px] truncate font-medium"
                style={{ color: 'var(--accent-islamic-text)' }}
              >
                1 ثانوي • 2 ثانوي • 3 ثانوي | إشراف الأستاذ شارف زكرياء
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <NetworkStatusPill />
            <DailyStreakBadge onOpenReels={() => onNavigate('reels')} />
            {role === 'admin' && (
              <button
                onClick={() => {
                  playFeedback('tap');
                  onNavigate(
                    currentScreen.startsWith('admin') ? 'home' : 'admin_dashboard',
                  );
                }}
                onPointerEnter={() => prefetchScreen('admin_dashboard')}
                onTouchStart={() => prefetchScreen('admin_dashboard')}
                className="tactile-press inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold border"
                style={
                  currentScreen.startsWith('admin')
                    ? {
                        background: 'var(--btn-gold-bg)',
                        color: 'var(--btn-gold-text)',
                        borderColor: 'var(--border-gold)',
                      }
                    : {
                        backgroundColor: 'var(--accent-islamic-soft)',
                        color: 'var(--accent-islamic-text)',
                        borderColor: 'var(--accent-islamic-border)',
                      }
                }
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {currentScreen.startsWith('admin') ? 'واجهة التلميذ' : 'لوحة الأستاذ'}
                </span>
                {!currentScreen.startsWith('admin') && unreadVisitsCount > 0 && (
                  <span
                    className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-extrabold text-white"
                    style={{ backgroundColor: '#EF4444' }}
                    title={`${unreadVisitsCount} إشعار زيارة جديد`}
                  >
                    {unreadVisitsCount > 99 ? '99+' : unreadVisitsCount}
                  </span>
                )}
              </button>
            )}

            <button
              onClick={() => {
                playFeedback('tap');
                onNavigate('about');
              }}
              onPointerEnter={() => prefetchScreen('about')}
              onTouchStart={() => prefetchScreen('about')}
              title="حول المنصة والأستاذ"
              className="tactile-press p-2 rounded-xl border"
              style={
                currentScreen === 'about'
                  ? {
                      backgroundColor: 'var(--accent-gold-soft)',
                      borderColor: 'var(--accent-gold)',
                      color: 'var(--accent-gold-text)',
                    }
                  : {
                      backgroundColor: 'var(--bg-surface-subtle)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }
              }
            >
              <Info className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* شريط مبدّل الثيمات الثلاثة وزر الصوت */}
        <div className="mt-2">
          <ThemeControlsBar compact />
        </div>

        {studentName && (
          <div
            className="mt-1.5 pt-1.5 border-t flex items-center justify-between text-[11px]"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <span>منصة العلوم الإسلامية للتعليم الثانوي</span>
            <button
              onClick={() => {
                playFeedback('tap');
                onNavigate('register');
              }}
              style={{ color: 'var(--accent-gold-text)' }}
              className="hover:underline font-bold"
            >
              {studentName}
            </button>
          </div>
        )}
      </header>

      <main className="flex-1 px-4 pt-4 safe-bottom space-y-3">
        <RemoteUpdateBanner />
        <PwaControls />
        {children}
      </main>

      <nav className="no-print fixed bottom-0 inset-x-0 z-30 glass-nav safe-nav-bottom">
        <div className="max-w-2xl mx-auto grid grid-cols-5 px-2 pt-1.5">
          {navItems.map((item) => {
            const activeColor = 'var(--accent-gold-text)';
            const activeBg = 'var(--accent-gold-soft)';

            return (
              <button
                key={item.id}
                onClick={() => {
                  playFeedback('tap');
                  onNavigate(item.target);
                }}
                onPointerEnter={() => prefetchScreen(item.target)}
                onTouchStart={() => prefetchScreen(item.target)}
                style={{
                  color: item.isActive ? activeColor : 'var(--text-secondary)',
                }}
                className={`tactile-press flex flex-col items-center justify-center gap-1 py-1 rounded-xl transition ${
                  item.isActive ? 'font-bold' : ''
                }`}
              >
                <div
                  className="p-1 rounded-lg transition"
                  style={item.isActive ? { backgroundColor: activeBg } : undefined}
                >
                  {item.icon}
                </div>
                <span className="text-[11px]">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
