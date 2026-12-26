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
  Object.defineProperty(globalThis, 'sessionStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  const mockLocation = {
    href: 'https://bac-islamiya-2027-charef.surge.sh/',
    search: '',
    hash: '',
  };
  Object.defineProperty(globalThis, 'location', {
    value: mockLocation,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'window', {
    value: {
      localStorage: mockStorage,
      sessionStorage: mockStorage,
      location: mockLocation,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
    },
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'document', {
    value: {
      documentElement: { setAttribute: vi.fn(), style: {} },
    },
    configurable: true,
    writable: true,
  });
});

import { INITIAL_EXAM_GROUPS } from '../data/groups';
import { ALL_INITIAL_QUESTIONS } from '../data/questions';
import {
  evaluateInstantAnswer,
  finishAndGradeAttempt,
  startNewAttempt,
} from './api';
import {
  buildSubmissionsCsv,
  deleteAdminSubmission,
  fetchAdminSubmissions,
  saveStudentIdentity,
} from './studentSubmissions';

describe('Expanded Islamic Challenges (G14-G23) & Student Submissions', () => {
  beforeEach(() => {
    storageMap.clear();
  });

  it('preserves all G01-G13 groups and adds 10 complete groups G14-G23 (120 new questions)', () => {
    const existingGroups = INITIAL_EXAM_GROUPS.filter((g) => /^G(0[1-9]|1[0-3])$/.test(g.code));
    const newGroups = INITIAL_EXAM_GROUPS.filter((g) => /^G(1[4-9]|2[0-3])$/.test(g.code));

    expect(existingGroups).toHaveLength(13);
    expect(newGroups).toHaveLength(10);
    expect(INITIAL_EXAM_GROUPS).toHaveLength(23);

    const existingQuestions = ALL_INITIAL_QUESTIONS.filter((q) =>
      /^G(0[1-9]|1[0-3])$/.test(q.groupCode),
    );
    const newQuestions = ALL_INITIAL_QUESTIONS.filter((q) =>
      /^G(1[4-9]|2[0-3])$/.test(q.groupCode),
    );

    expect(existingQuestions).toHaveLength(260);
    expect(newQuestions).toHaveLength(120);
    expect(ALL_INITIAL_QUESTIONS).toHaveLength(380);

    // تحقق من عدم وجود رموز مكررة واكتمال 12 سؤالاً وتعليل لكل مجموعة جديدة
    const codeSet = new Set(ALL_INITIAL_QUESTIONS.map((q) => q.code));
    expect(codeSet.size).toBe(ALL_INITIAL_QUESTIONS.length);

    for (const grp of newGroups) {
      expect(grp.isPublished).toBe(true);
      expect(grp.isOpen).toBe(true);
      const qs = newQuestions.filter((q) => q.groupCode === grp.code);
      expect(qs).toHaveLength(12);
      for (const q of qs) {
        expect(q.explanation.trim().length).toBeGreaterThan(20);
        expect(['A', 'B', 'C', 'D']).toContain(q.correctOption);
        expect(q.options.A.trim().length).toBeGreaterThan(0);
        expect(q.options.B.trim().length).toBeGreaterThan(0);
        expect(q.options.C.trim().length).toBeGreaterThan(0);
        expect(q.options.D.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('runs a new unit challenge (G18) with instant explanations and records submission + CSV BOM export', async () => {
    saveStudentIdentity({ fullName: 'يوسف بن عمر', classGroup: '3 ع ت 1 – باتنة' });

    const attempt = await startNewAttempt({ isCustom: false, groupId: 'group-G18' });
    expect(attempt.groupCode).toBe('G18');
    expect(attempt.feedbackMode).toBe('instant');
    expect(attempt.questions).toHaveLength(12);

    const answers: Record<string, 'A' | 'B' | 'C' | 'D'> = {};
    attempt.questions.forEach((q, idx) => {
      const fullQ = ALL_INITIAL_QUESTIONS.find((item) => item.id === q.id)!;
      // إجابة خاطئة على أول سؤالين، وصحيحة على الباقي (10/12)
      const picked: 'A' | 'B' | 'C' | 'D' =
        idx < 2
          ? fullQ.correctOption === 'A'
            ? 'B'
            : 'A'
          : fullQ.correctOption;
      answers[q.id] = picked;

      const fb = evaluateInstantAnswer(attempt.id, q.id, picked, q.code);
      expect(fb.isCorrect).toBe(idx >= 2);
      expect(fb.explanation.length).toBeGreaterThan(15);
    });

    const result = await finishAndGradeAttempt(attempt.id, answers, null);
    expect(result.correctCount).toBe(10);
    expect(result.wrongCount).toBe(2);
    expect(result.totalQuestions).toBe(12);
    expect(result.studentName).toBe('يوسف بن عمر');

    const submissions = await fetchAdminSubmissions();
    expect(submissions).toHaveLength(1);
    expect(submissions[0].studentName).toBe('يوسف بن عمر');
    expect(submissions[0].classGroup).toBe('3 ع ت 1 – باتنة');
    expect(submissions[0].groupCode).toBe('G18');
    expect(submissions[0].correctCount).toBe(10);
    expect(submissions[0].totalQuestions).toBe(12);
    expect(submissions[0].wrongAnswers).toHaveLength(2);
    expect(submissions[0].isPerfectScore).toBe(false);

    const csv = buildSubmissionsCsv(submissions);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('يوسف بن عمر');
    expect(csv).toContain('G18');
    expect(csv).toContain('10');

    await deleteAdminSubmission(submissions[0].id);
    const afterDelete = await fetchAdminSubmissions();
    expect(afterDelete).toHaveLength(0);
  });
});
