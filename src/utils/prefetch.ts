import type { ScreenId } from '../layouts/AppLayout';

export const pageLoaders = {
  AdminPages: () => import('../pages/AdminPages'),
  DuelPage: () => import('../pages/DuelPage'),
  EducationalReelsPage: () => import('../pages/EducationalReelsPage'),
  ExamCatalogPages: () => import('../pages/ExamCatalogPages'),
  ExamSessionPages: () => import('../pages/ExamSessionPages'),
  IslamicBacAnnalsPage: () => import('../pages/IslamicBacAnnalsPage'),
  IslamicLessonsPages: () => import('../pages/IslamicLessonsPages'),
  IslamicTermExamsPage: () => import('../pages/IslamicTermExamsPage'),
  MistakesBankPage: () => import('../pages/MistakesBankPage'),
  StudentProgressPages: () => import('../pages/StudentProgressPages'),
  TrapHunterPage: () => import('../pages/TrapHunterPage'),
};

const prefetchedKeys = new Set<string>();

function prefetchModule(key: keyof typeof pageLoaders): void {
  if (prefetchedKeys.has(key)) return;
  prefetchedKeys.add(key);
  void pageLoaders[key]().catch(() => {
    prefetchedKeys.delete(key);
  });
}

export function prefetchScreen(screen: ScreenId): void {
  switch (screen) {
    case 'islamic_lessons':
    case 'islamic_lesson_detail':
      prefetchModule('IslamicLessonsPages');
      break;
    case 'groups':
    case 'exam_details':
      prefetchModule('ExamCatalogPages');
      break;
    case 'exam_active':
    case 'result':
    case 'review':
      prefetchModule('ExamSessionPages');
      break;
    case 'islamic_bac_annals':
      prefetchModule('IslamicBacAnnalsPage');
      break;
    case 'islamic_term_exams':
      prefetchModule('IslamicTermExamsPage');
      break;
    case 'reels':
      prefetchModule('EducationalReelsPage');
      break;
    case 'duel':
      prefetchModule('DuelPage');
      break;
    case 'trap_hunter':
      prefetchModule('TrapHunterPage');
      break;
    case 'mistakes_bank':
      prefetchModule('MistakesBankPage');
      break;
    case 'leaderboard':
    case 'achievements':
    case 'certificates':
    case 'about':
      prefetchModule('StudentProgressPages');
      break;
    case 'admin_dashboard':
    case 'admin_questions':
      prefetchModule('AdminPages');
      break;
    default:
      break;
  }
}

let idlePrefetchScheduled = false;

export function scheduleIdlePrefetch(): void {
  if (idlePrefetchScheduled || typeof window === 'undefined') return;
  idlePrefetchScheduled = true;

  const run = () => {
    prefetchModule('IslamicLessonsPages');
    prefetchModule('ExamCatalogPages');
    prefetchModule('StudentProgressPages');
    prefetchModule('ExamSessionPages');
  };

  const ric = (window as unknown as {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  }).requestIdleCallback;

  if (typeof ric === 'function') {
    ric(run, { timeout: 2200 });
  } else {
    window.setTimeout(run, 1400);
  }
}
