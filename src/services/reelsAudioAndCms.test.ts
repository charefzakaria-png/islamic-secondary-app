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
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    },
    configurable: true,
    writable: true,
  });
});

import { EDUCATIONAL_REELS } from '../data/reels';
import {
  buildReelSpeechSegments,
  pickBestArabicVoice,
  speakReelCard,
  stopArabicSpeech,
} from '../utils/arabicSpeech';
import {
  adminDeleteReelCard,
  adminToggleReelActive,
  adminUpsertReelCard,
  loadLiveEducationalReels,
} from './reelsCms';

describe('Audio Reels (Arabic Web Speech API)', () => {
  beforeEach(() => {
    delete (window as any).speechSynthesis;
    delete (globalThis as any).SpeechSynthesisUtterance;
  });

  it('builds sequential Arabic speech segments (title -> content -> evidence -> tip) cleanly', () => {
    const sample = EDUCATIONAL_REELS[0];
    const segments = buildReelSpeechSegments(sample);
    expect(segments).toHaveLength(4);
    expect(segments[0]).toContain(sample.title);
    expect(segments[2]).toContain('الدليل الشرعي:');
    expect(segments[3]).toContain('نصيحة البكالوريا:');
    expect(segments.join(' ')).not.toContain('﴿');
  });

  it('speaks with ar-SA voice at rate 0.95 and cancels immediately on stopArabicSpeech()', () => {
    const speakMock = vi.fn();
    const cancelMock = vi.fn();
    const mockVoices = [
      { lang: 'en-US', name: 'English' },
      { lang: 'ar-EG', name: 'Arabic Egypt' },
      { lang: 'ar-SA', name: 'Arabic Saudi' },
    ];

    (window as any).speechSynthesis = {
      speak: speakMock,
      cancel: cancelMock,
      getVoices: () => mockVoices,
    };
    (globalThis as any).SpeechSynthesisUtterance = class MockUtterance {
      text: string;
      lang = '';
      rate = 1;
      pitch = 1;
      voice: any = null;
      onend: (() => void) | null = null;
      onerror: ((ev: any) => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    };

    const bestVoice = pickBestArabicVoice();
    expect(bestVoice?.lang).toBe('ar-SA');

    const started = speakReelCard(EDUCATIONAL_REELS[0]);
    expect(started).toBe(true);
    expect(speakMock).toHaveBeenCalledTimes(1);
    const firstUtterance = speakMock.mock.calls[0][0];
    expect(firstUtterance.lang).toBe('ar-SA');
    expect(firstUtterance.rate).toBe(0.95);

    // محاكاة التمرير لبطاقة أخرى ← استدعاء الإيقاف الفوري
    stopArabicSpeech();
    expect(cancelMock).toHaveBeenCalled();
  });

  it('handles unsupported browsers safely with a friendly Arabic message', () => {
    const onError = vi.fn();
    const started = speakReelCard(EDUCATIONAL_REELS[0], { onError });
    expect(started).toBe(false);
    expect(onError).toHaveBeenCalledWith(expect.stringContaining('لا يدعم القراءة الصوتية العربية'));
  });
});

describe('Admin Reels CRUD & Immediate Student Sync', () => {
  beforeEach(() => {
    storageMap.clear();
  });

  it('adds, edits, toggles visibility, and deletes Islamic reels cleanly (0 History & Geo)', async () => {
    const initial = await loadLiveEducationalReels({ includeInactive: false });
    const initialIslamic = initial.filter((c) => c.subject === 'islamic');
    const initialHg = initial.filter((c) => c.subject === 'history_geo');
    expect(initialIslamic).toHaveLength(108);
    expect(initialHg).toHaveLength(0);

    // 1. إضافة بطاقة جديدة من لوحة الأستاذ
    const created = await adminUpsertReelCard({
      unit: 'الوقف في الإسلام',
      tag: 'قاعدة ذهبية',
      title: 'بطاقة مضافة من الأستاذ شارف زكرياء',
      content: 'الوقف من أعظم أبواب الصدقة الجارية التي تنمي المجتمع وتدعم طلبة العلم.',
      evidence: '﴿لَن تَنَالُوا الْبِرَّ حَتَّىٰ تُنفِقُوا مِمَّا تُحِبُّونَ﴾',
      tip: 'اذكر الأثر الاقتصادي للوقف دائماً في أسئلة البكالوريا.',
    });

    const afterAdd = await loadLiveEducationalReels({ includeInactive: false });
    expect(afterAdd.filter((c) => c.subject === 'islamic')).toHaveLength(109);
    expect(afterAdd[0].id).toBe(created.id);
    expect(afterAdd[0].title).toBe('بطاقة مضافة من الأستاذ شارف زكرياء');

    // 2. تعديل البطاقة
    await adminUpsertReelCard({
      id: created.id,
      unit: 'الوقف في الإسلام',
      tag: 'فخ بكالوريا',
      title: 'عنوان محدّث للبطاقة',
      content: 'محتوى محدّث ودقيق وفق المنهاج الرسمي للبكالوريا.',
      evidence: '«إِذَا مَاتَ الإِنْسَانُ انْقَطَعَ عَمَلُهُ إِلَّا مِنْ ثَلَاثٍ»',
      tip: 'انتبه لعدم بيع العين الموقوفة.',
    });

    const afterEdit = await loadLiveEducationalReels({ includeInactive: false });
    const editedCard = afterEdit.find((c) => c.id === created.id)!;
    expect(editedCard.title).toBe('عنوان محدّث للبطاقة');
    expect(editedCard.category).toBe('فخ بكالوريا');

    // 3. إخفاء مؤقت (Toggle Active = false)
    await adminToggleReelActive(editedCard, false);
    const studentViewHidden = await loadLiveEducationalReels({ includeInactive: false });
    const adminViewHidden = await loadLiveEducationalReels({ includeInactive: true });
    expect(studentViewHidden.find((c) => c.id === created.id)).toBeUndefined();
    expect(adminViewHidden.find((c) => c.id === created.id)?.isActive).toBe(false);

    // 4. حذف البطاقة
    await adminDeleteReelCard(editedCard);
    const afterDelete = await loadLiveEducationalReels({ includeInactive: true });
    expect(afterDelete.find((c) => c.id === created.id)).toBeUndefined();
    expect(afterDelete.filter((c) => c.subject === 'history_geo')).toHaveLength(0);
  });
});
