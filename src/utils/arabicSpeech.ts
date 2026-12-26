import type { EducationalReelCard } from '../data/reels';

let activeSpeechSessionId = 0;

export function isArabicSpeechSupported(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof window.speechSynthesis?.speak === 'function' &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    );
  } catch {
    return false;
  }
}

export function cleanTextForArabicSpeech(raw?: string): string {
  if (!raw) return '';
  return raw
    .replace(/[﴿﴾«»•★🔥🔀📌💡✓✗]/g, ' ')
    .replace(/\[[^\]]+\]/g, ' ')
    .replace(/←|→/g, '، ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildReelSpeechSegments(card: EducationalReelCard): string[] {
  const segments: string[] = [];
  const title = cleanTextForArabicSpeech(card.title);
  const body = cleanTextForArabicSpeech(card.body);
  const evidence = cleanTextForArabicSpeech(card.highlight);
  const tip = cleanTextForArabicSpeech(card.bacTip);

  if (title) segments.push(title);
  if (body) segments.push(body);
  if (evidence) {
    const prefix = card.subject === 'islamic' ? 'الدليل الشرعي: ' : 'المرجع المعلمي: ';
    segments.push(`${prefix}${evidence}`);
  }
  if (tip) segments.push(`نصيحة البكالوريا: ${tip}`);

  return segments;
}

export function pickBestArabicVoice(): SpeechSynthesisVoice | null {
  if (!isArabicSpeechSupported()) return null;
  try {
    const voices = window.speechSynthesis.getVoices() || [];
    if (voices.length === 0) return null;

    const exactSaudi = voices.find((v) => v.lang.toLowerCase() === 'ar-sa');
    if (exactSaudi) return exactSaudi;

    const preferredRegions = ['ar-dz', 'ar-eg', 'ar-ae', 'ar-ma', 'ar-tn', 'ar-jo'];
    for (const code of preferredRegions) {
      const match = voices.find((v) => v.lang.toLowerCase() === code);
      if (match) return match;
    }

    const anyArabic = voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
    return anyArabic || null;
  } catch {
    return null;
  }
}

export function stopArabicSpeech(): void {
  activeSpeechSessionId += 1;
  try {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // تجاهل أي استثناء في متصفحات WebView المقيّدة
  }
}

export interface SpeakReelCallbacks {
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export function speakReelCard(
  card: EducationalReelCard,
  callbacks: SpeakReelCallbacks = {},
): boolean {
  if (!isArabicSpeechSupported()) {
    callbacks.onError?.(
      'عذراً، متصفح جهازك الحالي لا يدعم القراءة الصوتية العربية؛ يمكنك تجربة فتح المنصة في Chrome أو Safari.',
    );
    return false;
  }

  stopArabicSpeech();
  const sessionId = activeSpeechSessionId;
  const segments = buildReelSpeechSegments(card);
  if (segments.length === 0) {
    callbacks.onEnd?.();
    return false;
  }

  const voice = pickBestArabicVoice();
  let segmentIndex = 0;

  const speakNext = () => {
    if (sessionId !== activeSpeechSessionId) return;
    if (segmentIndex >= segments.length) {
      callbacks.onEnd?.();
      return;
    }

    try {
      const utterance = new SpeechSynthesisUtterance(segments[segmentIndex]);
      utterance.lang = voice?.lang || 'ar-SA';
      if (voice) utterance.voice = voice;
      utterance.rate = 0.95;
      utterance.pitch = 1.0;

      utterance.onend = () => {
        if (sessionId !== activeSpeechSessionId) return;
        segmentIndex += 1;
        if (segmentIndex < segments.length) {
          // وقفة طبيعية قصيرة بين العنوان والمحتوى والدليل والنصيحة
          globalThis.setTimeout(() => {
            if (sessionId === activeSpeechSessionId) speakNext();
          }, 280);
        } else {
          callbacks.onEnd?.();
        }
      };

      utterance.onerror = (ev) => {
        if (sessionId !== activeSpeechSessionId) return;
        const errCode = (ev as { error?: string })?.error;
        if (errCode === 'canceled' || errCode === 'interrupted') {
          callbacks.onEnd?.();
          return;
        }
        callbacks.onError?.(
          'تعذّر تشغيل الصوت العربي على هذا الجهاز؛ تأكد من توفر حزمة الصوت العربي في إعدادات الهاتف.',
        );
      };

      window.speechSynthesis.speak(utterance);
    } catch {
      if (sessionId === activeSpeechSessionId) {
        callbacks.onError?.(
          'تعذّر تشغيل القراءة الصوتية على هذا المتصفح حالياً.',
        );
      }
    }
  };

  speakNext();
  return true;
}
