import { beforeEach, describe, expect, it, vi } from 'vitest';

const storageMap = vi.hoisted(() => new Map<string, string>());

vi.hoisted(() => {
  const mockStorage: Storage = {
    get length() {
      return storageMap.size;
    },
    clear() {
      storageMap.clear();
    },
    getItem(key: string) {
      return storageMap.has(key) ? storageMap.get(key)! : null;
    },
    key(index: number) {
      return Array.from(storageMap.keys())[index] ?? null;
    },
    removeItem(key: string) {
      storageMap.delete(key);
    },
    setItem(key: string, value: string) {
      storageMap.set(key, String(value));
    },
  };

  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'window', {
    value: {
      localStorage: mockStorage,
      location: { origin: 'https://bac-islamiya-2027-charef.surge.sh', search: '' },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    },
    configurable: true,
    writable: true,
  });
});

import {
  EDUCATIONAL_REELS,
  ISLAMIC_REEL_UNITS,
  ISLAMIC_REELS_JSON,
} from '../data/reels';
import { TRAP_HUNTER_EXERCISES } from '../data/trapHunter';
import {
  getDailyStreakState,
  recordReelViewed,
  toggleReelBookmark,
  toggleReelLike,
} from './dailyStreak';
import {
  buildTelegramDuelInviteLink,
  createDuelRoom,
  createSmartBotOpponent,
  DUEL_QUESTION_COUNT,
  resolveDuelQuestionsByIds,
} from './duelEngine';
import {
  addMistakeToBank,
  getMasteredMistakesCount,
  getMistakesBank,
  recordMistakePracticeAttempt,
} from './mistakesBank';

describe('Package 1: Educational Reels & Daily Streak', () => {
  beforeEach(() => {
    storageMap.clear();
  });

  it('contains 108 unique Islamic curriculum reels across all 18 units (0 History & Geo)', () => {
    const islamic = EDUCATIONAL_REELS.filter((r) => r.subject === 'islamic');
    const hg = EDUCATIONAL_REELS.filter((r) => r.subject === 'history_geo');
    const uniqueIds = new Set(EDUCATIONAL_REELS.map((r) => r.id));
    const uniqueIslamicTitles = new Set(ISLAMIC_REELS_JSON.map((r) => r.title.trim()));

    expect(ISLAMIC_REELS_JSON).toHaveLength(108);
    expect(islamic).toHaveLength(108);
    expect(hg).toHaveLength(0);
    expect(EDUCATIONAL_REELS).toHaveLength(108);
    expect(uniqueIds.size).toBe(108);
    expect(uniqueIslamicTitles.size).toBe(108);
    expect(ISLAMIC_REEL_UNITS.length).toBeGreaterThanOrEqual(18);

    const validTags = new Set([
      'مفتاح حفظ',
      'مقارنة سريعة',
      'فخ بكالوريا',
      'قاعدة ذهبية',
      'حكم شرعي',
      'أركان وشروط',
      'دليل شرعي',
    ]);
    for (const item of ISLAMIC_REELS_JSON) {
      expect(validTags.has(item.tag)).toBe(true);
      expect(item.content.trim().length).toBeGreaterThan(20);
      expect(item.evidence.trim().length).toBeGreaterThan(10);
      expect(item.tip.trim().length).toBeGreaterThan(10);
    }
  });

  it('tracks likes, bookmarks, and completes daily streak goal after 5 unique reels across consecutive days', () => {
    const day1 = new Date('2026-12-25T10:00:00');
    const day2 = new Date('2026-12-26T10:00:00');

    expect(toggleReelLike('reel-isl-001').likedIds).toContain('reel-isl-001');
    expect(toggleReelBookmark('reel-hg-01').bookmarkedIds).toContain('reel-hg-01');

    for (let i = 0; i < 4; i += 1) {
      const res = recordReelViewed(`reel-isl-00${i + 1}`, day1);
      expect(res.justCompletedGoal).toBe(false);
    }
    const completedDay1 = recordReelViewed('reel-isl-005', day1);
    expect(completedDay1.justCompletedGoal).toBe(true);
    expect(completedDay1.state.currentStreak).toBe(1);

    // اليوم التالي يكمل 5 ريلز لترتفع السلسلة إلى 2
    for (let i = 0; i < 4; i += 1) {
      recordReelViewed(`reel-hg-0${i + 1}`, day2);
    }
    const completedDay2 = recordReelViewed('reel-hg-05', day2);
    expect(completedDay2.justCompletedGoal).toBe(true);
    expect(completedDay2.state.currentStreak).toBe(2);
    expect(getDailyStreakState(day2).bestStreak).toBe(2);
  });
});

describe('Package 2: 1v1 Live Duel Engine & Smart Bot Fallback', () => {
  it('creates a duel room with 10 questions resolved identically for both players + signed Telegram invite', async () => {
    const { room, questions } = await createDuelRoom({
      subject: 'islamic',
      mode: 'private',
      hostId: 'tg-101',
      hostName: 'أحمد',
    });

    expect(questions).toHaveLength(DUEL_QUESTION_COUNT);
    expect(room.questionIds).toHaveLength(DUEL_QUESTION_COUNT);

    const resolvedForGuest = resolveDuelQuestionsByIds('islamic', room.questionIds);
    expect(resolvedForGuest.map((q) => q.id)).toEqual(questions.map((q) => q.id));

    const tgLink = buildTelegramDuelInviteLink(room.roomCode, 'islamic', 'أحمد');
    expect(tgLink).toContain('https://t.me/share/url');
    expect(decodeURIComponent(tgLink)).toContain('الأستاذ شارف زكرياء');
    expect(decodeURIComponent(tgLink)).toContain(room.roomCode);

    const bot = createSmartBotOpponent(10);
    expect(bot.plan).toHaveLength(10);
    expect(bot.botName.length).toBeGreaterThan(3);
  });
});

describe('Package 3: Trap Hunter (15+) & Smart Mistakes Bank Mastery Rule', () => {
  beforeEach(() => {
    storageMap.clear();
  });

  it('has at least 15 accurate Algerian BAC methodology trap exercises', () => {
    expect(TRAP_HUNTER_EXERCISES.length).toBeGreaterThanOrEqual(15);
    const ids = new Set(TRAP_HUNTER_EXERCISES.map((t) => t.id));
    expect(ids.size).toBe(TRAP_HUNTER_EXERCISES.length);
    for (const ex of TRAP_HUNTER_EXERCISES) {
      expect(ex.options).toHaveLength(4);
      expect(ex.modelCorrection.length).toBeGreaterThan(10);
      expect(ex.methodologyRule.length).toBeGreaterThan(10);
    }
  });

  it('removes a mistake automatically only after 2 consecutive correct answers', () => {
    const entry = addMistakeToBank({
      subject: 'islamic',
      lessonName: 'الربا وأحكامه',
      questionCode: 'G18-01',
      questionText: 'ما علة تحريم الربا في الذهب عند المالكية؟',
      options: { A: 'الوزن', B: 'الثمنية', C: 'الكيل', D: 'الادخار' },
      correctOption: 'B',
      explanation: 'علة النقدين عند المالكية هي الثمنية.',
      lastChosenOption: 'A',
    });

    expect(getMistakesBank()).toHaveLength(1);

    // إجابة صحيحة أولى ← يبقى في البنك (1/2)
    const first = recordMistakePracticeAttempt(entry.id, true);
    expect(first.mastered).toBe(false);
    expect(first.consecutiveCorrect).toBe(1);
    expect(getMistakesBank()).toHaveLength(1);

    // خطأ يعيد العداد إلى 0
    const reset = recordMistakePracticeAttempt(entry.id, false);
    expect(reset.mastered).toBe(false);
    expect(reset.consecutiveCorrect).toBe(0);

    // إجابتان متتاليتان صحيحتان ← يُحذف تلقائياً ويُضاف لعداد المتقَن!
    expect(recordMistakePracticeAttempt(entry.id, true).mastered).toBe(false);
    const mastered = recordMistakePracticeAttempt(entry.id, true);
    expect(mastered.mastered).toBe(true);
    expect(getMistakesBank()).toHaveLength(0);
    expect(getMasteredMistakesCount()).toBe(1);
  });
});
