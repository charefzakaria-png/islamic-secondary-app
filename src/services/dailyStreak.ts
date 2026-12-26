const STREAK_STORAGE_KEY = 'bac_daily_streak_v1';
const REELS_INTERACTION_KEY = 'bac_reels_interactions_v1';
const STREAK_EVENT = 'bac-streak-updated';

export const DAILY_REELS_GOAL = 5;
export const DAILY_QUESTIONS_GOAL = 10;

export interface DailyStreakState {
  currentStreak: number;
  bestStreak: number;
  lastCompletedDate: string | null;
  todayDate: string;
  todayReelsViewed: number;
  todayViewedReelIds: string[];
  todayQuestionsAnswered: number;
  todayGoalCompleted: boolean;
}

export interface ReelsInteractionState {
  likedIds: string[];
  bookmarkedIds: string[];
}

function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayDateKey(now = new Date()): string {
  const copy = new Date(now);
  copy.setDate(copy.getDate() - 1);
  return getLocalDateKey(copy);
}

function emitStreakUpdate(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent(STREAK_EVENT));
    } catch {
      // تجاهل في البيئات التي لا تدعم CustomEvent
    }
  }
}

export function subscribeDailyStreak(listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => {};
  }
  window.addEventListener(STREAK_EVENT, listener);
  return () => window.removeEventListener(STREAK_EVENT, listener);
}

function saveStreakState(state: DailyStreakState): void {
  try {
    localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // تجاهل امتلاء التخزين المحلي
  }
  emitStreakUpdate();
}

export function getDailyStreakState(now = new Date()): DailyStreakState {
  const today = getLocalDateKey(now);
  const yesterday = getYesterdayDateKey(now);

  let parsed: Partial<DailyStreakState> | null = null;
  try {
    const raw = localStorage.getItem(STREAK_STORAGE_KEY);
    if (raw) parsed = JSON.parse(raw) as Partial<DailyStreakState>;
  } catch {
    parsed = null;
  }

  const lastCompleted = parsed?.lastCompletedDate ?? null;
  const isSameDay = parsed?.todayDate === today;

  let currentStreak = Number(parsed?.currentStreak || 0);
  if (lastCompleted && lastCompleted !== today && lastCompleted !== yesterday) {
    currentStreak = 0;
  }

  const state: DailyStreakState = {
    currentStreak,
    bestStreak: Math.max(currentStreak, Number(parsed?.bestStreak || 0)),
    lastCompletedDate: lastCompleted,
    todayDate: today,
    todayReelsViewed: isSameDay ? Number(parsed?.todayReelsViewed || 0) : 0,
    todayViewedReelIds: isSameDay && Array.isArray(parsed?.todayViewedReelIds)
      ? parsed!.todayViewedReelIds
      : [],
    todayQuestionsAnswered: isSameDay ? Number(parsed?.todayQuestionsAnswered || 0) : 0,
    todayGoalCompleted: lastCompleted === today,
  };

  return state;
}

function checkAndApplyGoalCompletion(
  state: DailyStreakState,
  now = new Date(),
): { state: DailyStreakState; justCompletedGoal: boolean } {
  const today = getLocalDateKey(now);
  const yesterday = getYesterdayDateKey(now);
  const reachedGoal =
    state.todayReelsViewed >= DAILY_REELS_GOAL ||
    state.todayQuestionsAnswered >= DAILY_QUESTIONS_GOAL;

  if (reachedGoal && !state.todayGoalCompleted) {
    const nextStreak =
      state.lastCompletedDate === yesterday
        ? state.currentStreak + 1
        : state.lastCompletedDate === today
          ? Math.max(1, state.currentStreak)
          : 1;
    const updated: DailyStreakState = {
      ...state,
      currentStreak: nextStreak,
      bestStreak: Math.max(state.bestStreak, nextStreak),
      lastCompletedDate: today,
      todayGoalCompleted: true,
    };
    saveStreakState(updated);
    return { state: updated, justCompletedGoal: true };
  }

  saveStreakState(state);
  return { state, justCompletedGoal: false };
}

export function recordReelViewed(
  reelId: string,
  now = new Date(),
): { state: DailyStreakState; justCompletedGoal: boolean } {
  const state = getDailyStreakState(now);
  if (!reelId || state.todayViewedReelIds.includes(reelId)) {
    return { state, justCompletedGoal: false };
  }
  const next: DailyStreakState = {
    ...state,
    todayViewedReelIds: [...state.todayViewedReelIds, reelId],
    todayReelsViewed: state.todayReelsViewed + 1,
  };
  return checkAndApplyGoalCompletion(next, now);
}

export function recordQuestionAnswered(
  count = 1,
  now = new Date(),
): { state: DailyStreakState; justCompletedGoal: boolean } {
  const state = getDailyStreakState(now);
  const next: DailyStreakState = {
    ...state,
    todayQuestionsAnswered: state.todayQuestionsAnswered + Math.max(1, count),
  };
  return checkAndApplyGoalCompletion(next, now);
}

export function getReelsInteractions(): ReelsInteractionState {
  try {
    const raw = localStorage.getItem(REELS_INTERACTION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ReelsInteractionState>;
      return {
        likedIds: Array.isArray(parsed.likedIds) ? parsed.likedIds : [],
        bookmarkedIds: Array.isArray(parsed.bookmarkedIds) ? parsed.bookmarkedIds : [],
      };
    }
  } catch {
    // تجاهل التلف
  }
  return { likedIds: [], bookmarkedIds: [] };
}

function saveReelsInteractions(next: ReelsInteractionState): void {
  try {
    localStorage.setItem(REELS_INTERACTION_KEY, JSON.stringify(next));
  } catch {
    // تجاهل
  }
}

export function toggleReelLike(reelId: string): ReelsInteractionState {
  const cur = getReelsInteractions();
  const exists = cur.likedIds.includes(reelId);
  const next: ReelsInteractionState = {
    ...cur,
    likedIds: exists ? cur.likedIds.filter((id) => id !== reelId) : [...cur.likedIds, reelId],
  };
  saveReelsInteractions(next);
  return next;
}

export function toggleReelBookmark(reelId: string): ReelsInteractionState {
  const cur = getReelsInteractions();
  const exists = cur.bookmarkedIds.includes(reelId);
  const next: ReelsInteractionState = {
    ...cur,
    bookmarkedIds: exists
      ? cur.bookmarkedIds.filter((id) => id !== reelId)
      : [...cur.bookmarkedIds, reelId],
  };
  saveReelsInteractions(next);
  return next;
}
